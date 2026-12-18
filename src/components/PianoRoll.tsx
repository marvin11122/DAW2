import React, { useState, memo, useCallback } from 'react';
import { Track, Note, ProjectState } from '../types/daw';
import { audioEngine } from '../audio/audioEngine';
import {
  NOTE_NAMES,
  SCALES,
  noteToMidi,
  midiToNoteName,
} from '../data/presets';
import {
  Trash2,
  Sparkles,
  ArrowUp,
  ArrowDown,
  Wand2,
  Loader2,
} from 'lucide-react';

interface PianoRollProps {
  track: Track;
  project: ProjectState;
  currentStep: number;
  onUpdateTrackNotes: (notes: Note[]) => void;
  onOpenGeminiMelodyModal: (trackRole: string) => void;
}

interface PianoRollCanvasProps {
  notes: Note[];
  trackColor: string;
  midiRange: number[];
  startMidi: number;
  totalSteps: number;
  scaleHighlight: boolean;
  isNoteInScale: (midi: number) => boolean;
  onGridClick: (noteName: string, stepIdx: number) => void;
  onNoteDelete: (noteId: string) => void;
}

const PianoRollCanvas = memo<PianoRollCanvasProps>(({
  notes,
  trackColor,
  midiRange,
  startMidi,
  totalSteps,
  scaleHighlight,
  isNoteInScale,
  onGridClick,
  onNoteDelete,
}) => {
  return (
    <>
      {/* Grid Rows for Each Note (Zero-DOM-overhead CSS grid striping) */}
      {midiRange.map((midi) => {
        const noteName = midiToNoteName(midi);
        const isBlack = noteName.includes('#');
        const inKey = isNoteInScale(midi);

        return (
          <div
            key={midi}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const clickX = e.clientX - rect.left;
              const stepIdx = Math.floor((clickX / rect.width) * totalSteps);
              if (stepIdx >= 0 && stepIdx < totalSteps) {
                onGridClick(noteName, stepIdx);
              }
            }}
            style={{
              backgroundImage: `repeating-linear-gradient(to right, transparent, transparent calc(${100 / totalSteps}% - 1px), rgba(39, 39, 42, 0.35) calc(${100 / totalSteps}% - 1px), rgba(39, 39, 42, 0.35) ${100 / totalSteps}%)`,
            }}
            className={`h-7 w-full border-b border-zinc-800/40 relative cursor-pointer hover:brightness-125 transition-colors ${
              isBlack ? 'bg-black/40' : 'bg-zinc-950/20'
            } ${inKey && scaleHighlight ? 'bg-cyan-950/10' : ''}`}
          />
        );
      })}

      {/* Render Active Notes on Top of Grid */}
      {notes.map((note) => {
        const noteMidi = noteToMidi(note.note);
        const rowIdx = startMidi - noteMidi;
        if (rowIdx < 0 || rowIdx >= midiRange.length) return null;

        const leftPercent = (note.step / totalSteps) * 100;
        const widthPercent = (note.duration / totalSteps) * 100;
        const topPx = rowIdx * 28; // 28px height per row

        return (
          <div
            key={note.id}
            onClick={(e) => {
              e.stopPropagation();
              onNoteDelete(note.id);
            }}
            title={`${note.note} (Step ${note.step}, Dur ${note.duration}) - Click to Delete`}
            className="absolute h-[25px] rounded px-1.5 flex items-center justify-between text-[10px] font-mono font-bold text-white shadow-md border border-white/40 cursor-pointer active:scale-95 group transition hover:brightness-110 z-10"
            style={{
              top: `${topPx + 1}px`,
              left: `${leftPercent}%`,
              width: `${Math.max(2, widthPercent)}%`,
              backgroundColor: trackColor,
            }}
          >
            <span className="truncate">{note.note}</span>
            <span className="text-[8px] opacity-70 group-hover:opacity-100">
              ×{note.duration}
            </span>
          </div>
        );
      })}
    </>
  );
});
PianoRollCanvas.displayName = 'PianoRollCanvas';

export const PianoRoll: React.FC<PianoRollProps> = memo(({
  track,
  project,
  currentStep,
  onUpdateTrackNotes,
  onOpenGeminiMelodyModal,
}) => {
  const totalSteps = project.totalBars * 16;
  const [defaultDuration, setDefaultDuration] = useState<number>(4); // default quarter note (4 steps)
  const [scaleHighlight, setScaleHighlight] = useState(true);
  const [selectedKey, setSelectedKey] = useState(project.key || 'D');
  const [selectedScale, setSelectedScale] = useState(project.scale || 'minor');
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');

  // Generate piano keys from B4 down to C2 (36 semitones)
  const startMidi = 71; // B4
  const endMidi = 36; // C2
  const midiRange: number[] = [];
  for (let m = startMidi; m >= endMidi; m--) {
    midiRange.push(m);
  }

  // Determine which MIDI notes belong to the scale
  const rootNoteIndex = NOTE_NAMES.indexOf(selectedKey.toUpperCase());
  const scaleIntervals = SCALES[selectedScale] || SCALES.minor;
  const inScaleNotes = new Set<number>();
  scaleIntervals.forEach((interval) => {
    inScaleNotes.add((rootNoteIndex + interval) % 12);
  });

  const isNoteInScale = useCallback((midi: number) => {
    return inScaleNotes.has(midi % 12);
  }, [inScaleNotes]);

  // Click on grid to add or toggle note
  const handleGridClick = useCallback((noteName: string, stepIdx: number) => {
    const existingIndex = track.notes.findIndex(
      (n) => n.note === noteName && n.step === stepIdx
    );

    if (existingIndex >= 0) {
      // Remove note
      const nextNotes = track.notes.filter((_, i) => i !== existingIndex);
      onUpdateTrackNotes(nextNotes);
    } else {
      // Add note
      const newNote: Note = {
        id: `note-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        note: noteName,
        step: stepIdx,
        duration: defaultDuration,
        velocity: 0.85,
      };
      onUpdateTrackNotes([...track.notes, newNote]);
      audioEngine.previewSynthNote(track.id, noteName, 0.35, 0.85);
    }
  }, [track.notes, track.id, defaultDuration, onUpdateTrackNotes]);

  const handleNoteDelete = useCallback((noteId: string) => {
    onUpdateTrackNotes(track.notes.filter((n) => n.id !== noteId));
  }, [track.notes, onUpdateTrackNotes]);

  // Preview note on keyboard click
  const handlePreviewNote = (noteName: string) => {
    audioEngine.previewSynthNote(track.id, noteName, 0.45, 0.9);
  };

  // Transpose all notes in track (+12 or -12)
  const handleTranspose = (semitones: number) => {
    const updated = track.notes.map((n) => {
      const midi = noteToMidi(n.note);
      const newMidi = Math.max(24, Math.min(96, midi + semitones));
      return { ...n, note: midiToNoteName(newMidi) };
    });
    onUpdateTrackNotes(updated);
  };

  // Quantize all notes to 16th or 8th
  const handleQuantize = () => {
    const updated = track.notes.map((n) => ({
      ...n,
      step: Math.round(n.step),
    }));
    onUpdateTrackNotes(updated);
  };

  // Clear all notes in track
  const handleClear = () => {
    if (confirm('Clear all notes in this track?')) {
      onUpdateTrackNotes([]);
    }
  };

  // In-line Quick AI Melody generation
  const handleQuickAiGenerate = async () => {
    if (!aiPrompt.trim()) return;
    setIsAiGenerating(true);
    try {
      const res = await fetch('/api/gemini/generate-melody', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: aiPrompt,
          key: selectedKey,
          scale: selectedScale,
          totalSteps,
          role: track.role,
        }),
      });
      const json = await res.json();
      if (json.success && Array.isArray(json.data.notes)) {
        onUpdateTrackNotes(json.data.notes);
        setAiPrompt('');
      } else {
        alert(json.error || 'Failed to generate melody.');
      }
    } catch (err: any) {
      alert('AI Generation error: ' + err.message);
    } finally {
      setIsAiGenerating(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-[#0b0e14] overflow-hidden select-none">
      {/* Piano Roll Toolbar */}
      <div className="h-11 bg-[#10141d] border-b border-zinc-800 px-4 flex items-center justify-between gap-3 text-xs shrink-0">
        {/* Left: Track Info & Scale Helper */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span
              className="w-3 h-3 rounded-full shadow-sm"
              style={{ backgroundColor: track.color }}
            />
            <span className="font-bold text-zinc-100">{track.name}</span>
            <span className="text-[10px] text-zinc-500 uppercase font-mono">
              ({track.notes.length} notes)
            </span>
          </div>

          <div className="h-4 w-px bg-zinc-800" />

          {/* Key & Scale selector */}
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] uppercase font-bold text-zinc-500">Key:</span>
            <select
              value={selectedKey}
              onChange={(e) => setSelectedKey(e.target.value)}
              className="bg-zinc-800 text-zinc-200 rounded px-1.5 py-0.5 text-xs border border-zinc-700 font-mono"
            >
              {NOTE_NAMES.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>

            <select
              value={selectedScale}
              onChange={(e) => setSelectedScale(e.target.value)}
              className="bg-zinc-800 text-zinc-200 rounded px-1.5 py-0.5 text-xs border border-zinc-700 capitalize"
            >
              {Object.keys(SCALES).map((s) => (
                <option key={s} value={s}>
                  {s.replace(/([A-Z])/g, ' $1')}
                </option>
              ))}
            </select>

            <button
              onClick={() => setScaleHighlight(!scaleHighlight)}
              title="Toggle scale highlighting on grid"
              className={`px-2 py-0.5 rounded text-[11px] font-medium transition ${
                scaleHighlight
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                  : 'bg-zinc-800 text-zinc-400'
              }`}
            >
              Scale Guide
            </button>
          </div>

          <div className="h-4 w-px bg-zinc-800" />

          {/* Note Duration Selector */}
          <div className="flex items-center gap-1">
            <span className="text-[10px] uppercase font-bold text-zinc-500">Dur:</span>
            {[
              { label: '1/16', steps: 1 },
              { label: '1/8', steps: 2 },
              { label: '1/4', steps: 4 },
              { label: '1/2', steps: 8 },
            ].map((d) => (
              <button
                key={d.steps}
                onClick={() => setDefaultDuration(d.steps)}
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono transition ${
                  defaultDuration === d.steps
                    ? 'bg-cyan-500 text-black font-bold'
                    : 'bg-zinc-800 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        {/* Center: Inline Gemini Generator */}
        <div className="flex-1 max-w-sm flex items-center gap-1.5 bg-[#0a0c10] px-2 py-1 rounded-lg border border-zinc-800 focus-within:border-cyan-500/50 transition">
          <Wand2 size={13} className="text-cyan-400 shrink-0" />
          <input
            type="text"
            placeholder={`AI generate ${track.role} (e.g. "Dark arp in D minor")...`}
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleQuickAiGenerate()}
            className="w-full bg-transparent text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none"
          />
          <button
            onClick={handleQuickAiGenerate}
            disabled={isAiGenerating || !aiPrompt.trim()}
            className="px-2 py-0.5 rounded bg-indigo-600 hover:bg-indigo-500 text-[10px] font-bold text-white shrink-0 active:scale-95 disabled:opacity-40 transition"
          >
            {isAiGenerating ? <Loader2 size={10} className="animate-spin" /> : 'Gen'}
          </button>
        </div>

        {/* Right: Transpose, Quantize, Clear */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => handleTranspose(12)}
            title="Transpose Octave Up (+12)"
            className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] font-mono flex items-center gap-0.5"
          >
            <ArrowUp size={11} /> +Oct
          </button>
          <button
            onClick={() => handleTranspose(-12)}
            title="Transpose Octave Down (-12)"
            className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] font-mono flex items-center gap-0.5"
          >
            <ArrowDown size={11} /> -Oct
          </button>

          <button
            onClick={handleQuantize}
            title="Quantize notes"
            className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] font-semibold"
          >
            Quantize
          </button>

          <button
            onClick={handleClear}
            title="Clear all notes"
            className="p-1 rounded text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 transition"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {/* Main Piano Roll Workspace */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left: Interactive Piano Keyboard sidebar */}
        <div className="w-20 bg-[#12161f] border-r border-zinc-800 flex flex-col overflow-y-auto shrink-0 z-10 shadow-lg">
          {midiRange.map((midi) => {
            const noteName = midiToNoteName(midi);
            const isBlack = noteName.includes('#');
            const inKey = isNoteInScale(midi);

            return (
              <button
                key={midi}
                onClick={() => handlePreviewNote(noteName)}
                className={`h-7 px-1.5 flex items-center justify-between border-b border-zinc-800/80 text-[10px] font-mono transition active:bg-cyan-500 ${
                  isBlack
                    ? 'bg-[#0f1218] text-zinc-400 hover:bg-zinc-800'
                    : 'bg-[#1a202c] text-zinc-200 hover:bg-zinc-700'
                } ${inKey && scaleHighlight ? 'border-r-2 border-r-cyan-400' : ''}`}
              >
                <span className="font-semibold">{noteName}</span>
                {inKey && scaleHighlight && (
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400/80" />
                )}
              </button>
            );
          })}
        </div>

        {/* Right: Note Grid Workspace */}
        <div className="flex-1 flex flex-col overflow-auto relative bg-[#090b10]">
          {/* Top Step Number Header */}
          <div className="h-6 sticky top-0 bg-[#0d1017] border-b border-zinc-800 flex z-10 shrink-0">
            {Array.from({ length: totalSteps }).map((_, stepIdx) => (
              <div
                key={stepIdx}
                className={`flex-1 min-w-[28px] border-r border-zinc-800/60 flex items-center justify-center text-[9px] font-mono ${
                  stepIdx % 4 === 0 ? 'text-cyan-400 font-bold bg-zinc-900/30' : 'text-zinc-600'
                }`}
              >
                {stepIdx + 1}
              </div>
            ))}
          </div>

          {/* Grid Canvas + Hardware-Accelerated Playhead Needle */}
          <div className="flex-1 relative">
            <PianoRollCanvas
              notes={track.notes}
              trackColor={track.color}
              midiRange={midiRange}
              startMidi={startMidi}
              totalSteps={totalSteps}
              scaleHighlight={scaleHighlight}
              isNoteInScale={isNoteInScale}
              onGridClick={handleGridClick}
              onNoteDelete={handleNoteDelete}
            />

            {/* Playhead vertical needle */}
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-cyan-400 shadow-[0_0_8px_#22d3ee] pointer-events-none z-20 will-change-transform"
              style={{ left: `${(currentStep / totalSteps) * 100}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
});
PianoRoll.displayName = 'PianoRoll';
