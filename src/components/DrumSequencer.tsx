import React, { useState, memo, useCallback } from 'react';
import { Track, DrumVoice, DrumStep, ProjectState } from '../types/daw';
import { DRUM_VOICES, DRUM_PRESET_BEATS, createEmptyDrumPattern } from '../data/presets';
import { audioEngine } from '../audio/audioEngine';
import {
  Shuffle,
  Trash2,
  Volume2,
  Zap,
  Disc,
  Play,
  RotateCcw,
  Loader2,
  MoreHorizontal,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

interface DrumSequencerProps {
  track: Track;
  project: ProjectState;
  currentStep: number;
  onUpdateDrumPattern: (pattern: Record<DrumVoice, DrumStep[]>) => void;
  onOpenGeminiCopilot: () => void;
}

interface DrumVoiceRowProps {
  voice: DrumVoice;
  voiceColor: string;
  voiceSteps: DrumStep[];
  totalSteps: number;
  onAudition: (voice: DrumVoice) => void;
  onStepClick: (voice: DrumVoice, stepIdx: number) => void;
  onFillVoice: (voice: DrumVoice, interval: number) => void;
  onClearVoice: (voice: DrumVoice) => void;
  onShiftVoice: (voice: DrumVoice, dir: number) => void;
}

const DrumVoiceRow = memo<DrumVoiceRowProps>(({
  voice,
  voiceColor,
  voiceSteps,
  totalSteps,
  onAudition,
  onStepClick,
  onFillVoice,
  onClearVoice,
  onShiftVoice,
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  return (
    <div className="h-11 flex hover:bg-[#121622] transition-colors group relative">
      {/* Voice Label & Audition Button */}
      <div className="w-36 px-2.5 border-r border-zinc-800 flex items-center justify-between bg-[#0e1118] group-hover:bg-[#151a24] text-left shrink-0 transition">
        <button
          onClick={() => onAudition(voice)}
          className="flex items-center gap-2 flex-1 hover:text-white"
          title="Click to Audition Sound"
        >
          <span
            className="w-2 h-2 rounded-full shadow-sm"
            style={{ backgroundColor: voiceColor }}
          />
          <span className="text-xs font-bold text-zinc-200 uppercase tracking-wide">
            {voice}
          </span>
          <Volume2 size={11} className="text-zinc-500 opacity-0 group-hover:opacity-100 transition ml-auto" />
        </button>

        {/* FL Studio Quick Tools Button */}
        <div className="relative ml-1">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setIsMenuOpen(!isMenuOpen);
            }}
            title="FL Studio Tools: Fill, Shift, Clear"
            className="p-1 rounded text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800/80"
          >
            <MoreHorizontal size={13} />
          </button>

          {isMenuOpen && (
            <div
              className="absolute left-0 top-full mt-1 w-36 bg-[#161b26] border border-zinc-700 rounded-lg shadow-2xl py-1 z-40 text-xs flex flex-col divide-y divide-zinc-800"
              onMouseLeave={() => setIsMenuOpen(false)}
            >
              <div className="p-1 space-y-0.5">
                <button
                  onClick={() => {
                    onFillVoice(voice, 4);
                    setIsMenuOpen(false);
                  }}
                  className="w-full text-left px-2 py-1 rounded hover:bg-cyan-500/20 hover:text-cyan-300 text-zinc-300 font-medium"
                >
                  Fill each 4 steps (1/4)
                </button>
                <button
                  onClick={() => {
                    onFillVoice(voice, 2);
                    setIsMenuOpen(false);
                  }}
                  className="w-full text-left px-2 py-1 rounded hover:bg-cyan-500/20 hover:text-cyan-300 text-zinc-300 font-medium"
                >
                  Fill each 2 steps (1/8)
                </button>
                <button
                  onClick={() => {
                    onFillVoice(voice, 8);
                    setIsMenuOpen(false);
                  }}
                  className="w-full text-left px-2 py-1 rounded hover:bg-cyan-500/20 hover:text-cyan-300 text-zinc-300 font-medium"
                >
                  Fill each 8 steps (1/2)
                </button>
              </div>
              <div className="p-1 flex items-center justify-between text-[11px] text-zinc-400">
                <span>Shift</span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => onShiftVoice(voice, -1)}
                    title="Shift left"
                    className="p-1 hover:bg-zinc-700 rounded hover:text-white"
                  >
                    <ChevronLeft size={12} />
                  </button>
                  <button
                    onClick={() => onShiftVoice(voice, 1)}
                    title="Shift right"
                    className="p-1 hover:bg-zinc-700 rounded hover:text-white"
                  >
                    <ChevronRight size={12} />
                  </button>
                </div>
              </div>
              <div className="p-1">
                <button
                  onClick={() => {
                    onClearVoice(voice);
                    setIsMenuOpen(false);
                  }}
                  className="w-full text-left px-2 py-1 rounded hover:bg-rose-950/40 text-rose-400 font-medium"
                >
                  Clear row
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Step Buttons */}
      <div className="flex-1 flex p-1 gap-1 relative">
        {Array.from({ length: totalSteps }).map((_, stepIdx) => {
          const stepData = voiceSteps[stepIdx] || { active: false, velocity: 0.85 };
          const isQuarter = Math.floor(stepIdx / 4) % 2 === 0;

          return (
            <button
              key={stepIdx}
              onClick={() => onStepClick(voice, stepIdx)}
              title={`${voice} Step ${stepIdx + 1} (Click to toggle Accent/Ghost)`}
              className={`flex-1 min-w-[22px] h-full rounded transition active:scale-95 relative flex items-center justify-center ${
                stepData.active
                  ? 'shadow-md border border-white/30'
                  : isQuarter
                  ? 'bg-[#151923] hover:bg-zinc-700/50 border border-zinc-800/40'
                  : 'bg-[#0f131a] hover:bg-zinc-700/50 border border-zinc-850'
              }`}
              style={{
                backgroundColor: stepData.active ? voiceColor : undefined,
                opacity: stepData.active
                  ? stepData.velocity === 1.0
                    ? 1.0
                    : stepData.velocity >= 0.8
                    ? 0.85
                    : 0.5
                  : undefined,
              }}
            >
              {stepData.active && (
                <span className="text-[8px] font-black text-white select-none">
                  {stepData.velocity === 1.0
                    ? '!'
                    : stepData.velocity <= 0.5
                    ? '·'
                    : ''}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
});
DrumVoiceRow.displayName = 'DrumVoiceRow';

export const DrumSequencer: React.FC<DrumSequencerProps> = memo(({
  track,
  project,
  currentStep,
  onUpdateDrumPattern,
  onOpenGeminiCopilot,
}) => {
  const totalSteps = project.totalBars * 16;
  const pattern = track.drumPattern || createEmptyDrumPattern(totalSteps);

  const [aiPrompt, setAiPrompt] = useState('');
  const [isAiGenerating, setIsAiGenerating] = useState(false);

  // Audition voice on click
  const handleAudition = useCallback((voice: DrumVoice) => {
    audioEngine.previewDrumVoice(voice, 0.95);
  }, []);

  // Toggle step (off -> active 0.85 -> accented 1.0 -> ghost 0.45 -> off)
  const handleStepClick = useCallback((voice: DrumVoice, stepIdx: number) => {
    const currentSteps = pattern[voice] || [];
    const current = currentSteps[stepIdx] || { active: false, velocity: 0.85 };

    let nextActive = true;
    let nextVelocity = 0.85;

    if (!current.active) {
      nextActive = true;
      nextVelocity = 0.85;
      handleAudition(voice);
    } else if (current.velocity === 0.85) {
      nextActive = true;
      nextVelocity = 1.0; // Accented
    } else if (current.velocity === 1.0) {
      nextActive = true;
      nextVelocity = 0.45; // Ghost note
    } else {
      nextActive = false;
      nextVelocity = 0.85;
    }

    const updatedSteps = [...currentSteps];
    while (updatedSteps.length <= stepIdx) {
      updatedSteps.push({ active: false, velocity: 0.85 });
    }
    updatedSteps[stepIdx] = { active: nextActive, velocity: nextVelocity };

    onUpdateDrumPattern({
      ...pattern,
      [voice]: updatedSteps,
    });
  }, [pattern, handleAudition, onUpdateDrumPattern]);

  // FL Studio Fill Each N Steps
  const handleFillVoice = useCallback((voice: DrumVoice, interval: number) => {
    const updatedSteps: DrumStep[] = Array.from({ length: totalSteps }, (_, i) => ({
      active: i % interval === 0,
      velocity: voice === 'hihat' ? 0.75 : 0.95,
    }));
    onUpdateDrumPattern({
      ...pattern,
      [voice]: updatedSteps,
    });
  }, [pattern, totalSteps, onUpdateDrumPattern]);

  // Clear Voice Row
  const handleClearVoice = useCallback((voice: DrumVoice) => {
    const updatedSteps: DrumStep[] = Array.from({ length: totalSteps }, () => ({
      active: false,
      velocity: 0.85,
    }));
    onUpdateDrumPattern({
      ...pattern,
      [voice]: updatedSteps,
    });
  }, [pattern, totalSteps, onUpdateDrumPattern]);

  // Shift Voice Row
  const handleShiftVoice = useCallback((voice: DrumVoice, dir: number) => {
    const currentSteps = pattern[voice] || [];
    const updatedSteps: DrumStep[] = Array.from({ length: totalSteps }, (_, i) => {
      const srcIdx = (i - dir + totalSteps) % totalSteps;
      return currentSteps[srcIdx] || { active: false, velocity: 0.85 };
    });
    onUpdateDrumPattern({
      ...pattern,
      [voice]: updatedSteps,
    });
  }, [pattern, totalSteps, onUpdateDrumPattern]);

  // Apply genre beat preset
  const handleApplyPreset = (presetKey: string) => {
    const preset = DRUM_PRESET_BEATS[presetKey];
    if (!preset) return;

    const newPattern = createEmptyDrumPattern(totalSteps);
    for (const [voice, stepArray] of Object.entries(preset.grid)) {
      if (Array.isArray(stepArray)) {
        stepArray.forEach((stepIdx: number) => {
          if (stepIdx < totalSteps) {
            newPattern[voice as DrumVoice][stepIdx] = {
              active: true,
              velocity: voice === 'hihat' ? 0.75 : 0.95,
            };
          }
        });
      }
    }
    onUpdateDrumPattern(newPattern);
  };

  // Humanize velocity
  const handleHumanize = () => {
    const updated = { ...pattern };
    (Object.entries(pattern) as [DrumVoice, DrumStep[]][]).forEach(([voice, steps]) => {
      if (Array.isArray(steps)) {
        updated[voice] = steps.map((s) => {
          if (!s.active) return s;
          const delta = (Math.random() - 0.5) * 0.2;
          return { ...s, velocity: Math.max(0.3, Math.min(1.0, s.velocity + delta)) };
        });
      }
    });
    onUpdateDrumPattern(updated);
  };

  // Randomize percussion accents
  const handleRandomizeAccents = () => {
    const updated = { ...pattern };
    (Object.entries(pattern) as [DrumVoice, DrumStep[]][]).forEach(([voice, steps]) => {
      if (Array.isArray(steps)) {
        updated[voice] = steps.map((s) => {
          if (!s.active) return s;
          const rand = Math.random();
          const vel = rand > 0.7 ? 1.0 : rand < 0.25 ? 0.5 : 0.85;
          return { ...s, velocity: vel };
        });
      }
    });
    onUpdateDrumPattern(updated);
  };

  // Clear all drum steps
  const handleClear = () => {
    if (confirm('Clear all drum patterns?')) {
      onUpdateDrumPattern(createEmptyDrumPattern(totalSteps));
    }
  };

  // AI Generate Drum Groove
  const handleAiGenerateDrums = async () => {
    if (!aiPrompt.trim()) return;
    setIsAiGenerating(true);
    try {
      const res = await fetch('/api/gemini/generate-drums', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: aiPrompt,
          genre: 'Electronic',
          steps: totalSteps,
        }),
      });
      const json = await res.json();
      if (json.success && json.data && json.data.grid) {
        const newPattern = createEmptyDrumPattern(totalSteps);
        for (const [voice, stepArray] of Object.entries(json.data.grid)) {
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
        onUpdateDrumPattern(newPattern);
        setAiPrompt('');
      } else {
        alert(json.error || 'Failed to generate drum pattern.');
      }
    } catch (err: any) {
      alert('AI Generation error: ' + err.message);
    } finally {
      setIsAiGenerating(false);
    }
  };

  const getVoiceColor = (v: DrumVoice) => {
    switch (v) {
      case 'kick':
        return '#f43f5e';
      case 'snare':
        return '#fb923c';
      case 'hihat':
        return '#38bdf8';
      case 'openhat':
        return '#818cf8';
      case 'clap':
        return '#ec4899';
      case 'tom':
        return '#34d399';
      case 'perc':
        return '#facc15';
      case 'sub808':
        return '#c084fc';
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-[#0b0e14] overflow-hidden select-none">
      {/* Sequencer Toolbar */}
      <div className="h-11 bg-[#10141d] border-b border-zinc-800 px-4 flex items-center justify-between gap-3 text-xs shrink-0">
        {/* Left: Track title and beat presets */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Disc size={15} className="text-rose-400" />
            <span className="font-bold text-zinc-100">808 Drum Sequencer</span>
            <span className="text-[10px] text-zinc-500 uppercase font-mono">
              ({totalSteps} Steps)
            </span>
          </div>

          <div className="h-4 w-px bg-zinc-800" />

          {/* Quick Beat Presets */}
          <div className="flex items-center gap-1">
            <span className="text-[10px] uppercase font-bold text-zinc-500 mr-1">Presets:</span>
            <button
              onClick={() => handleApplyPreset('trapBanger')}
              className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] font-medium"
            >
              808 Trap
            </button>
            <button
              onClick={() => handleApplyPreset('synthwaveDrive')}
              className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] font-medium"
            >
              Synthwave
            </button>
            <button
              onClick={() => handleApplyPreset('technoFour')}
              className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] font-medium"
            >
              Techno 4x4
            </button>
            <button
              onClick={() => handleApplyPreset('lofiChill')}
              className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] font-medium"
            >
              Lo-Fi Chill
            </button>
          </div>
        </div>

        {/* Center: In-line AI Beatmaker */}
        <div className="flex-1 max-w-sm flex items-center gap-1.5 bg-[#0a0c10] px-2 py-1 rounded-lg border border-zinc-800 focus-within:border-rose-500/50 transition">
          <Zap size={13} className="text-rose-400 shrink-0" />
          <input
            type="text"
            placeholder="AI Beat: (e.g. 'Phonk drift drums with syncopated cowbell')..."
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAiGenerateDrums()}
            className="w-full bg-transparent text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none"
          />
          <button
            onClick={handleAiGenerateDrums}
            disabled={isAiGenerating || !aiPrompt.trim()}
            className="px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-500 text-[10px] font-bold text-white shrink-0 active:scale-95 disabled:opacity-40 transition"
          >
            {isAiGenerating ? <Loader2 size={10} className="animate-spin" /> : 'Gen'}
          </button>
        </div>

        {/* Right: Humanize, Randomize, Clear */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={handleHumanize}
            title="Humanize velocities for natural feel"
            className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] font-medium flex items-center gap-1"
          >
            <RotateCcw size={11} /> Humanize
          </button>

          <button
            onClick={handleRandomizeAccents}
            title="Randomize accent hits"
            className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] font-medium flex items-center gap-1"
          >
            <Shuffle size={11} /> Randomize
          </button>

          <button
            onClick={handleClear}
            title="Clear all drum steps"
            className="p-1 rounded text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 transition"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {/* Drum Grid */}
      <div className="flex-1 flex flex-col overflow-auto bg-[#0a0c10]">
        {/* Step Numbers Top Header */}
        <div className="h-7 bg-[#0e121a] border-b border-zinc-800 flex shrink-0 sticky top-0 z-10">
          <div className="w-36 px-3 border-r border-zinc-800 flex items-center text-[10px] uppercase font-bold text-zinc-500 shrink-0">
            Voice
          </div>
          <div className="flex-1 flex relative">
            {Array.from({ length: totalSteps }).map((_, stepIdx) => (
              <div
                key={stepIdx}
                className={`flex-1 min-w-[26px] border-r border-zinc-800/50 flex items-center justify-center text-[9px] font-mono ${
                  stepIdx % 4 === 0 ? 'text-rose-400 font-bold bg-rose-950/10' : 'text-zinc-600'
                }`}
              >
                {stepIdx + 1}
              </div>
            ))}
          </div>
        </div>

        {/* Voice Rows & Playhead */}
        <div className="flex-1 flex flex-col relative divide-y divide-zinc-800/50">
          {DRUM_VOICES.map((voice) => {
            const voiceColor = getVoiceColor(voice);
            const voiceSteps = pattern[voice] || [];

            return (
              <DrumVoiceRow
                key={voice}
                voice={voice}
                voiceColor={voiceColor}
                voiceSteps={voiceSteps}
                totalSteps={totalSteps}
                onAudition={handleAudition}
                onStepClick={handleStepClick}
                onFillVoice={handleFillVoice}
                onClearVoice={handleClearVoice}
                onShiftVoice={handleShiftVoice}
              />
            );
          })}

          {/* Real-time Playhead Needle aligned exactly to the step container */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-rose-400 shadow-[0_0_8px_#f43f5e] pointer-events-none z-20 will-change-transform"
            style={{
              left: `calc(144px + ${(currentStep / totalSteps)} * (100% - 144px))`,
            }}
          />
        </div>
      </div>
    </div>
  );
});
DrumSequencer.displayName = 'DrumSequencer';
