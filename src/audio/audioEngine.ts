import { ProjectState, Track, Note, DrumVoice } from '../types/daw';
import { playSynthNote } from './synthEngine';
import { playDrumVoice } from './drumEngine';
import { TrackChannelStrip } from './cliffordDSP';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterLimiter: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;

  // Track channel strips with Clifford DSP (FDN Reverb, Stereo Delay, Drive, Panning)
  private channelStrips: Map<string, TrackChannelStrip> = new Map();

  // Playback scheduler state
  private isPlaying = false;
  private currentStep = 0;
  private nextStepTime = 0;
  private playbackStartTime = 0;
  private startStepOffset = 0;
  private schedulerTimerId: number | null = null;
  private playheadRafId: number | null = null;
  private project: ProjectState | null = null;
  private onStepCallback: ((step: number) => void) | null = null;
  private lastReportedStep = -1;

  // Audio Recording
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];

  constructor() {
    // Lazy AudioContext init on user gesture
  }

  public async ensureContext(): Promise<AudioContext> {
    if (!this.ctx) {
      const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AudioCtxClass({
        latencyHint: 'interactive',
      });

      // Master Studio Limiter (prevents clipping & harsh peaks)
      this.masterLimiter = this.ctx.createDynamicsCompressor();
      this.masterLimiter.threshold.setValueAtTime(-3.0, this.ctx.currentTime);
      this.masterLimiter.knee.setValueAtTime(4, this.ctx.currentTime);
      this.masterLimiter.ratio.setValueAtTime(20, this.ctx.currentTime);
      this.masterLimiter.attack.setValueAtTime(0.001, this.ctx.currentTime);
      this.masterLimiter.release.setValueAtTime(0.08, this.ctx.currentTime);

      // Master Gain (Safe initial studio monitor level)
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.55, this.ctx.currentTime);

      // True-Peak Ear Protection Soft-Ceiling (guarantees signal never exceeds -0.5 dBFS)
      const earSafetyCeiling = this.ctx.createWaveShaper();
      const curveSamples = 2048;
      const curve = new Float32Array(curveSamples);
      for (let i = 0; i < curveSamples; i++) {
        const x = (i * 2) / curveSamples - 1;
        // Hyperbolic tangent soft saturation prevents any hard digital clipping or ear pain
        curve[i] = Math.tanh(x * 1.05) * 0.92;
      }
      earSafetyCeiling.curve = curve;
      earSafetyCeiling.oversample = 'none';

      // Master Analyser (optimized fftSize for zero lag)
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 512;
      this.analyser.smoothingTimeConstant = 0.8;

      // Routing: Master Limiter -> Master Gain -> Ear Safety Ceiling -> Master Analyser -> Destination
      this.masterLimiter.connect(this.masterGain);
      this.masterGain.connect(earSafetyCeiling);
      earSafetyCeiling.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    return this.ctx;
  }

  public async init(): Promise<AudioContext> {
    return this.ensureContext();
  }

  public getContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AudioCtxClass();
    }
    return this.ctx;
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  public setMasterVolume(vol: number) {
    if (this.masterGain && this.ctx) {
      // Safe calibrated studio monitoring range (max 0.72)
      const target = Math.max(0, Math.min(1.0, vol)) * 0.72;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
    }
  }

  public syncProject(project: ProjectState) {
    this.project = project;
    this.updateTrackNodes(project.tracks);
    this.setMasterVolume(project.masterVolume);
  }

  public loadProject(project: ProjectState) {
    this.syncProject(project);
  }

  public seekToStep(step: number) {
    this.seek(step);
  }

  public setOnStepCallback(cb: (step: number) => void) {
    this.onStepCallback = cb;
  }

  public setStepCallback(cb: (step: number) => void) {
    this.onStepCallback = cb;
  }

  private updateTrackNodes(tracks: Track[]) {
    if (!this.ctx || !this.masterLimiter) return;

    const hasSolo = tracks.some((t) => t.solo);
    const existingTrackIds = new Set(tracks.map((t) => t.id));

    // Remove obsolete strips
    for (const [id, strip] of this.channelStrips.entries()) {
      if (!existingTrackIds.has(id)) {
        strip.disconnect();
        this.channelStrips.delete(id);
      }
    }

    // Update or create channel strips with Clifford DSP
    tracks.forEach((track) => {
      let strip = this.channelStrips.get(track.id);
      if (!strip) {
        strip = new TrackChannelStrip(this.ctx!, this.masterLimiter!);
        this.channelStrips.set(track.id, strip);
      }

      // Calculate effective volume with mute & solo
      let effectiveVol = track.volume;
      if (track.muted) {
        effectiveVol = 0;
      } else if (hasSolo && !track.solo) {
        effectiveVol = 0;
      }

      strip.setVolumeAndPan(effectiveVol, track.pan, this.ctx!);

      // Sync FX parameters for synth tracks
      if (track.type === 'synth' && track.synthPatch) {
        const p = track.synthPatch;
        strip.updateFX(
          p.drive || 0,
          p.delayMix || 0,
          p.delayTime || 0.25,
          p.delayFeedback || 0.35,
          p.reverbMix || 0,
          p.reverbDecay || 2.0
        );
      } else {
        // Drums / Audio track default light reverb/delay settings if configured
        strip.updateFX(0, 0, 0.25, 0.3, 0.05, 1.5);
      }
    });
  }

  public async play(fromStep?: number) {
    await this.ensureContext();
    if (this.isPlaying) return;

    this.isPlaying = true;
    if (fromStep !== undefined) {
      this.currentStep = fromStep;
    }
    this.startStepOffset = this.currentStep;
    this.playbackStartTime = this.ctx!.currentTime + 0.02;
    this.nextStepTime = this.playbackStartTime;
    this.lastReportedStep = -1;

    this.runScheduler();
    this.startPlayheadSync();
  }

  public pause() {
    this.isPlaying = false;
    if (this.schedulerTimerId !== null) {
      window.clearTimeout(this.schedulerTimerId);
      this.schedulerTimerId = null;
    }
    if (this.playheadRafId !== null) {
      cancelAnimationFrame(this.playheadRafId);
      this.playheadRafId = null;
    }
  }

  public stop() {
    this.pause();
    this.currentStep = 0;
    this.lastReportedStep = 0;
    if (this.onStepCallback) {
      this.onStepCallback(0);
    }
  }

  public seek(step: number) {
    this.currentStep = step;
    this.startStepOffset = step;
    if (this.ctx) {
      this.playbackStartTime = this.ctx.currentTime;
      this.nextStepTime = this.ctx.currentTime + 0.02;
    }
    this.lastReportedStep = step;
    if (this.onStepCallback) {
      this.onStepCallback(step);
    }
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  public getCurrentStep(): number {
    return this.currentStep;
  }

  /**
   * High-accuracy audio scheduler with 200ms lookahead to eliminate buffer underruns.
   */
  private runScheduler = () => {
    if (!this.isPlaying || !this.ctx || !this.project) return;

    const scheduleAheadTime = 0.12; // 120ms safety lookahead buffer
    const totalSteps = this.project.totalBars * 16;
    const secondsPerBeat = 60.0 / this.project.bpm;
    const stepDuration = secondsPerBeat / 4.0; // 16th note duration

    // Recovery check: if scheduler fell behind current audio clock (e.g. background tab or CPU hitch),
    // skip stale backlog to prevent audio pile-up and sudden loud sound bursts.
    if (this.nextStepTime < this.ctx.currentTime - 0.05) {
      const stepsBehind = Math.floor((this.ctx.currentTime - this.nextStepTime) / stepDuration);
      this.currentStep = (this.currentStep + stepsBehind) % totalSteps;
      this.nextStepTime = this.ctx.currentTime + 0.015;
    }

    while (this.nextStepTime < this.ctx.currentTime + scheduleAheadTime) {
      // Swing timing calculation
      let actualStepTime = this.nextStepTime;
      if (this.project.swing && this.currentStep % 2 === 1) {
        actualStepTime += stepDuration * this.project.swing * 0.45;
      }

      this.scheduleStep(this.currentStep, actualStepTime, stepDuration);

      // Advance step
      this.nextStepTime += stepDuration;
      this.currentStep = (this.currentStep + 1) % totalSteps;
    }

    // Schedule next run in 16ms (matches ~60Hz frame rate)
    this.schedulerTimerId = window.setTimeout(this.runScheduler, 16);
  };

  /**
   * Smooth, jitter-free playhead synchronizer driven by requestAnimationFrame
   * and the AudioContext hardware clock.
   */
  private startPlayheadSync() {
    const updatePlayhead = () => {
      if (!this.isPlaying || !this.ctx || !this.project) return;

      const secondsPerBeat = 60.0 / this.project.bpm;
      const stepDuration = secondsPerBeat / 4.0;
      const totalSteps = this.project.totalBars * 16;

      const elapsed = Math.max(0, this.ctx.currentTime - this.playbackStartTime);
      const calculatedStep = (this.startStepOffset + Math.floor(elapsed / stepDuration)) % totalSteps;

      if (calculatedStep !== this.lastReportedStep) {
        this.lastReportedStep = calculatedStep;
        if (this.onStepCallback) {
          this.onStepCallback(calculatedStep);
        }
      }

      this.playheadRafId = requestAnimationFrame(updatePlayhead);
    };

    this.playheadRafId = requestAnimationFrame(updatePlayhead);
  }

  private scheduleStep(step: number, time: number, stepDuration: number) {
    if (!this.project || !this.ctx) return;

    // Metronome Click
    if (this.project.metronome && step % 4 === 0) {
      this.scheduleMetronomeClick(time, step === 0);
    }

    // Schedule Tracks through Clifford Track Channel Strips
    this.project.tracks.forEach((track) => {
      const strip = this.channelStrips.get(track.id);
      if (!strip) return;

      // Synth Track Notes
      if (track.type === 'synth' && track.synthPatch) {
        const notesAtStep = track.notes.filter((n) => n.step === step);
        notesAtStep.forEach((n) => {
          playSynthNote(
            this.ctx!,
            n.note,
            time,
            n.duration * stepDuration,
            n.velocity,
            track.synthPatch!,
            strip.input
          );
        });
      }

      // Drum Track Patterns
      if (track.type === 'drums' && track.drumPattern) {
        for (const [voice, steps] of Object.entries(track.drumPattern)) {
          const stepData = steps[step];
          if (stepData && stepData.active) {
            playDrumVoice(this.ctx!, voice as DrumVoice, time, stepData.velocity, strip.input);
          }
        }
      }

      // Audio Track (if loaded, trigger on step 0 or loop point)
      if (track.type === 'audio' && track.audioBuffer && step === 0) {
        try {
          const src = this.ctx!.createBufferSource();
          src.buffer = track.audioBuffer;
          src.connect(strip.input);
          src.start(time);
        } catch {
          // ignore already stopped buffer
        }
      }
    });
  }

  private scheduleMetronomeClick(time: number, isDownbeat: boolean) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isDownbeat ? 1200 : 800, time);

    gain.gain.setValueAtTime(0.2, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.035);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(time);
    osc.stop(time + 0.04);
  }

  // Live interactive preview for keyboard or clicking notes
  public async previewSynthNote(trackId: string, noteName: string, duration = 0.5, velocity = 0.85) {
    await this.ensureContext();
    if (!this.project || !this.ctx) return;
    const track = this.project.tracks.find((t) => t.id === trackId);
    if (!track || !track.synthPatch) return;

    let strip = this.channelStrips.get(trackId);
    if (!strip) {
      this.updateTrackNodes(this.project.tracks);
      strip = this.channelStrips.get(trackId);
    }
    const dest = strip ? strip.input : this.masterLimiter!;
    playSynthNote(this.ctx, noteName, this.ctx.currentTime, duration, velocity, track.synthPatch, dest);
  }

  // Live interactive preview for clicking drum pads
  public async previewDrumVoice(voice: DrumVoice, velocity = 0.9) {
    await this.ensureContext();
    if (!this.ctx) return;

    let dest: AudioNode = this.masterLimiter!;
    if (this.project) {
      const drumTrack = this.project.tracks.find((t) => t.type === 'drums');
      if (drumTrack) {
        const strip = this.channelStrips.get(drumTrack.id);
        if (strip) dest = strip.input;
      }
    }
    playDrumVoice(this.ctx, voice, this.ctx.currentTime, velocity, dest);
  }

  // Audio Recording (Microphone)
  public async startAudioRecording(): Promise<void> {
    await this.ensureContext();
    this.recordedChunks = [];
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.mediaRecorder = new MediaRecorder(stream);

    this.mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) {
        this.recordedChunks.push(e.data);
      }
    };

    this.mediaRecorder.start();
  }

  public async stopAudioRecording(): Promise<{ buffer: AudioBuffer; blob: Blob }> {
    return new Promise((resolve, reject) => {
      if (!this.mediaRecorder) {
        return reject(new Error('MediaRecorder not initialized'));
      }

      this.mediaRecorder.onstop = async () => {
        try {
          const blob = new Blob(this.recordedChunks, { type: 'audio/webm' });
          const arrayBuffer = await blob.arrayBuffer();
          const buffer = await this.ctx!.decodeAudioData(arrayBuffer);
          this.mediaRecorder?.stream.getTracks().forEach((t) => t.stop());
          this.mediaRecorder = null;
          resolve({ buffer, blob });
        } catch (err) {
          reject(err);
        }
      };

      this.mediaRecorder.stop();
    });
  }

  // Decode uploaded audio file
  public async decodeAudioFile(file: File): Promise<AudioBuffer> {
    await this.ensureContext();
    const arrayBuffer = await file.arrayBuffer();
    return await this.ctx!.decodeAudioData(arrayBuffer);
  }
}

export const audioEngine = new AudioEngine();
