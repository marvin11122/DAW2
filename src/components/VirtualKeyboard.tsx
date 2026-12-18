import React, { useState, useEffect, memo } from 'react';
import { Track, DrumVoice } from '../types/daw';
import { audioEngine } from '../audio/audioEngine';
import { NOTE_NAMES, noteToMidi, midiToNoteName, DRUM_VOICES } from '../data/presets';
import { Piano, Disc, Layers, Zap } from 'lucide-react';

interface VirtualKeyboardProps {
  activeTrack: Track;
}

export const VirtualKeyboard: React.FC<VirtualKeyboardProps> = memo(({ activeTrack }) => {
  const [octave, setOctave] = useState<number>(3);
  const [chordMode, setChordMode] = useState<'single' | 'triad' | 'seventh'>('single');
  const [pressedNote, setPressedNote] = useState<string | null>(null);
  const [pressedVoice, setPressedVoice] = useState<DrumVoice | null>(null);

  // Play note on synth track
  const handleTriggerNote = (noteName: string) => {
    setPressedNote(noteName);
    const baseMidi = noteToMidi(noteName);

    if (chordMode === 'single') {
      audioEngine.previewSynthNote(activeTrack.id, noteName, 0.5, 0.9);
    } else if (chordMode === 'triad') {
      // Minor/Major triad based on track scale
      const notes = [baseMidi, baseMidi + 3, baseMidi + 7];
      notes.forEach((m) => {
        audioEngine.previewSynthNote(activeTrack.id, midiToNoteName(m), 0.7, 0.85);
      });
    } else if (chordMode === 'seventh') {
      const notes = [baseMidi, baseMidi + 3, baseMidi + 7, baseMidi + 10];
      notes.forEach((m) => {
        audioEngine.previewSynthNote(activeTrack.id, midiToNoteName(m), 0.8, 0.8);
      });
    }

    setTimeout(() => setPressedNote(null), 250);
  };

  // Play drum pad
  const handleTriggerDrum = (voice: DrumVoice) => {
    setPressedVoice(voice);
    audioEngine.previewDrumVoice(voice, 0.95);
    setTimeout(() => setPressedVoice(null), 200);
  };

  // Computer keyboard bindings
  useEffect(() => {
    const keyMap: Record<string, number> = {
      a: 0, // C
      w: 1, // C#
      s: 2, // D
      e: 3, // D#
      d: 4, // E
      f: 5, // F
      t: 6, // F#
      g: 7, // G
      y: 8, // G#
      h: 9, // A
      u: 10, // A#
      j: 11, // B
      k: 12, // C next octave
      o: 13,
      l: 14,
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) return;
      const key = e.key.toLowerCase();
      if (keyMap[key] !== undefined) {
        const midi = (octave + 1) * 12 + keyMap[key];
        const noteName = midiToNoteName(midi);
        handleTriggerNote(noteName);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [octave, activeTrack.id, chordMode]);

  // Generate 25 keys (2 full octaves + 1 note)
  const baseMidi = (octave + 1) * 12;
  const keys: { midi: number; name: string; isBlack: boolean }[] = [];
  for (let i = 0; i <= 24; i++) {
    const midi = baseMidi + i;
    const name = midiToNoteName(midi);
    keys.push({ midi, name, isBlack: name.includes('#') });
  }

  return (
    <div className="h-44 bg-[#0d1017] border-t border-zinc-800 flex select-none shrink-0 shadow-2xl">
      {/* 8 Drum Pads Controller on Left */}
      <div className="w-80 p-2.5 border-r border-zinc-800 bg-[#0a0c10] flex flex-col justify-between shrink-0">
        <div className="flex items-center justify-between mb-1.5 px-1">
          <div className="flex items-center gap-1.5 text-xs font-bold text-rose-400">
            <Disc size={13} />
            <span className="uppercase tracking-wider text-[10px]">808 Trigger Pads</span>
          </div>
          <span className="text-[9px] font-mono text-zinc-500">Live Velocity</span>
        </div>

        {/* 4x2 Drum Pad Grid */}
        <div className="grid grid-cols-4 gap-1.5 flex-1">
          {DRUM_VOICES.map((voice) => {
            const isHit = pressedVoice === voice;
            return (
              <button
                key={voice}
                onMouseDown={() => handleTriggerDrum(voice)}
                className={`rounded-lg flex flex-col items-center justify-center p-1 font-bold text-[10px] uppercase tracking-wider transition-all duration-75 active:scale-95 shadow-md border ${
                  isHit
                    ? 'bg-rose-500 text-white border-white ring-4 ring-rose-500/40 scale-95'
                    : 'bg-[#151923] hover:bg-[#1a202d] text-zinc-300 border-zinc-800/80 hover:border-zinc-700'
                }`}
              >
                <span className="truncate">{voice}</span>
                <span className="text-[8px] opacity-50 font-mono mt-0.5">PAD</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Virtual Piano on Right */}
      <div className="flex-1 flex flex-col p-2.5 bg-[#0b0e14]">
        {/* Keyboard Toolbar */}
        <div className="flex items-center justify-between mb-2 px-1 text-xs">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-400">
              <Piano size={14} />
              <span className="uppercase tracking-wider text-[10px]">Live Keyboard Controller</span>
            </div>

            {/* Octave Controls */}
            <div className="flex items-center gap-1 bg-[#141822] px-2 py-0.5 rounded border border-zinc-800">
              <span className="text-[10px] uppercase font-bold text-zinc-400">Octave:</span>
              <button
                onClick={() => setOctave(Math.max(1, octave - 1))}
                className="w-5 h-5 rounded bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs flex items-center justify-center"
              >
                -
              </button>
              <span className="w-5 text-center font-mono font-bold text-cyan-300 text-xs">
                C{octave}
              </span>
              <button
                onClick={() => setOctave(Math.min(6, octave + 1))}
                className="w-5 h-5 rounded bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs flex items-center justify-center"
              >
                +
              </button>
            </div>

            {/* Chord Mode */}
            <div className="flex items-center gap-1 bg-[#141822] px-2 py-0.5 rounded border border-zinc-800">
              <span className="text-[10px] uppercase font-bold text-zinc-400">Chord:</span>
              {(['single', 'triad', 'seventh'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setChordMode(m)}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase transition ${
                    chordMode === m ? 'bg-indigo-500 text-white' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <span className="text-[10px] text-zinc-500 font-mono hidden md:inline">
            Mapped to: A, W, S, E, D, F, T, G, Y, H, U, J, K...
          </span>
        </div>

        {/* Realistic Piano Keyboard Surface */}
        <div className="flex-1 relative flex bg-black rounded-lg p-1 border border-zinc-800/80 shadow-inner overflow-hidden">
          {keys.map((k) => {
            const isHit = pressedNote === k.name;

            if (k.isBlack) {
              return (
                <button
                  key={k.name}
                  onMouseDown={() => handleTriggerNote(k.name)}
                  className={`absolute h-20 w-6 z-10 -ml-3 rounded-b-md transition-all active:scale-95 shadow-md flex items-end justify-center pb-1 text-[8px] font-mono font-bold ${
                    isHit
                      ? 'bg-cyan-400 text-black ring-2 ring-cyan-300'
                      : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-400 border border-zinc-800'
                  }`}
                  style={{
                    left: `${((k.midi - baseMidi) / 25) * 100}%`,
                  }}
                >
                  {k.name}
                </button>
              );
            }

            return (
              <button
                key={k.name}
                onMouseDown={() => handleTriggerNote(k.name)}
                className={`flex-1 h-full rounded-b-md transition-all active:scale-95 shadow border-x border-zinc-300/10 flex items-end justify-center pb-2 text-[9px] font-mono font-bold ${
                  isHit
                    ? 'bg-cyan-500 text-black ring-2 ring-cyan-300'
                    : 'bg-zinc-200 hover:bg-white text-zinc-800 active:bg-zinc-300'
                }`}
              >
                {k.name}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
});
VirtualKeyboard.displayName = 'VirtualKeyboard';
