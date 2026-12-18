import React, { memo } from 'react';
import { ProjectState, Track, Note, DrumStep } from '../types/daw';
import {
  Sliders,
  Volume2,
  VolumeX,
  Plus,
  Trash2,
  Piano,
  Disc,
  Mic,
  Maximize2,
  Sparkles,
} from 'lucide-react';
import { SYNTH_PRESETS } from '../data/presets';

interface ArrangerTimelineProps {
  project: ProjectState;
  currentStep: number;
  onUpdateProject: (updater: (prev: ProjectState) => ProjectState) => void;
  onSelectTrack: (trackId: string) => void;
  onOpenEditorForTrack: (track: Track) => void;
  onSeek: (step: number) => void;
}

export const ArrangerTimeline: React.FC<ArrangerTimelineProps> = memo(({
  project,
  currentStep,
  onUpdateProject,
  onSelectTrack,
  onOpenEditorForTrack,
  onSeek,
}) => {
  const totalSteps = project.totalBars * 16;

  // Toggle Mute
  const handleToggleMute = (trackId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onUpdateProject((p) => ({
      ...p,
      tracks: p.tracks.map((t) => (t.id === trackId ? { ...t, muted: !t.muted } : t)),
    }));
  };

  // Toggle Solo
  const handleToggleSolo = (trackId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onUpdateProject((p) => ({
      ...p,
      tracks: p.tracks.map((t) => (t.id === trackId ? { ...t, solo: !t.solo } : t)),
    }));
  };

  // Update Track Volume
  const handleVolumeChange = (trackId: string, val: number) => {
    onUpdateProject((p) => ({
      ...p,
      tracks: p.tracks.map((t) => (t.id === trackId ? { ...t, volume: val } : t)),
    }));
  };

  // Update Track Pan
  const handlePanChange = (trackId: string, val: number) => {
    onUpdateProject((p) => ({
      ...p,
      tracks: p.tracks.map((t) => (t.id === trackId ? { ...t, pan: val } : t)),
    }));
  };

  // Delete Track
  const handleDeleteTrack = (trackId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (project.tracks.length <= 1) return;
    onUpdateProject((p) => ({
      ...p,
      tracks: p.tracks.filter((t) => t.id !== trackId),
      activeTrackId: p.activeTrackId === trackId ? p.tracks[0].id : p.activeTrackId,
    }));
  };

  // Add new synth track
  const handleAddSynthTrack = () => {
    const newId = 'track-' + Date.now();
    const colors = ['#06b6d4', '#8b5cf6', '#ec4899', '#10b981', '#f59e0b', '#3b82f6'];
    const color = colors[project.tracks.length % colors.length];

    const newTrack: Track = {
      id: newId,
      name: `Synth Lead ${project.tracks.length + 1}`,
      type: 'synth',
      role: 'lead',
      volume: 0.8,
      pan: 0,
      muted: false,
      solo: false,
      color,
      synthPatch: { ...SYNTH_PRESETS.neonLead, patchName: `Custom Lead ${project.tracks.length}` },
      notes: [],
    };

    onUpdateProject((p) => ({
      ...p,
      tracks: [...p.tracks, newTrack],
      activeTrackId: newId,
    }));
  };

  const getTrackIcon = (track: Track) => {
    if (track.type === 'drums') return <Disc size={13} className="text-rose-400" />;
    if (track.type === 'audio') return <Mic size={13} className="text-amber-400" />;
    return <Piano size={13} style={{ color: track.color }} />;
  };

  return (
    <div className="flex-1 flex flex-col bg-[#0b0e14] overflow-hidden select-none">
      {/* Arranger Header: Tracks label & Step Timeline Ruler */}
      <div className="h-9 bg-[#11151c] border-b border-zinc-800/90 flex items-center shrink-0">
        {/* Track Headers Title */}
        <div className="w-72 px-4 flex items-center justify-between border-r border-zinc-800 shrink-0 text-xs font-semibold text-zinc-400">
          <span className="uppercase tracking-wider text-[10px] font-bold">Tracks ({project.tracks.length})</span>
          <button
            onClick={handleAddSynthTrack}
            className="flex items-center gap-1 text-[11px] font-medium text-cyan-400 hover:text-cyan-300 hover:bg-cyan-950/40 px-2 py-0.5 rounded transition"
          >
            <Plus size={12} />
            <span>Add Track</span>
          </button>
        </div>

        {/* Timeline Ruler */}
        <div
          className="flex-1 flex items-center relative overflow-hidden cursor-pointer h-full"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const clickX = e.clientX - rect.left;
            const step = Math.floor((clickX / rect.width) * totalSteps);
            onSeek(Math.max(0, Math.min(totalSteps - 1, step)));
          }}
        >
          {Array.from({ length: project.totalBars }).map((_, barIdx) => (
            <div
              key={barIdx}
              className="flex-1 h-full border-r border-zinc-700/60 flex items-center relative px-2"
            >
              <span className="text-[11px] font-mono font-bold text-zinc-300">
                {barIdx + 1}
              </span>
              <div className="absolute inset-0 flex pointer-events-none">
                <div className="flex-1 border-r border-zinc-800/40" />
                <div className="flex-1 border-r border-zinc-800/40" />
                <div className="flex-1 border-r border-zinc-800/40" />
                <div className="flex-1" />
              </div>
            </div>
          ))}

          {/* Timeline Playhead Top Needle */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-cyan-400 shadow-[0_0_8px_#22d3ee] pointer-events-none z-20 transition-transform duration-75 ease-linear"
            style={{ left: `${(currentStep / totalSteps) * 100}%` }}
          >
            <div className="w-2.5 h-2.5 bg-cyan-400 rotate-45 -ml-1 -mt-1 shadow" />
          </div>
        </div>
      </div>

      {/* Track Lanes with Unified Single Playhead */}
      <div className="flex-1 overflow-y-auto relative divide-y divide-zinc-800/60">
        {project.tracks.map((track) => {
          const isActive = track.id === project.activeTrackId;

          return (
            <div
              key={track.id}
              onClick={() => onSelectTrack(track.id)}
              className={`flex h-20 group transition-colors ${
                isActive ? 'bg-[#151a24]/90' : 'bg-[#0d1017]/80 hover:bg-[#121620]'
              }`}
            >
              {/* Left Track Control Panel */}
              <div className="w-72 px-3 py-2 border-r border-zinc-800 flex flex-col justify-between shrink-0 bg-[#0f131a]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 overflow-hidden">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 shadow-sm"
                      style={{ backgroundColor: track.color }}
                    />
                    <div className="flex items-center gap-1.5 truncate">
                      {getTrackIcon(track)}
                      <span className="font-semibold text-xs text-zinc-100 truncate">
                        {track.name}
                      </span>
                    </div>
                  </div>

                  {/* Open Editor Button */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectTrack(track.id);
                      onOpenEditorForTrack(track);
                    }}
                    title="Open Detailed Editor (Piano Roll / Sequencer / Synth)"
                    className="p-1 rounded text-zinc-400 hover:text-cyan-300 hover:bg-zinc-800/80 transition"
                  >
                    <Maximize2 size={13} />
                  </button>
                </div>

                {/* Track Controls: Mute, Solo, Vol, Pan, Delete */}
                <div className="flex items-center justify-between gap-2 mt-1">
                  <div className="flex items-center gap-1">
                    <button
                      onClick={(e) => handleToggleMute(track.id, e)}
                      title="Mute"
                      className={`w-6 h-6 rounded text-[10px] font-bold transition ${
                        track.muted
                          ? 'bg-amber-500 text-black'
                          : 'bg-zinc-800/80 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      M
                    </button>

                    <button
                      onClick={(e) => handleToggleSolo(track.id, e)}
                      title="Solo"
                      className={`w-6 h-6 rounded text-[10px] font-bold transition ${
                        track.solo
                          ? 'bg-cyan-400 text-black font-extrabold'
                          : 'bg-zinc-800/80 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      S
                    </button>
                  </div>

                  {/* Volume Slider */}
                  <div className="flex items-center gap-1.5 flex-1 max-w-[100px]">
                    <Volume2 size={11} className="text-zinc-500 shrink-0" />
                    <input
                      type="range"
                      min={0}
                      max={1.2}
                      step={0.02}
                      value={track.volume}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => handleVolumeChange(track.id, parseFloat(e.target.value))}
                      className="w-full accent-cyan-400 h-1 bg-zinc-700 rounded cursor-pointer"
                      title={`Volume: ${Math.round(track.volume * 100)}%`}
                    />
                  </div>

                  {/* Pan Slider */}
                  <div className="flex items-center gap-1 text-[9px] font-mono text-zinc-500">
                    <span>{track.pan < 0 ? `L${Math.abs(Math.round(track.pan * 50))}` : track.pan > 0 ? `R${Math.round(track.pan * 50)}` : 'C'}</span>
                  </div>

                  {/* Delete Track */}
                  {project.tracks.length > 1 && (
                    <button
                      onClick={(e) => handleDeleteTrack(track.id, e)}
                      title="Delete Track"
                      className="text-zinc-600 hover:text-rose-400 p-0.5 rounded transition opacity-0 group-hover:opacity-100"
                    >
                      <Trash2 size={11} />
                    </button>
                  )}
                </div>
              </div>

              {/* Right Track Lane (Clips & Notes Display) */}
              <div
                className="flex-1 relative overflow-hidden cursor-pointer bg-[#0a0c10]"
                style={{
                  backgroundImage: `repeating-linear-gradient(to right, transparent, transparent calc(${100 / project.totalBars}% - 1px), rgba(39, 39, 42, 0.35) calc(${100 / project.totalBars}% - 1px), rgba(39, 39, 42, 0.35) ${100 / project.totalBars}%)`,
                }}
                onDoubleClick={() => {
                  onSelectTrack(track.id);
                  onOpenEditorForTrack(track);
                }}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const clickX = e.clientX - rect.left;
                  const step = Math.floor((clickX / rect.width) * totalSteps);
                  onSeek(Math.max(0, Math.min(totalSteps - 1, step)));
                }}
              >
                {/* Synth Track Note Blocks */}
                {track.type === 'synth' && (
                  <div className="absolute inset-0 p-1.5 pointer-events-none">
                    {track.notes.map((note) => {
                      const leftPercent = (note.step / totalSteps) * 100;
                      const widthPercent = Math.max(1, (note.duration / totalSteps) * 100);

                      return (
                        <div
                          key={note.id}
                          className="absolute h-4 rounded px-1 flex items-center overflow-hidden text-[9px] font-mono font-bold text-white shadow-sm border border-white/20"
                          style={{
                            left: `${leftPercent}%`,
                            width: `${widthPercent}%`,
                            top: `${12 + (note.id.charCodeAt(0) % 3) * 14}px`,
                            backgroundColor: track.color,
                            opacity: 0.85,
                          }}
                        >
                          <span className="truncate">{note.note}</span>
                        </div>
                      );
                    })}

                    {track.notes.length === 0 && (
                      <div className="h-full flex items-center justify-center text-xs text-zinc-600 italic">
                        Empty clip — click to open Piano Roll or use Gemini AI
                      </div>
                    )}
                  </div>
                )}

                {/* Drum Track Miniature Pattern */}
                {track.type === 'drums' && track.drumPattern && (
                  <div className="absolute inset-0 p-2 pointer-events-none flex flex-col justify-around">
                    {(Object.entries(track.drumPattern) as [string, DrumStep[]][]).map(([voice, steps]) => {
                      const hasTriggers = steps.some((s) => s.active);
                      if (!hasTriggers) return null;

                      return (
                        <div key={voice} className="relative h-1.5 w-full flex">
                          {steps.map((s, stepIdx) => {
                            if (!s.active) return null;
                            const leftPercent = (stepIdx / totalSteps) * 100;
                            return (
                              <div
                                key={stepIdx}
                                className="absolute w-2 h-2 rounded-full -top-0.5 bg-rose-400 shadow-[0_0_4px_#fb7185]"
                                style={{ left: `${leftPercent}%` }}
                              />
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Audio Track Waveform */}
                {track.type === 'audio' && (
                  <div className="absolute inset-0 flex items-center px-4 pointer-events-none text-zinc-500 text-xs font-mono">
                    {track.audioName ? `Audio File: ${track.audioName}` : 'Recorded Microphone Audio'}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Global Arranger Playhead Needle spanning all lanes */}
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-cyan-400 shadow-[0_0_8px_#22d3ee] pointer-events-none z-20"
          style={{
            left: `calc(288px + (${(currentStep / totalSteps) * 100}% * (1 - 288 / 100%)))`,
            // Accurate positioning starting from right lane offset (w-72 = 288px)
            transform: 'translateX(0)',
          }}
        />
      </div>
    </div>
  );
});
ArrangerTimeline.displayName = 'ArrangerTimeline';
