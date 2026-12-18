import { ProjectState, DrumVoice } from '../types/daw';
import { playSynthNote } from './synthEngine';
import { playDrumVoice } from './drumEngine';
import { TrackChannelStrip } from './cliffordDSP';

// Encode AudioBuffer into standard 16-bit PCM WAV Blob
function audioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const format = 1; // PCM
  const bitDepth = 16;

  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;

  const leftChannel = buffer.getChannelData(0);
  const rightChannel = numChannels > 1 ? buffer.getChannelData(1) : leftChannel;
  const numSamples = buffer.length;

  const dataSize = numSamples * blockAlign;
  const bufferLength = 44 + dataSize;
  const arrayBuffer = new ArrayBuffer(bufferLength);
  const view = new DataView(arrayBuffer);

  // Write WAV Header
  function writeString(offset: number, str: string) {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  }

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // SubChunk1Size (16 for PCM)
  view.setUint16(20, format, true); // AudioFormat
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true); // ByteRate
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  // Write Interleaved Samples
  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    // Left channel
    let sample = Math.max(-1, Math.min(1, leftChannel[i]));
    view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    offset += 2;

    // Right channel
    if (numChannels > 1) {
      sample = Math.max(-1, Math.min(1, rightChannel[i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export async function exportProjectToWav(
  project: ProjectState,
  onProgress?: (percent: number) => void
): Promise<Blob> {
  const sampleRate = 44100;
  const secondsPerBeat = 60.0 / project.bpm;
  const stepDuration = secondsPerBeat / 4.0;
  const totalSteps = project.totalBars * 16;
  const musicDuration = totalSteps * stepDuration;
  const tailDuration = 2.0; // 2 seconds for reverb and delay rings
  const totalDuration = musicDuration + tailDuration;

  const offlineCtx = new OfflineAudioContext(2, Math.floor(sampleRate * totalDuration), sampleRate);

  // Master Limiter
  const masterLimiter = offlineCtx.createDynamicsCompressor();
  masterLimiter.threshold.setValueAtTime(-3.0, 0);
  masterLimiter.knee.setValueAtTime(4, 0);
  masterLimiter.ratio.setValueAtTime(20, 0);
  masterLimiter.attack.setValueAtTime(0.001, 0);
  masterLimiter.release.setValueAtTime(0.08, 0);

  // Master Gain with studio calibration
  const masterGain = offlineCtx.createGain();
  masterGain.gain.setValueAtTime(project.masterVolume * 0.72, 0);

  // True-Peak Ear Protection Soft-Ceiling
  const earSafetyCeiling = offlineCtx.createWaveShaper();
  const curveSamples = 2048;
  const curve = new Float32Array(curveSamples);
  for (let i = 0; i < curveSamples; i++) {
    const x = (i * 2) / curveSamples - 1;
    curve[i] = Math.tanh(x * 1.05) * 0.92;
  }
  earSafetyCeiling.curve = curve;
  earSafetyCeiling.oversample = 'none';

  masterLimiter.connect(masterGain);
  masterGain.connect(earSafetyCeiling);
  earSafetyCeiling.connect(offlineCtx.destination);

  const hasSolo = project.tracks.some((t) => t.solo);

  // Schedule each track through Clifford Track Channel Strips
  project.tracks.forEach((track) => {
    let effectiveVol = track.volume;
    if (track.muted || (hasSolo && !track.solo)) {
      effectiveVol = 0;
    }
    if (effectiveVol <= 0.001) return;

    const strip = new TrackChannelStrip(offlineCtx, masterLimiter);
    strip.setVolumeAndPan(effectiveVol, track.pan, offlineCtx);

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
      strip.updateFX(0, 0, 0.25, 0.3, 0.05, 1.5);
    }

    // Schedule Synth Track Notes
    if (track.type === 'synth' && track.synthPatch) {
      track.notes.forEach((n) => {
        let noteTime = n.step * stepDuration;
        if (project.swing && n.step % 2 === 1) {
          noteTime += stepDuration * project.swing * 0.45;
        }
        playSynthNote(
          offlineCtx,
          n.note,
          noteTime,
          n.duration * stepDuration,
          n.velocity,
          track.synthPatch!,
          strip.input
        );
      });
    }

    // Schedule Drum Pattern
    if (track.type === 'drums' && track.drumPattern) {
      for (const [voice, steps] of Object.entries(track.drumPattern)) {
        steps.forEach((stepData, stepIdx) => {
          if (stepData && stepData.active) {
            let drumTime = stepIdx * stepDuration;
            if (project.swing && stepIdx % 2 === 1) {
              drumTime += stepDuration * project.swing * 0.45;
            }
            playDrumVoice(offlineCtx, voice as DrumVoice, drumTime, stepData.velocity, strip.input);
          }
        });
      }
    }

    // Schedule Audio Buffer Track
    if (track.type === 'audio' && track.audioBuffer) {
      try {
        const src = offlineCtx.createBufferSource();
        src.buffer = track.audioBuffer;
        src.connect(strip.input);
        src.start(0);
      } catch {
        // ignore
      }
    }
  });

  if (onProgress) onProgress(40);
  const renderedBuffer = await offlineCtx.startRendering();
  if (onProgress) onProgress(85);

  const wavBlob = audioBufferToWav(renderedBuffer);
  if (onProgress) onProgress(100);

  return wavBlob;
}
