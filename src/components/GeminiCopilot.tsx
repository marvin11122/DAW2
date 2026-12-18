import React, { useState } from 'react';
import { ProjectState, Track, Note, DrumVoice, DrumStep } from '../types/daw';
import { createEmptyDrumPattern, DRUM_VOICES, NOTE_NAMES } from '../data/presets';
import {
  Sparkles,
  X,
  Music,
  Disc,
  Sliders,
  MessageSquare,
  Wand2,
  Play,
  Check,
  Loader2,
  Zap,
  Flame,
} from 'lucide-react';
import { audioEngine } from '../audio/audioEngine';

interface GeminiCopilotProps {
  isOpen: boolean;
  onClose: () => void;
  project: ProjectState;
  onUpdateProject: (updater: (prev: ProjectState) => ProjectState) => void;
}

export const GeminiCopilot: React.FC<GeminiCopilotProps> = ({
  isOpen,
  onClose,
  project,
  onUpdateProject,
}) => {
  const [tab, setTab] = useState<'song' | 'melody' | 'drums' | 'sound' | 'chat'>('song');

  // Full Song State
  const [songPrompt, setSongPrompt] = useState('Cyberpunk Industrial chase in D minor 140 BPM');
  const [isGeneratingSong, setIsGeneratingSong] = useState(false);
  const [songResult, setSongResult] = useState<any>(null);

  // Melody State
  const [melodyPrompt, setMelodyPrompt] = useState('Catchy futuristic neon lead hook with syncopation');
  const [targetTrackRole, setTargetTrackRole] = useState<'lead' | 'bass' | 'chords' | 'arp'>('lead');
  const [melodyKey, setMelodyKey] = useState(project.key || 'D');
  const [melodyScale, setMelodyScale] = useState(project.scale || 'minor');
  const [isGeneratingMelody, setIsGeneratingMelody] = useState(false);
  const [melodyResult, setMelodyResult] = useState<any>(null);

  // Drums State
  const [drumPrompt, setDrumPrompt] = useState('Heavy 808 trap bounce with triplet rolling hi-hats');
  const [drumGenre, setDrumGenre] = useState('Trap');
  const [isGeneratingDrums, setIsGeneratingDrums] = useState(false);
  const [drumResult, setDrumResult] = useState<any>(null);

  // Chat State
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<{ role: 'user' | 'gemini'; text: string }[]>([
    {
      role: 'gemini',
      text: "Greetings Producer! I am your Godlike Gemini Copilot. I can compose full song arrangements, program drum patterns, write melodies in any key, design custom synth patches, or give you mixing and mastering advice. What are we creating today?",
    },
  ]);
  const [isChatSending, setIsChatSending] = useState(false);

  if (!isOpen) return null;

  // 1. Generate Full Song
  const handleGenerateSong = async () => {
    try {
      setIsGeneratingSong(true);
      const res = await fetch('/api/gemini/generate-song', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: songPrompt }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setSongResult(json.data);
      } else {
        alert(json.error || 'Failed to generate song.');
      }
    } catch (e: any) {
      alert('Error generating song: ' + e.message);
    } finally {
      setIsGeneratingSong(false);
    }
  };

  // Apply Full Song to Project
  const handleApplySong = () => {
    if (!songResult) return;

    onUpdateProject((prev) => {
      const totalSteps = prev.totalBars * 16;
      const updatedTracks = prev.tracks.map((t) => {
        // Drums
        if (t.type === 'drums' && songResult.drums) {
          const newPattern = createEmptyDrumPattern(totalSteps);
          for (const [voice, stepArray] of Object.entries(songResult.drums)) {
            if (DRUM_VOICES.includes(voice as DrumVoice) && Array.isArray(stepArray)) {
              (stepArray as number[]).forEach((s) => {
                if (s >= 0 && s < totalSteps) {
                  newPattern[voice as DrumVoice][s] = {
                    active: true,
                    velocity: voice === 'hihat' ? 0.75 : 0.95,
                  };
                }
              });
            }
          }
          return { ...t, drumPattern: newPattern };
        }

        // Bass
        if (t.role === 'bass' && songResult.bassNotes) {
          const notes: Note[] = songResult.bassNotes.map((n: any, idx: number) => ({
            id: `ai-bass-${idx}`,
            note: n.note,
            step: Math.min(totalSteps - 1, n.step),
            duration: Math.max(1, n.duration || 2),
            velocity: n.velocity || 0.85,
          }));
          return { ...t, notes };
        }

        // Chords
        if (t.role === 'chords' && songResult.chordNotes) {
          const notes: Note[] = songResult.chordNotes.map((n: any, idx: number) => ({
            id: `ai-chord-${idx}`,
            note: n.note,
            step: Math.min(totalSteps - 1, n.step),
            duration: Math.max(1, n.duration || 4),
            velocity: n.velocity || 0.8,
          }));
          return { ...t, notes };
        }

        // Lead
        if (t.role === 'lead' && songResult.leadNotes) {
          const notes: Note[] = songResult.leadNotes.map((n: any, idx: number) => ({
            id: `ai-lead-${idx}`,
            note: n.note,
            step: Math.min(totalSteps - 1, n.step),
            duration: Math.max(1, n.duration || 2),
            velocity: n.velocity || 0.9,
          }));
          return { ...t, notes };
        }

        // Arp
        if (t.role === 'arp' && songResult.arpNotes) {
          const notes: Note[] = songResult.arpNotes.map((n: any, idx: number) => ({
            id: `ai-arp-${idx}`,
            note: n.note,
            step: Math.min(totalSteps - 1, n.step),
            duration: Math.max(1, n.duration || 1),
            velocity: n.velocity || 0.8,
          }));
          return { ...t, notes };
        }

        return t;
      });

      return {
        ...prev,
        title: songResult.songTitle || prev.title,
        bpm: songResult.bpm || prev.bpm,
        key: songResult.key || prev.key,
        scale: songResult.scale || prev.scale,
        tracks: updatedTracks,
      };
    });

    onClose();
  };

  // 2. Generate Melody
  const handleGenerateMelody = async () => {
    try {
      setIsGeneratingMelody(true);
      const res = await fetch('/api/gemini/generate-melody', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: melodyPrompt,
          key: melodyKey,
          scale: melodyScale,
          genre: 'Electronic',
          bars: project.totalBars,
          tempo: project.bpm,
          trackType: targetTrackRole,
        }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setMelodyResult(json.data);
      } else {
        alert(json.error || 'Failed to generate melody.');
      }
    } catch (e: any) {
      alert('Error generating melody: ' + e.message);
    } finally {
      setIsGeneratingMelody(false);
    }
  };

  // Apply Melody to Track
  const handleApplyMelody = () => {
    if (!melodyResult || !melodyResult.notes) return;

    const targetTrack = project.tracks.find((t) => t.role === targetTrackRole && t.type === 'synth') ||
      project.tracks.find((t) => t.id === project.activeTrackId);
    if (!targetTrack) return;

    const totalSteps = project.totalBars * 16;
    const formattedNotes: Note[] = melodyResult.notes.map((n: any, idx: number) => ({
      id: `ai-mel-${Date.now()}-${idx}`,
      note: n.note,
      step: Math.min(totalSteps - 1, n.step),
      duration: Math.max(1, n.duration || 2),
      velocity: n.velocity || 0.85,
    }));

    onUpdateProject((prev) => ({
      ...prev,
      tracks: prev.tracks.map((t) => (t.id === targetTrack.id ? { ...t, notes: formattedNotes } : t)),
    }));

    onClose();
  };

  // 3. Generate Drums
  const handleGenerateDrums = async () => {
    try {
      setIsGeneratingDrums(true);
      const res = await fetch('/api/gemini/generate-drums', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: drumPrompt,
          genre: drumGenre,
          steps: project.totalBars * 16,
        }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setDrumResult(json.data);
      } else {
        alert(json.error || 'Failed to generate drums.');
      }
    } catch (e: any) {
      alert('Error generating drums: ' + e.message);
    } finally {
      setIsGeneratingDrums(false);
    }
  };

  // Apply Drums to Track
  const handleApplyDrums = () => {
    if (!drumResult || !drumResult.grid) return;
    const totalSteps = project.totalBars * 16;
    const drumTrack = project.tracks.find((t) => t.type === 'drums');
    if (!drumTrack) return;

    const newPattern = createEmptyDrumPattern(totalSteps);
    for (const [voice, stepArray] of Object.entries(drumResult.grid)) {
      if (DRUM_VOICES.includes(voice as DrumVoice) && Array.isArray(stepArray)) {
        (stepArray as number[]).forEach((s) => {
          if (s >= 0 && s < totalSteps) {
            newPattern[voice as DrumVoice][s] = {
              active: true,
              velocity: voice === 'hihat' ? 0.75 : 0.95,
            };
          }
        });
      }
    }

    onUpdateProject((prev) => ({
      ...prev,
      tracks: prev.tracks.map((t) => (t.id === drumTrack.id ? { ...t, drumPattern: newPattern } : t)),
    }));

    onClose();
  };

  // 4. Send Producer Chat
  const handleSendChat = async () => {
    if (!chatInput.trim()) return;
    const userMsg = chatInput;
    setChatMessages((prev) => [...prev, { role: 'user', text: userMsg }]);
    setChatInput('');

    try {
      setIsChatSending(true);
      const res = await fetch('/api/gemini/producer-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMsg,
          projectContext: {
            title: project.title,
            bpm: project.bpm,
            key: project.key,
            scale: project.scale,
            trackCount: project.tracks.length,
          },
        }),
      });
      const json = await res.json();
      if (json.success && json.reply) {
        setChatMessages((prev) => [...prev, { role: 'gemini', text: json.reply }]);
      } else {
        setChatMessages((prev) => [
          ...prev,
          { role: 'gemini', text: 'Error contacting AI producer: ' + (json.error || 'Check API key.') },
        ]);
      }
    } catch (e: any) {
      setChatMessages((prev) => [
        ...prev,
        { role: 'gemini', text: 'Network error: ' + e.message },
      ]);
    } finally {
      setIsChatSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 select-none">
      <div className="bg-[#0f121a] border border-zinc-700/80 rounded-2xl w-full max-w-3xl h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="h-14 px-5 border-b border-zinc-800 flex items-center justify-between bg-[#141822] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-cyan-500 via-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <Sparkles size={16} className="text-white animate-pulse" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                Gemini Godlike Producer Copilot
                <span className="px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-300 text-[9px] font-bold border border-cyan-500/30">
                  AI ENGINE
                </span>
              </h2>
              <p className="text-[10px] text-zinc-400">
                Compose full multitrack songs, melodies, drum grooves, and sound patches
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center px-5 gap-1 border-b border-zinc-800/80 bg-[#11141e] shrink-0 text-xs font-semibold">
          <button
            onClick={() => setTab('song')}
            className={`py-3 px-3.5 border-b-2 flex items-center gap-1.5 transition ${
              tab === 'song'
                ? 'border-cyan-400 text-cyan-300 bg-cyan-950/20'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Wand2 size={13} />
            Full Song Arranger
          </button>

          <button
            onClick={() => setTab('melody')}
            className={`py-3 px-3.5 border-b-2 flex items-center gap-1.5 transition ${
              tab === 'melody'
                ? 'border-indigo-400 text-indigo-300 bg-indigo-950/20'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Music size={13} />
            Melody & Chords
          </button>

          <button
            onClick={() => setTab('drums')}
            className={`py-3 px-3.5 border-b-2 flex items-center gap-1.5 transition ${
              tab === 'drums'
                ? 'border-rose-400 text-rose-300 bg-rose-950/20'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Disc size={13} />
            808 Beat Architect
          </button>

          <button
            onClick={() => setTab('chat')}
            className={`py-3 px-3.5 border-b-2 flex items-center gap-1.5 transition ${
              tab === 'chat'
                ? 'border-purple-400 text-purple-300 bg-purple-950/20'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <MessageSquare size={13} />
            Producer Advice
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {/* TAB 1: FULL SONG ARRANGER */}
          {tab === 'song' && (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-zinc-300 block mb-1">
                  Describe Your Vision
                </label>
                <textarea
                  rows={3}
                  value={songPrompt}
                  onChange={(e) => setSongPrompt(e.target.value)}
                  placeholder="e.g. 'Dark Cyberpunk 140BPM chase in D minor with aggressive reese bass and punchy techno kick' or 'Lush 80s Synthwave Sunset'..."
                  className="w-full bg-[#141822] border border-zinc-700/80 rounded-xl p-3 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-cyan-400"
                />
              </div>

              {/* Quick Prompt Suggestions */}
              <div>
                <span className="text-[10px] uppercase font-bold text-zinc-400 block mb-1.5">
                  Instant Styles:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    'Cyberpunk Overdrive in Dm 138BPM',
                    '80s Neon Sunset Synthwave in Am 118BPM',
                    'Heavy 808 Trap Banger in F#m 142BPM',
                    'Lo-Fi Study Chill Hop in D#m 86BPM',
                    'Future Bass Euphoria in F Major 150BPM',
                  ].map((preset) => (
                    <button
                      key={preset}
                      onClick={() => setSongPrompt(preset)}
                      className="px-2.5 py-1 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 text-xs font-medium border border-zinc-700/60 active:scale-95 transition"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              {/* Generate Button */}
              <button
                onClick={handleGenerateSong}
                disabled={isGeneratingSong || !songPrompt.trim()}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 via-indigo-500 to-purple-600 hover:from-cyan-400 hover:via-indigo-400 hover:to-purple-500 text-white font-bold text-sm shadow-lg shadow-cyan-500/20 active:scale-98 transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isGeneratingSong ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Gemini Composing Multitrack Arrangement...</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={16} />
                    <span>Generate Full Multitrack Song</span>
                  </>
                )}
              </button>

              {/* Generated Result Preview */}
              {songResult && (
                <div className="mt-4 p-4 rounded-xl bg-[#141824] border border-cyan-500/40 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-black text-cyan-300">
                        {songResult.songTitle}
                      </h3>
                      <p className="text-xs text-zinc-400">
                        {songResult.genre} • {songResult.bpm} BPM • {songResult.key} {songResult.scale}
                      </p>
                    </div>

                    <button
                      onClick={handleApplySong}
                      className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-black font-extrabold text-xs shadow-md active:scale-95 transition flex items-center gap-1.5"
                    >
                      <Check size={14} />
                      Apply to Project
                    </button>
                  </div>

                  <p className="text-xs text-zinc-300 bg-black/40 p-2.5 rounded-lg font-mono">
                    {songResult.arrangementNotes || 'Coordinated bass, chords, lead melody, and punchy drum pattern ready.'}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: MELODY & CHORDS */}
          {tab === 'melody' && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                {/* Target Role */}
                <div>
                  <label className="text-[10px] uppercase font-bold text-zinc-400 block mb-1">
                    Track Role
                  </label>
                  <select
                    value={targetTrackRole}
                    onChange={(e) => setTargetTrackRole(e.target.value as any)}
                    className="w-full bg-[#141822] border border-zinc-700 rounded-lg p-2 text-xs text-zinc-200 font-bold"
                  >
                    <option value="lead">Lead Melody</option>
                    <option value="bass">Bassline Groove</option>
                    <option value="chords">Chord Progression / Pad</option>
                    <option value="arp">Arpeggiator Motif</option>
                  </select>
                </div>

                {/* Key */}
                <div>
                  <label className="text-[10px] uppercase font-bold text-zinc-400 block mb-1">
                    Root Key
                  </label>
                  <select
                    value={melodyKey}
                    onChange={(e) => setMelodyKey(e.target.value)}
                    className="w-full bg-[#141822] border border-zinc-700 rounded-lg p-2 text-xs text-zinc-200 font-bold"
                  >
                    {NOTE_NAMES.map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </div>

                {/* Scale */}
                <div>
                  <label className="text-[10px] uppercase font-bold text-zinc-400 block mb-1">
                    Scale Mode
                  </label>
                  <select
                    value={melodyScale}
                    onChange={(e) => setMelodyScale(e.target.value)}
                    className="w-full bg-[#141822] border border-zinc-700 rounded-lg p-2 text-xs text-zinc-200 font-bold"
                  >
                    <option value="minor">Natural Minor</option>
                    <option value="major">Major</option>
                    <option value="dorian">Dorian</option>
                    <option value="phrygian">Phrygian</option>
                    <option value="pentatonicMinor">Minor Pentatonic</option>
                    <option value="blues">Blues</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-zinc-300 block mb-1">
                  Style or Motif Concept
                </label>
                <input
                  type="text"
                  value={melodyPrompt}
                  onChange={(e) => setMelodyPrompt(e.target.value)}
                  placeholder="e.g. 'Euphoric synthwave lead with 16th-note runs', 'Heavy syncopated acid bassline'..."
                  className="w-full bg-[#141822] border border-zinc-700/80 rounded-xl p-3 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-indigo-400"
                />
              </div>

              <button
                onClick={handleGenerateMelody}
                disabled={isGeneratingMelody || !melodyPrompt.trim()}
                className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm shadow-md active:scale-98 transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isGeneratingMelody ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Generating Melodic Motif...</span>
                  </>
                ) : (
                  <>
                    <Music size={16} />
                    <span>Generate Melody in Key</span>
                  </>
                )}
              </button>

              {melodyResult && (
                <div className="mt-4 p-4 rounded-xl bg-[#141824] border border-indigo-500/40 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-bold text-indigo-300">
                        {melodyResult.trackTitle || 'Generated Motif'}
                      </h4>
                      <p className="text-xs text-zinc-400">
                        {melodyResult.notes?.length || 0} notes generated • {melodyResult.chordProgression || ''}
                      </p>
                    </div>

                    <button
                      onClick={handleApplyMelody}
                      className="px-4 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs shadow active:scale-95 transition flex items-center gap-1.5"
                    >
                      <Check size={14} />
                      Insert into Track
                    </button>
                  </div>
                  {melodyResult.productionTip && (
                    <p className="text-xs text-zinc-300 italic">
                      Tip: {melodyResult.productionTip}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: DRUMS */}
          {tab === 'drums' && (
            <div className="space-y-4">
              <div>
                <label className="text-[10px] uppercase font-bold text-zinc-400 block mb-1">
                  Genre
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {['Trap', 'Techno', 'Synthwave', 'Drum & Bass', 'Boom Bap', 'House', 'Ambient', 'UK Drill'].map((g) => (
                    <button
                      key={g}
                      onClick={() => setDrumGenre(g)}
                      className={`py-1.5 rounded-lg text-xs font-semibold transition ${
                        drumGenre === g ? 'bg-rose-500 text-white' : 'bg-zinc-800 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-zinc-300 block mb-1">
                  Beat Prompt & Vibe
                </label>
                <input
                  type="text"
                  value={drumPrompt}
                  onChange={(e) => setDrumPrompt(e.target.value)}
                  placeholder="e.g. 'Fast hi-hat rolls with heavy syncopated kicks and ghost snares'..."
                  className="w-full bg-[#141822] border border-zinc-700/80 rounded-xl p-3 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-rose-400"
                />
              </div>

              <button
                onClick={handleGenerateDrums}
                disabled={isGeneratingDrums || !drumPrompt.trim()}
                className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm shadow-md active:scale-98 transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isGeneratingDrums ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Programming Drum Pattern...</span>
                  </>
                ) : (
                  <>
                    <Disc size={16} />
                    <span>Generate 808 Pattern</span>
                  </>
                )}
              </button>

              {drumResult && (
                <div className="mt-4 p-4 rounded-xl bg-[#141824] border border-rose-500/40 flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-rose-300">
                      {drumResult.patternName || 'Generated Beat'}
                    </h4>
                    <p className="text-xs text-zinc-400">
                      {drumResult.description || 'Custom multi-voice drum pattern ready.'}
                    </p>
                  </div>

                  <button
                    onClick={handleApplyDrums}
                    className="px-4 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-bold text-xs shadow active:scale-95 transition flex items-center gap-1.5"
                  >
                    <Check size={14} />
                    Load into 808 Drums
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: CHAT */}
          {tab === 'chat' && (
            <div className="flex flex-col h-full space-y-3">
              <div className="flex-1 overflow-y-auto space-y-3 pr-1 max-h-[380px]">
                {chatMessages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-xl text-xs leading-relaxed max-w-[85%] ${
                      m.role === 'user'
                        ? 'ml-auto bg-cyan-600 text-white'
                        : 'bg-[#151924] border border-zinc-800 text-zinc-200'
                    }`}
                  >
                    <span className="font-bold text-[10px] uppercase opacity-60 block mb-1">
                      {m.role === 'user' ? 'You' : 'Gemini Master Producer'}
                    </span>
                    <p className="whitespace-pre-wrap">{m.text}</p>
                  </div>
                ))}
              </div>

              {/* Chat Input Bar */}
              <div className="flex items-center gap-2 pt-2 border-t border-zinc-800">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendChat()}
                  placeholder="Ask for mix tips, chord substitutions, songwriting concepts..."
                  className="flex-1 bg-[#141822] border border-zinc-700/80 rounded-xl px-3 py-2.5 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-purple-400"
                />
                <button
                  onClick={handleSendChat}
                  disabled={isChatSending || !chatInput.trim()}
                  className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shrink-0 active:scale-95 disabled:opacity-40 transition"
                >
                  {isChatSending ? <Loader2 size={13} className="animate-spin" /> : 'Send'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
