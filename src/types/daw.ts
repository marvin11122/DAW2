export type OscillatorWaveform = 'sawtooth' | 'square' | 'sine' | 'triangle';

export type DrumVoice = 'kick' | 'snare' | 'hihat' | 'openhat' | 'clap' | 'tom' | 'perc' | 'sub808';

export interface DrumStep {
  active: boolean;
  velocity: number;
}

export interface Note {
  id: string;
  note: string; // e.g., "C3", "F#4"
  step: number; // 16th note step index (0, 1, 2, ...)
  duration: number; // in 16th steps (e.g. 1 = 16th, 2 = 8th, 4 = quarter)
  velocity: number; // 0.0 - 1.0
}

export interface SynthPatch {
  patchName: string;
  description?: string;
  osc1Type: OscillatorWaveform;
  osc2Type: OscillatorWaveform;
  osc2Detune: number; // -50 to +50 cents
  osc2Mix: number; // 0 to 1
  subOscMix: number; // 0 to 1
  noiseMix: number; // 0 to 1
  filterType: 'lowpass' | 'highpass' | 'bandpass';
  filterCutoff: number; // 50 to 18000 Hz
  filterResonance: number; // 0.5 to 18
  filterEnvAmount: number; // -8000 to +8000
  attack: number; // seconds
  decay: number; // seconds
  sustain: number; // 0 to 1
  release: number; // seconds
  lfoRate: number; // 0.1 to 20 Hz
  lfoDepth: number; // 0 to 1
  lfoTarget: 'cutoff' | 'pitch' | 'amp' | 'none';
  drive: number; // 0 to 1 overdrive
  delayMix: number; // 0 to 1
  delayTime: number; // seconds
  delayFeedback: number; // 0 to 0.85
  reverbMix: number; // 0 to 1
  reverbDecay: number; // seconds
}

export type TrackRole = 'drums' | 'bass' | 'chords' | 'lead' | 'arp' | 'audio';

export interface Track {
  id: string;
  name: string;
  type: 'drums' | 'synth' | 'audio';
  role: TrackRole;
  color: string;
  volume: number; // 0.0 to 1.2, default 0.85
  pan: number; // -1.0 to 1.0, default 0.0
  muted: boolean;
  solo: boolean;
  notes: Note[];
  drumPattern?: Record<DrumVoice, DrumStep[]>;
  synthPatch?: SynthPatch;
  audioBuffer?: AudioBuffer | null;
  audioName?: string;
}

export interface ProjectState {
  title: string;
  bpm: number;
  totalBars: number;
  timeSignature: [number, number]; // [4, 4]
  key: string;
  scale: string;
  swing: number; // 0.0 to 0.5
  masterVolume: number;
  loop: boolean;
  metronome: boolean;
  tracks: Track[];
  activeTrackId: string;
}

export type EditorView = 'arranger' | 'pianoroll' | 'drumsequencer' | 'fxrack' | 'keyboard';
