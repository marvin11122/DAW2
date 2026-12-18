import React, { useState, useEffect, memo } from 'react';
import {
  Play,
  Pause,
  Square,
  Circle,
  Repeat,
  Sparkles,
  Download,
  FolderOpen,
  Save,
  Volume2,
  Clock,
  Music2,
  Loader2,
  Undo2,
  Redo2,
  FilePlus,
  ChevronDown,
  Trash2,
} from 'lucide-react';
import { ProjectState } from '../types/daw';
import { audioEngine } from '../audio/audioEngine';
import { exportProjectToWav } from '../audio/exporter';
import { Visualizer } from './Visualizer';
import {
  createCleanEmptyProject,
  createDemoProject,
  createTrapDemoProject,
  createLofiDemoProject,
  DRUM_PRESET_BEATS,
} from '../data/presets';

interface TransportBarProps {
  project: ProjectState;
  isPlaying: boolean;
  currentStep: number;
  onUpdateProject: (updater: (prev: ProjectState) => ProjectState) => void;
  onTogglePlay: () => void;
  onStop: () => void;
  onOpenGeminiCopilot: () => void;
  isRecordingMic: boolean;
  onToggleRecordMic: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  onLoadTemplate?: (templateType: 'clean' | 'cyberpunk' | 'trap' | 'lofi') => void;
  onClearSession?: () => void;
}

export const TransportBar: React.FC<TransportBarProps> = memo(({
  project,
  isPlaying,
  currentStep,
  onUpdateProject,
  onTogglePlay,
  onStop,
  onOpenGeminiCopilot,
  isRecordingMic,
  onToggleRecordMic,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onLoadTemplate,
  onClearSession,
}) => {
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [isTemplateMenuOpen, setIsTemplateMenuOpen] = useState(false);

  // Tap tempo helper
  const [tapTimes, setTapTimes] = useState<number[]>([]);
  const handleTapTempo = () => {
    const now = Date.now();
    const newTaps = [...tapTimes.filter((t) => now - t < 2500), now];
    setTapTimes(newTaps);

    if (newTaps.length >= 2) {
      const intervals = [];
      for (let i = 1; i < newTaps.length; i++) {
        intervals.push(newTaps[i] - newTaps[i - 1]);
      }
      const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
      const calculatedBpm = Math.round(60000 / avgInterval);
      const clampedBpm = Math.max(50, Math.min(240, calculatedBpm));
      onUpdateProject((p) => ({ ...p, bpm: clampedBpm }));
    }
  };

  // WAV Export handler
  const handleExportWav = async () => {
    try {
      setIsExporting(true);
      setExportProgress(10);
      const wavBlob = await exportProjectToWav(project, (p) => setExportProgress(p));
      const url = URL.createObjectURL(wavBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${project.title.replace(/\s+/g, '_')}_Master.wav`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error('Export failed:', err);
      alert('Audio export encountered an issue: ' + err.message);
    } finally {
      setIsExporting(false);
      setExportProgress(0);
    }
  };

  // Calculate Bars : Beats : 16ths
  const barNumber = Math.floor(currentStep / 16) + 1;
  const beatNumber = Math.floor((currentStep % 16) / 4) + 1;
  const stepInBeat = (currentStep % 4) + 1;

  // Save Project to JSON
  const handleSaveProject = () => {
    const json = JSON.stringify(project, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.title.replace(/\s+/g, '_')}.geminidaw`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Load Project from JSON
  const handleLoadProject = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const loaded = JSON.parse(ev.target?.result as string);
        if (loaded && loaded.tracks) {
          onUpdateProject(() => loaded);
        }
      } catch (err) {
        alert('Invalid project file format.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <header className="h-16 bg-[#0e1117] border-b border-zinc-800/80 px-4 flex items-center justify-between gap-3 select-none z-30 shadow-md">
      {/* Left: Branding & Transport Control */}
      <div className="flex items-center gap-3">
        {/* Brand */}
        <div className="flex items-center gap-2 pr-3 border-r border-zinc-800">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-cyan-600 via-indigo-600 to-fuchsia-600 flex items-center justify-center shadow-lg shadow-cyan-500/20 ring-1 ring-cyan-400/40">
            <Music2 size={18} className="text-white" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold tracking-wider text-xs bg-gradient-to-r from-cyan-400 via-sky-300 to-indigo-300 bg-clip-text text-transparent font-['Chakra_Petch']">
                GEMINI DAW
              </span>
              <span className="px-1.5 py-0.2 rounded bg-indigo-500/20 text-indigo-300 text-[9px] font-semibold tracking-wide border border-indigo-500/30">
                GODLIKE
              </span>
            </div>
            <span className="text-[10px] text-zinc-500 font-mono block -mt-0.5 truncate max-w-[110px]">
              {project.title}
            </span>
          </div>
        </div>

        {/* Playback Transport Buttons */}
        <div className="flex items-center gap-1.5 bg-[#141820] p-1 rounded-lg border border-zinc-800 shadow-inner">
          <button
            onClick={onStop}
            title="Stop & Return to Start (Enter)"
            className="w-9 h-9 rounded-md flex items-center justify-center text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60 active:scale-95 transition"
          >
            <Square size={14} className="fill-current" />
          </button>

          <button
            onClick={onTogglePlay}
            title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
            className={`w-10 h-9 rounded-md flex items-center justify-center font-bold text-white shadow-md active:scale-95 transition ${
              isPlaying
                ? 'bg-emerald-500 hover:bg-emerald-400 ring-2 ring-emerald-400/40 shadow-emerald-500/20'
                : 'bg-cyan-600 hover:bg-cyan-500 shadow-cyan-600/20'
            }`}
          >
            {isPlaying ? <Pause size={17} className="fill-current" /> : <Play size={17} className="fill-current ml-0.5" />}
          </button>

          <button
            onClick={onToggleRecordMic}
            title="Record Audio via Microphone"
            className={`w-9 h-9 rounded-md flex items-center justify-center transition active:scale-95 ${
              isRecordingMic
                ? 'bg-rose-600 text-white animate-pulse ring-2 ring-rose-500'
                : 'text-rose-500/80 hover:text-rose-400 hover:bg-rose-950/30'
            }`}
          >
            <Circle size={14} className="fill-current" />
          </button>

          <button
            onClick={() => onUpdateProject((p) => ({ ...p, loop: !p.loop }))}
            title="Toggle Loop (L)"
            className={`w-9 h-9 rounded-md flex items-center justify-center transition ${
              project.loop ? 'text-cyan-400 bg-cyan-950/40 border border-cyan-700/50' : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            <Repeat size={14} />
          </button>
        </div>

        {/* Undo / Redo - Lightning-fast history manager surpassing Ableton & FL */}
        <div className="flex items-center gap-1 bg-[#141820] p-1 rounded-lg border border-zinc-800">
          <button
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z / ⌘Z)"
            className="w-8 h-8 rounded flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 disabled:opacity-30 disabled:hover:bg-transparent transition active:scale-95"
          >
            <Undo2 size={14} />
          </button>
          <button
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl+Y / ⌘⇧Z)"
            className="w-8 h-8 rounded flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 disabled:opacity-30 disabled:hover:bg-transparent transition active:scale-95"
          >
            <Redo2 size={14} />
          </button>
        </div>

        {/* Project Templates & New Session Selector */}
        <div className="relative">
          <button
            onClick={() => setIsTemplateMenuOpen(!isTemplateMenuOpen)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#141820] hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-300 hover:text-white transition active:scale-95"
            title="Project Templates & New Empty Session"
          >
            <FilePlus size={13} className="text-cyan-400" />
            <span>Templates</span>
            <ChevronDown size={11} className="text-zinc-500" />
          </button>

          {isTemplateMenuOpen && (
            <div
              className="absolute top-full left-0 mt-1.5 w-56 bg-[#11141c] border border-zinc-700/90 rounded-xl shadow-2xl shadow-black/80 py-1.5 z-50 text-xs flex flex-col divide-y divide-zinc-800/60"
              onMouseLeave={() => setIsTemplateMenuOpen(false)}
            >
              <div className="p-1">
                <button
                  onClick={() => {
                    if (onLoadTemplate) onLoadTemplate('clean');
                    setIsTemplateMenuOpen(false);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-cyan-500/20 hover:text-cyan-300 text-zinc-200 font-semibold flex items-center justify-between transition"
                >
                  <div className="flex flex-col">
                    <span className="font-bold flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-400" />
                      Clean Empty Studio
                    </span>
                    <span className="text-[10px] text-zinc-500 font-normal">Pristine empty session</span>
                  </div>
                  <span className="text-[9px] px-1 bg-emerald-950/60 text-emerald-400 rounded border border-emerald-800">
                    Default
                  </span>
                </button>
              </div>

              <div className="p-1 space-y-0.5">
                <button
                  onClick={() => {
                    if (onLoadTemplate) onLoadTemplate('cyberpunk');
                    setIsTemplateMenuOpen(false);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-indigo-500/20 hover:text-indigo-300 text-zinc-300 transition"
                >
                  <div className="font-semibold text-zinc-200">Cyberpunk 2099 Demo</div>
                  <div className="text-[10px] text-zinc-500">5-track synthwave electronic demo</div>
                </button>

                <button
                  onClick={() => {
                    if (onLoadTemplate) onLoadTemplate('trap');
                    setIsTemplateMenuOpen(false);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-rose-500/20 hover:text-rose-300 text-zinc-300 transition"
                >
                  <div className="font-semibold text-zinc-200">808 Trap Vault</div>
                  <div className="text-[10px] text-zinc-500">Sub 808s, rolls & dark trap bells</div>
                </button>

                <button
                  onClick={() => {
                    if (onLoadTemplate) onLoadTemplate('lofi');
                    setIsTemplateMenuOpen(false);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-amber-500/20 hover:text-amber-300 text-zinc-300 transition"
                >
                  <div className="font-semibold text-zinc-200">Rainy Night Lo-Fi</div>
                  <div className="text-[10px] text-zinc-500">Vintage Rhodes & relaxed dusty groove</div>
                </button>
              </div>

              {onClearSession && (
                <div className="p-1">
                  <button
                    onClick={() => {
                      onClearSession();
                      setIsTemplateMenuOpen(false);
                    }}
                    className="w-full text-left px-2.5 py-1 rounded-lg hover:bg-rose-950/40 text-rose-400 text-[11px] font-medium flex items-center gap-1.5 transition"
                  >
                    <Trash2 size={12} />
                    <span>Clear All Notes & Steps</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Counter Display: Bar : Beat : 16th */}
        <div className="flex items-center gap-2 bg-[#12161f] px-2.5 py-1.5 rounded-lg border border-zinc-800/90 font-mono shadow-inner">
          <Clock size={13} className="text-cyan-400/80" />
          <div className="flex items-baseline gap-1 text-sm font-bold tracking-widest text-cyan-300">
            <span>{String(barNumber).padStart(2, '0')}</span>
            <span className="text-zinc-600">:</span>
            <span>{String(beatNumber).padStart(2, '0')}</span>
            <span className="text-zinc-600">:</span>
            <span className="text-cyan-400/70 text-xs">{String(stepInBeat).padStart(2, '0')}</span>
          </div>
        </div>

        {/* BPM & Tap */}
        <div className="flex items-center gap-1.5 bg-[#141820] px-2.5 py-1 rounded-lg border border-zinc-800">
          <span className="text-[10px] uppercase font-bold text-zinc-400">BPM</span>
          <input
            type="number"
            min={40}
            max={260}
            value={project.bpm}
            onChange={(e) => {
              const val = Math.max(40, Math.min(260, parseInt(e.target.value) || 120));
              onUpdateProject((p) => ({ ...p, bpm: val }));
            }}
            className="w-12 bg-transparent text-sm font-mono font-bold text-white text-center focus:outline-none focus:ring-1 focus:ring-cyan-500 rounded px-1"
          />
          <button
            onClick={handleTapTempo}
            title="Tap Tempo"
            className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-zinc-800 text-zinc-300 hover:bg-zinc-700 active:scale-95 transition"
          >
            Tap
          </button>
        </div>

        {/* Bars Selector */}
        <div className="flex items-center gap-1 bg-[#141820] px-2 py-1 rounded-lg border border-zinc-800 text-xs font-mono">
          <span className="text-[10px] uppercase text-zinc-500 font-bold">Bars</span>
          {[2, 4, 8].map((b) => (
            <button
              key={b}
              onClick={() => onUpdateProject((p) => ({ ...p, totalBars: b }))}
              className={`px-1.5 py-0.5 rounded text-[11px] font-semibold transition ${
                project.totalBars === b
                  ? 'bg-cyan-500 text-black font-bold'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {b}
            </button>
          ))}
        </div>

        {/* Metronome */}
        <button
          onClick={() => onUpdateProject((p) => ({ ...p, metronome: !p.metronome }))}
          title="Metronome Click"
          className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1 transition ${
            project.metronome
              ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 shadow-sm shadow-amber-500/10'
              : 'bg-[#141820] text-zinc-400 border-zinc-800 hover:text-zinc-200'
          }`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
          Metro
        </button>
      </div>

      {/* Center: Live Stereo Spectrum / Oscilloscope Display */}
      <div className="hidden xl:flex items-center justify-center">
        <Visualizer />
      </div>

      {/* Right: Master Volume, AI Godlike Copilot, Export WAV, Project Ops */}
      <div className="flex items-center gap-3">
        {/* Master Volume with Ear Protection Indicator */}
        <div className="flex items-center gap-2 bg-[#141820] px-3 py-1.5 rounded-lg border border-zinc-800">
          <button
            onClick={() => {
              const newVol = project.masterVolume > 0 ? 0 : 0.6;
              onUpdateProject((p) => ({ ...p, masterVolume: newVol }));
              audioEngine.setMasterVolume(newVol);
            }}
            title={project.masterVolume > 0 ? 'Mute Master (Ear Protection)' : 'Unmute Master'}
            className="text-zinc-400 hover:text-cyan-400 transition"
          >
            <Volume2 size={14} className={project.masterVolume === 0 ? 'text-rose-500' : 'text-zinc-400'} />
          </button>
          <input
            type="range"
            min={0}
            max={1.0}
            step={0.01}
            value={project.masterVolume}
            onChange={(e) => {
              const val = parseFloat(e.target.value);
              onUpdateProject((p) => ({ ...p, masterVolume: val }));
              audioEngine.setMasterVolume(val);
            }}
            className="w-16 accent-cyan-400 h-1.5 bg-zinc-700 rounded-lg cursor-pointer"
            title={`Master Vol: ${Math.round(project.masterVolume * 100)}% (Ear-Safe Studio Level)`}
          />
          <span className="text-[10px] font-mono text-zinc-400 w-7">
            {Math.round(project.masterVolume * 100)}%
          </span>
        </div>

        {/* ✨ Gemini AI Godlike Copilot Trigger */}
        <button
          onClick={onOpenGeminiCopilot}
          className="relative group px-3.5 py-1.5 rounded-lg font-semibold text-xs text-white bg-gradient-to-r from-cyan-500 via-indigo-500 to-purple-600 hover:from-cyan-400 hover:via-indigo-400 hover:to-purple-500 shadow-md shadow-indigo-500/20 ring-1 ring-white/20 active:scale-95 transition flex items-center gap-1.5"
        >
          <Sparkles size={14} className="text-cyan-200 animate-pulse" />
          <span className="tracking-wide">Gemini Copilot</span>
          <span className="absolute -top-1 -right-1 px-1 py-0.2 bg-fuchsia-500 text-[8px] font-black rounded-full uppercase tracking-tight text-white border border-fuchsia-300 shadow">
            AI
          </span>
        </button>

        {/* WAV Export Button */}
        <button
          onClick={handleExportWav}
          disabled={isExporting}
          title="Render and Download High-Quality 16-bit WAV"
          className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold border border-zinc-700/80 flex items-center gap-1.5 active:scale-95 transition disabled:opacity-50"
        >
          {isExporting ? (
            <>
              <Loader2 size={13} className="animate-spin text-cyan-400" />
              <span>Rendering {exportProgress}%</span>
            </>
          ) : (
            <>
              <Download size={13} />
              <span>Export WAV</span>
            </>
          )}
        </button>

        {/* Project Actions (Save / Load / Demo) */}
        <div className="flex items-center gap-1">
          <button
            onClick={handleSaveProject}
            title="Save Project (.geminidaw)"
            className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition"
          >
            <Save size={14} />
          </button>

          <label
            title="Open Project"
            className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 cursor-pointer transition"
          >
            <FolderOpen size={14} />
            <input
              type="file"
              accept=".geminidaw,.json"
              onChange={handleLoadProject}
              className="hidden"
            />
          </label>
        </div>
      </div>
    </header>
  );
});
TransportBar.displayName = 'TransportBar';
