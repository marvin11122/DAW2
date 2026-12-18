import { SynthPatch, DrumVoice, DrumStep, Track, ProjectState } from '../types/daw';

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export const SCALES: Record<string, number[]> = {
  minor: [0, 2, 3, 5, 7, 8, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  pentatonicMinor: [0, 3, 5, 7, 10],
  pentatonicMajor: [0, 2, 4, 7, 9],
  blues: [0, 3, 5, 6, 7, 10],
};

// Convert note name (e.g. "C4", "F#3") to MIDI number
export function noteToMidi(noteName: string): number {
  const match = noteName.match(/^([A-Ga-g]#?)(-?\d+)$/);
  if (!match) return 60;
  const name = match[1].toUpperCase();
  const octave = parseInt(match[2], 10);
  const noteIndex = NOTE_NAMES.indexOf(name);
  if (noteIndex === -1) return 60;
  return (octave + 1) * 12 + noteIndex;
}

// Convert MIDI number to Frequency in Hz (A4 = 440Hz, MIDI 69)
export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function noteToFreq(noteName: string): number {
  return midiToFreq(noteToMidi(noteName));
}

export function midiToNoteName(midi: number): string {
  const noteIndex = midi % 12;
  const octave = Math.floor(midi / 12) - 1;
  return `${NOTE_NAMES[noteIndex]}${octave}`;
}

export const SYNTH_PRESETS: Record<string, SynthPatch> = {
  cyberpunkBass: {
    patchName: 'Cyberpunk Reese Bass',
    description: 'Menacing, detuned low-end bass with heavy saturation',
    osc1Type: 'sawtooth',
    osc2Type: 'sawtooth',
    osc2Detune: 18,
    osc2Mix: 0.65,
    subOscMix: 0.8,
    noiseMix: 0.05,
    filterType: 'lowpass',
    filterCutoff: 480,
    filterResonance: 2.0,
    filterEnvAmount: 850,
    attack: 0.015,
    decay: 0.4,
    sustain: 0.75,
    release: 0.25,
    lfoRate: 1.8,
    lfoDepth: 0.35,
    lfoTarget: 'cutoff',
    drive: 0.15,
    delayMix: 0.08,
    delayTime: 0.25,
    delayFeedback: 0.2,
    reverbMix: 0.12,
    reverbDecay: 1.2,
  },
  neonLead: {
    patchName: 'Neon 80s Blade Lead',
    description: 'Bright soaring synth lead with lush delay & chorus vibe',
    osc1Type: 'sawtooth',
    osc2Type: 'square',
    osc2Detune: 12,
    osc2Mix: 0.5,
    subOscMix: 0.2,
    noiseMix: 0.0,
    filterType: 'lowpass',
    filterCutoff: 3800,
    filterResonance: 2.2,
    filterEnvAmount: 1800,
    attack: 0.02,
    decay: 0.5,
    sustain: 0.6,
    release: 0.35,
    lfoRate: 4.2,
    lfoDepth: 0.18,
    lfoTarget: 'pitch',
    drive: 0.08,
    delayMix: 0.25,
    delayTime: 0.375,
    delayFeedback: 0.3,
    reverbMix: 0.25,
    reverbDecay: 2.2,
  },
  glassPad: {
    patchName: 'Ethereal Glass Pad',
    description: 'Warm ambient texture with slow breathing swell and shimmer',
    osc1Type: 'triangle',
    osc2Type: 'sawtooth',
    osc2Detune: 7,
    osc2Mix: 0.45,
    subOscMix: 0.3,
    noiseMix: 0.02,
    filterType: 'lowpass',
    filterCutoff: 1600,
    filterResonance: 1.5,
    filterEnvAmount: 500,
    attack: 0.45,
    decay: 1.2,
    sustain: 0.85,
    release: 1.2,
    lfoRate: 0.4,
    lfoDepth: 0.25,
    lfoTarget: 'cutoff',
    drive: 0.02,
    delayMix: 0.2,
    delayTime: 0.5,
    delayFeedback: 0.3,
    reverbMix: 0.35,
    reverbDecay: 3.0,
  },
  hyperPluck: {
    patchName: 'Hyper Arp Pluck',
    description: 'Crisp, punchy, percussive plucks for driving arpeggiators',
    osc1Type: 'square',
    osc2Type: 'triangle',
    osc2Detune: -9,
    osc2Mix: 0.4,
    subOscMix: 0.1,
    noiseMix: 0.05,
    filterType: 'lowpass',
    filterCutoff: 2200,
    filterResonance: 2.5,
    filterEnvAmount: 3200,
    attack: 0.005,
    decay: 0.22,
    sustain: 0.1,
    release: 0.18,
    lfoRate: 0.8,
    lfoDepth: 0.0,
    lfoTarget: 'none',
    drive: 0.05,
    delayMix: 0.25,
    delayTime: 0.25,
    delayFeedback: 0.3,
    reverbMix: 0.18,
    reverbDecay: 1.5,
  },
  sub808Synth: {
    patchName: 'Deep 808 Sub',
    description: 'Heavy sustained 808 glide sub-bass for hip hop and trap',
    osc1Type: 'sine',
    osc2Type: 'triangle',
    osc2Detune: 0,
    osc2Mix: 0.15,
    subOscMix: 1.0,
    noiseMix: 0.0,
    filterType: 'lowpass',
    filterCutoff: 260,
    filterResonance: 1.0,
    filterEnvAmount: 200,
    attack: 0.01,
    decay: 0.6,
    sustain: 0.9,
    release: 0.4,
    lfoRate: 0.2,
    lfoDepth: 0.0,
    lfoTarget: 'none',
    drive: 0.15,
    delayMix: 0.0,
    delayTime: 0.25,
    delayFeedback: 0.0,
    reverbMix: 0.05,
    reverbDecay: 0.5,
  },
};

export const DRUM_VOICES: DrumVoice[] = [
  'kick',
  'snare',
  'hihat',
  'openhat',
  'clap',
  'tom',
  'perc',
  'sub808',
];

export function createEmptyDrumPattern(steps = 32): Record<DrumVoice, DrumStep[]> {
  const result = {} as Record<DrumVoice, DrumStep[]>;
  for (const voice of DRUM_VOICES) {
    result[voice] = Array.from({ length: steps }, () => ({
      active: false,
      velocity: 0.85,
    }));
  }
  return result;
}

export const DRUM_PRESET_BEATS: Record<string, { name: string; bpm: number; grid: Record<DrumVoice, number[]> }> = {
  synthwaveDrive: {
    name: '80s Synthwave Drive',
    bpm: 118,
    grid: {
      kick: [0, 4, 8, 12, 16, 20, 24, 28],
      snare: [8, 24],
      hihat: [2, 6, 10, 14, 18, 22, 26, 30],
      openhat: [14, 30],
      clap: [8, 24],
      tom: [28, 30],
      perc: [4, 12, 20],
      sub808: [0, 16],
    },
  },
  trapBanger: {
    name: '808 Trap Banger',
    bpm: 142,
    grid: {
      kick: [0, 10, 16, 24, 28],
      snare: [8, 24],
      hihat: [0, 2, 4, 6, 7, 8, 10, 12, 14, 15, 16, 18, 20, 22, 23, 24, 26, 28, 30, 31],
      openhat: [4, 20],
      clap: [8, 24],
      tom: [],
      perc: [6, 14, 22],
      sub808: [0, 6, 10, 16, 22, 26],
    },
  },
  cyberpunkTechno: {
    name: 'Cyberpunk Industrial 4x4',
    bpm: 134,
    grid: {
      kick: [0, 4, 8, 12, 16, 20, 24, 28],
      snare: [],
      hihat: [2, 6, 10, 14, 18, 22, 26, 30],
      openhat: [6, 14, 22, 30],
      clap: [8, 24],
      tom: [12, 26],
      perc: [1, 5, 9, 13, 17, 21, 25, 29],
      sub808: [0, 8, 16, 24],
    },
  },
  lofiChill: {
    name: 'Lo-Fi Chill Hop',
    bpm: 86,
    grid: {
      kick: [0, 6, 16, 22, 26],
      snare: [8, 24],
      hihat: [0, 4, 8, 12, 14, 16, 20, 24, 28, 30],
      openhat: [12, 28],
      clap: [],
      tom: [30],
      perc: [10, 18],
      sub808: [0, 16],
    },
  },
};

export function createDemoProject(): ProjectState {
  // Demo Project: "NEON HORIZON" (Synthwave / Cyberpunk in D minor, 126 BPM)
  const drumPattern = createEmptyDrumPattern(32);
  const demoBeat = DRUM_PRESET_BEATS.synthwaveDrive.grid;
  for (const voice of DRUM_VOICES) {
    if (demoBeat[voice]) {
      demoBeat[voice].forEach((step) => {
        if (step < 32) {
          drumPattern[voice][step] = { active: true, velocity: voice === 'hihat' ? 0.7 : 0.9 };
        }
      });
    }
  }

  const tracks: Track[] = [
    {
      id: 'track-drums',
      name: 'Godlike Drums 808',
      type: 'drums',
      role: 'drums',
      color: '#f43f5e',
      volume: 0.65,
      pan: 0.0,
      muted: false,
      solo: false,
      notes: [],
      drumPattern,
    },
    {
      id: 'track-bass',
      name: 'Cyber Reese Bass',
      type: 'synth',
      role: 'bass',
      color: '#8b5cf6',
      volume: 0.58,
      pan: 0.0,
      muted: false,
      solo: false,
      synthPatch: { ...SYNTH_PRESETS.cyberpunkBass },
      notes: [
        { id: 'b1', note: 'D2', step: 0, duration: 8, velocity: 0.85 },
        { id: 'b2', note: 'D2', step: 8, duration: 4, velocity: 0.8 },
        { id: 'b3', note: 'F2', step: 12, duration: 4, velocity: 0.85 },
        { id: 'b4', note: 'C2', step: 16, duration: 8, velocity: 0.85 },
        { id: 'b5', note: 'G2', step: 24, duration: 4, velocity: 0.8 },
        { id: 'b6', note: 'A#1', step: 28, duration: 4, velocity: 0.85 },
      ],
    },
    {
      id: 'track-chords',
      name: 'Glass Atmosphere',
      type: 'synth',
      role: 'chords',
      color: '#06b6d4',
      volume: 0.45,
      pan: -0.15,
      muted: false,
      solo: false,
      synthPatch: { ...SYNTH_PRESETS.glassPad },
      notes: [
        // Dm7 chord
        { id: 'c1', note: 'D3', step: 0, duration: 16, velocity: 0.75 },
        { id: 'c2', note: 'F3', step: 0, duration: 16, velocity: 0.7 },
        { id: 'c3', note: 'A3', step: 0, duration: 16, velocity: 0.75 },
        { id: 'c4', note: 'C4', step: 0, duration: 16, velocity: 0.65 },
        // Bb maj7 / C chord
        { id: 'c5', note: 'A#2', step: 16, duration: 8, velocity: 0.75 },
        { id: 'c6', note: 'D3', step: 16, duration: 8, velocity: 0.7 },
        { id: 'c7', note: 'F3', step: 16, duration: 8, velocity: 0.75 },
        { id: 'c8', note: 'A3', step: 16, duration: 8, velocity: 0.7 },
        // C major chord
        { id: 'c9', note: 'C3', step: 24, duration: 8, velocity: 0.75 },
        { id: 'c10', note: 'E3', step: 24, duration: 8, velocity: 0.7 },
        { id: 'c11', note: 'G3', step: 24, duration: 8, velocity: 0.75 },
      ],
    },
    {
      id: 'track-lead',
      name: 'Neon Blade Lead',
      type: 'synth',
      role: 'lead',
      color: '#10b981',
      volume: 0.52,
      pan: 0.1,
      muted: false,
      solo: false,
      synthPatch: { ...SYNTH_PRESETS.neonLead },
      notes: [
        { id: 'l1', note: 'D4', step: 0, duration: 3, velocity: 0.85 },
        { id: 'l2', note: 'F4', step: 4, duration: 2, velocity: 0.8 },
        { id: 'l3', note: 'A4', step: 6, duration: 4, velocity: 0.9 },
        { id: 'l4', note: 'G4', step: 10, duration: 2, velocity: 0.75 },
        { id: 'l5', note: 'F4', step: 12, duration: 2, velocity: 0.8 },
        { id: 'l6', note: 'E4', step: 14, duration: 2, velocity: 0.75 },
        { id: 'l7', note: 'D4', step: 16, duration: 4, velocity: 0.85 },
        { id: 'l8', note: 'C4', step: 20, duration: 4, velocity: 0.8 },
        { id: 'l9', note: 'E4', step: 24, duration: 4, velocity: 0.85 },
        { id: 'l10', note: 'D4', step: 28, duration: 4, velocity: 0.9 },
      ],
    },
    {
      id: 'track-arp',
      name: 'Cyber Arpeggio',
      type: 'synth',
      role: 'arp',
      color: '#f59e0b',
      volume: 0.46,
      pan: 0.25,
      muted: false,
      solo: false,
      synthPatch: { ...SYNTH_PRESETS.hyperPluck },
      notes: [
        { id: 'a1', note: 'D4', step: 0, duration: 1, velocity: 0.7 },
        { id: 'a2', note: 'A4', step: 2, duration: 1, velocity: 0.65 },
        { id: 'a3', note: 'D5', step: 4, duration: 1, velocity: 0.75 },
        { id: 'a4', note: 'F5', step: 6, duration: 1, velocity: 0.8 },
        { id: 'a5', note: 'D5', step: 8, duration: 1, velocity: 0.7 },
        { id: 'a6', note: 'A4', step: 10, duration: 1, velocity: 0.65 },
        { id: 'a7', note: 'F4', step: 12, duration: 1, velocity: 0.7 },
        { id: 'a8', note: 'A4', step: 14, duration: 1, velocity: 0.65 },
        { id: 'a9', note: 'A#4', step: 16, duration: 1, velocity: 0.75 },
        { id: 'a10', note: 'D5', step: 18, duration: 1, velocity: 0.7 },
        { id: 'a11', note: 'F5', step: 20, duration: 1, velocity: 0.8 },
        { id: 'a12', note: 'A#5', step: 22, duration: 1, velocity: 0.85 },
        { id: 'a13', note: 'C5', step: 24, duration: 1, velocity: 0.75 },
        { id: 'a14', note: 'E5', step: 26, duration: 1, velocity: 0.75 },
        { id: 'a15', note: 'G5', step: 28, duration: 1, velocity: 0.8 },
        { id: 'a16', note: 'E5', step: 30, duration: 1, velocity: 0.7 },
      ],
    },
  ];

  return {
    title: 'Neon Horizon',
    bpm: 126,
    totalBars: 2,
    timeSignature: [4, 4],
    key: 'D',
    scale: 'minor',
    swing: 0.0,
    masterVolume: 0.6,
    loop: true,
    metronome: false,
    tracks,
    activeTrackId: 'track-lead',
  };
}

export function createCleanEmptyProject(): ProjectState {
  // Pristine, clean empty studio session — zero noise or pre-filled clutter
  const emptyDrums = createEmptyDrumPattern(32);

  const tracks: Track[] = [
    {
      id: 'track-drums',
      name: '808 Drum Kit',
      type: 'drums',
      role: 'drums',
      color: '#f43f5e',
      volume: 0.65,
      pan: 0.0,
      muted: false,
      solo: false,
      notes: [],
      drumPattern: emptyDrums,
    },
    {
      id: 'track-lead',
      name: 'Init Lead Synth',
      type: 'synth',
      role: 'lead',
      color: '#06b6d4',
      volume: 0.52,
      pan: 0.0,
      muted: false,
      solo: false,
      synthPatch: { ...SYNTH_PRESETS.neonLead },
      notes: [],
    },
    {
      id: 'track-bass',
      name: 'Init Bass',
      type: 'synth',
      role: 'bass',
      color: '#8b5cf6',
      volume: 0.58,
      pan: 0.0,
      muted: false,
      solo: false,
      synthPatch: { ...SYNTH_PRESETS.cyberpunkBass },
      notes: [],
    },
  ];

  return {
    title: 'Clean Project',
    bpm: 128,
    totalBars: 2,
    timeSignature: [4, 4],
    key: 'C',
    scale: 'minor',
    swing: 0.0,
    masterVolume: 0.6,
    loop: true,
    metronome: false,
    tracks,
    activeTrackId: 'track-drums',
  };
}

export function createTrapDemoProject(): ProjectState {
  const drumPattern = createEmptyDrumPattern(32);
  const trapBeat = DRUM_PRESET_BEATS.trapBanger.grid;
  for (const voice of DRUM_VOICES) {
    if (trapBeat[voice]) {
      trapBeat[voice].forEach((step) => {
        if (step < 32) {
          drumPattern[voice][step] = { active: true, velocity: voice === 'hihat' ? 0.75 : 0.95 };
        }
      });
    }
  }

  const tracks: Track[] = [
    {
      id: 'track-drums',
      name: 'Trap 808 Drums',
      type: 'drums',
      role: 'drums',
      color: '#f43f5e',
      volume: 0.7,
      pan: 0.0,
      muted: false,
      solo: false,
      notes: [],
      drumPattern,
    },
    {
      id: 'track-bass',
      name: 'Sub 808 Bass',
      type: 'synth',
      role: 'bass',
      color: '#8b5cf6',
      volume: 0.65,
      pan: 0.0,
      muted: false,
      solo: false,
      synthPatch: { ...SYNTH_PRESETS.sub808Synth },
      notes: [
        { id: 'tb1', note: 'F1', step: 0, duration: 8, velocity: 0.9 },
        { id: 'tb2', note: 'G#1', step: 8, duration: 8, velocity: 0.85 },
        { id: 'tb3', note: 'D#1', step: 16, duration: 8, velocity: 0.9 },
        { id: 'tb4', note: 'F1', step: 24, duration: 8, velocity: 0.85 },
      ],
    },
    {
      id: 'track-lead',
      name: 'Dark Trap Bell',
      type: 'synth',
      role: 'lead',
      color: '#06b6d4',
      volume: 0.5,
      pan: 0.1,
      muted: false,
      solo: false,
      synthPatch: { ...SYNTH_PRESETS.hyperPluck },
      notes: [
        { id: 'tl1', note: 'F4', step: 0, duration: 2, velocity: 0.8 },
        { id: 'tl2', note: 'C5', step: 4, duration: 2, velocity: 0.85 },
        { id: 'tl3', note: 'G#4', step: 8, duration: 2, velocity: 0.8 },
        { id: 'tl4', note: 'G4', step: 12, duration: 2, velocity: 0.75 },
        { id: 'tl5', note: 'D#4', step: 16, duration: 2, velocity: 0.8 },
        { id: 'tl6', note: 'A#4', step: 20, duration: 2, velocity: 0.85 },
        { id: 'tl7', note: 'G#4', step: 24, duration: 2, velocity: 0.8 },
        { id: 'tl8', note: 'F4', step: 28, duration: 2, velocity: 0.9 },
      ],
    },
  ];

  return {
    title: '808 Trap Vault',
    bpm: 140,
    totalBars: 2,
    timeSignature: [4, 4],
    key: 'F',
    scale: 'minor',
    swing: 0.05,
    masterVolume: 0.6,
    loop: true,
    metronome: false,
    tracks,
    activeTrackId: 'track-drums',
  };
}

export function createLofiDemoProject(): ProjectState {
  const drumPattern = createEmptyDrumPattern(32);
  const lofiBeat = DRUM_PRESET_BEATS.lofiChill.grid;
  for (const voice of DRUM_VOICES) {
    if (lofiBeat[voice]) {
      lofiBeat[voice].forEach((step) => {
        if (step < 32) {
          drumPattern[voice][step] = { active: true, velocity: voice === 'hihat' ? 0.6 : 0.85 };
        }
      });
    }
  }

  const tracks: Track[] = [
    {
      id: 'track-drums',
      name: 'Lo-Fi Dusty Kit',
      type: 'drums',
      role: 'drums',
      color: '#f43f5e',
      volume: 0.62,
      pan: 0.0,
      muted: false,
      solo: false,
      notes: [],
      drumPattern,
    },
    {
      id: 'track-chords',
      name: 'Vintage Rhodes Pad',
      type: 'synth',
      role: 'chords',
      color: '#10b981',
      volume: 0.5,
      pan: -0.1,
      muted: false,
      solo: false,
      synthPatch: { ...SYNTH_PRESETS.glassPad },
      notes: [
        { id: 'lc1', note: 'C3', step: 0, duration: 16, velocity: 0.7 },
        { id: 'lc2', note: 'D#3', step: 0, duration: 16, velocity: 0.65 },
        { id: 'lc3', note: 'G3', step: 0, duration: 16, velocity: 0.7 },
        { id: 'lc4', note: 'A#3', step: 0, duration: 16, velocity: 0.65 },
        { id: 'lc5', note: 'G#2', step: 16, duration: 16, velocity: 0.7 },
        { id: 'lc6', note: 'C3', step: 16, duration: 16, velocity: 0.65 },
        { id: 'lc7', note: 'D#3', step: 16, duration: 16, velocity: 0.7 },
        { id: 'lc8', note: 'G3', step: 16, duration: 16, velocity: 0.65 },
      ],
    },
  ];

  return {
    title: 'Rainy Night Lo-Fi',
    bpm: 82,
    totalBars: 2,
    timeSignature: [4, 4],
    key: 'C',
    scale: 'minor',
    swing: 0.15,
    masterVolume: 0.6,
    loop: true,
    metronome: false,
    tracks,
    activeTrackId: 'track-chords',
  };
}
