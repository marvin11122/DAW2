import { SynthPatch } from '../types/daw';
import { noteToFreq } from '../data/presets';

// Noise buffer cache (allocated once, reused across all synth voices)
let noiseBufferCache: AudioBuffer | null = null;
function getNoiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  if (noiseBufferCache && noiseBufferCache.sampleRate === ctx.sampleRate) {
    return noiseBufferCache;
  }
  const bufferSize = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBufferCache = buffer;
  return buffer;
}

/**
 * High-performance polyphonic synth voice generator.
 * Eliminates per-note Convolver, Delay, and WaveShaper allocations.
 * FX are handled seamlessly by the TrackChannelStrip.
 */
export function playSynthNote(
  ctx: BaseAudioContext,
  noteName: string,
  startTime: number,
  duration: number,
  velocity = 0.85,
  patch: SynthPatch,
  destination: AudioNode
) {
  const freq = noteToFreq(noteName);
  if (!freq || isNaN(freq)) return;

  const now = Math.max(ctx.currentTime, startTime);
  const noteDuration = Math.max(0.05, duration);

  // Master voice gain
  const voiceGain = ctx.createGain();
  voiceGain.gain.setValueAtTime(0.0001, now);

  // ADSR Amp Envelope
  const attack = Math.max(0.003, patch.attack);
  const decay = Math.max(0.01, patch.decay);
  const sustain = Math.min(1.0, Math.max(0.0, patch.sustain));
  const release = Math.max(0.01, patch.release);

  // Resonance compensation to prevent high-Q filters from piercing ears
  const resonanceComp = 1.0 / (1.0 + Math.max(0, (patch.filterResonance || 1) - 1) * 0.16);
  // Calibrated peak voice gain (comfortably within safe listening levels)
  const peakGain = Math.min(0.4, velocity * 0.38) * resonanceComp;
  const sustainGain = peakGain * sustain;

  voiceGain.gain.exponentialRampToValueAtTime(peakGain, now + attack);
  voiceGain.gain.exponentialRampToValueAtTime(Math.max(0.0001, sustainGain), now + attack + decay);

  const stopTime = now + noteDuration;
  voiceGain.gain.setValueAtTime(Math.max(0.0001, sustainGain), stopTime);
  voiceGain.gain.exponentialRampToValueAtTime(0.00001, stopTime + release);

  // Multimode Filter
  const filter = ctx.createBiquadFilter();
  filter.type = patch.filterType || 'lowpass';
  const baseCutoff = Math.max(40, Math.min(18000, patch.filterCutoff));
  filter.frequency.setValueAtTime(baseCutoff, now);
  filter.Q.setValueAtTime(Math.max(0.1, Math.min(8.0, patch.filterResonance)), now);

  // Filter Envelope
  if (patch.filterEnvAmount && Math.abs(patch.filterEnvAmount) > 10) {
    const envTarget = Math.max(40, Math.min(19000, baseCutoff + patch.filterEnvAmount * velocity));
    filter.frequency.exponentialRampToValueAtTime(envTarget, now + attack);
    filter.frequency.exponentialRampToValueAtTime(baseCutoff, now + attack + decay);
  }

  // OSC 1 with calibrated gain (0.45)
  const osc1 = ctx.createOscillator();
  osc1.type = patch.osc1Type || 'sawtooth';
  osc1.frequency.setValueAtTime(freq, now);

  const osc1Gain = ctx.createGain();
  osc1Gain.gain.setValueAtTime(0.45, now);
  osc1.connect(osc1Gain);

  // OSC 2 (Detuned & Mixed)
  const osc2 = ctx.createOscillator();
  osc2.type = patch.osc2Type || 'sawtooth';
  const detune = patch.osc2Detune || 0;
  osc2.frequency.setValueAtTime(freq, now);
  osc2.detune.setValueAtTime(detune, now);

  const osc2Gain = ctx.createGain();
  osc2Gain.gain.setValueAtTime((patch.osc2Mix ?? 0.5) * 0.4, now);
  osc2.connect(osc2Gain);

  // Sub Oscillator (1 Octave lower sine)
  let subOsc: OscillatorNode | null = null;
  let subGain: GainNode | null = null;
  if (patch.subOscMix && patch.subOscMix > 0.02) {
    subOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(freq / 2, now);
    subGain = ctx.createGain();
    subGain.gain.setValueAtTime(patch.subOscMix * 0.35, now);
    subOsc.connect(subGain);
    subGain.connect(filter);
    subOsc.start(now);
    subOsc.stop(stopTime + release + 0.05);
  }

  // Noise Generator
  let noiseNode: AudioBufferSourceNode | null = null;
  let noiseGain: GainNode | null = null;
  if (patch.noiseMix && patch.noiseMix > 0.01) {
    noiseNode = ctx.createBufferSource();
    noiseNode.buffer = getNoiseBuffer(ctx);
    noiseNode.loop = true;
    noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(patch.noiseMix * 0.35, now);
    noiseNode.connect(noiseGain);
    noiseGain.connect(filter);
    noiseNode.start(now);
    noiseNode.stop(stopTime + release + 0.05);
  }

  // LFO
  let lfo: OscillatorNode | null = null;
  let lfoGain: GainNode | null = null;
  if (patch.lfoDepth && patch.lfoDepth > 0.01 && patch.lfoTarget !== 'none') {
    lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(patch.lfoRate || 2, now);
    lfoGain = ctx.createGain();

    if (patch.lfoTarget === 'cutoff') {
      lfoGain.gain.setValueAtTime(patch.lfoDepth * 1200, now);
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
    } else if (patch.lfoTarget === 'pitch') {
      lfoGain.gain.setValueAtTime(patch.lfoDepth * 35, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc1.detune);
      lfoGain.connect(osc2.detune);
    } else if (patch.lfoTarget === 'amp') {
      lfoGain.gain.setValueAtTime(patch.lfoDepth * 0.4, now);
      lfo.connect(lfoGain);
      lfoGain.connect(voiceGain.gain);
    }

    lfo.start(now);
    lfo.stop(stopTime + release + 0.05);
  }

  // Connect Oscillators to Filter to Voice Gain
  osc1Gain.connect(filter);
  osc2Gain.connect(filter);
  filter.connect(voiceGain);

  // Route directly to destination (TrackChannelStrip input or master limiter)
  voiceGain.connect(destination);

  osc1.start(now);
  osc2.start(now);

  const killTime = stopTime + release + 0.05;
  osc1.stop(killTime);
  osc2.stop(killTime);

  // Automatic clean-up of AudioNodes when playback ends to free memory & prevent node leaks
  osc1.onended = () => {
    try {
      osc1.disconnect();
      osc1Gain.disconnect();
      osc2.disconnect();
      osc2Gain.disconnect();
      filter.disconnect();
      voiceGain.disconnect();
      if (subOsc) {
        subOsc.disconnect();
        subGain?.disconnect();
      }
      if (noiseNode) {
        noiseNode.disconnect();
        noiseGain?.disconnect();
      }
      if (lfo) {
        lfo.disconnect();
        lfoGain?.disconnect();
      }
    } catch {
      // already disconnected
    }
  };
}
