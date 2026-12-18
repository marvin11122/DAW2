import React, { useState, memo } from 'react';
import { Track, SynthPatch, OscillatorWaveform } from '../types/daw';
import { Knob } from './Knob';
import { SYNTH_PRESETS } from '../data/presets';
import { audioEngine } from '../audio/audioEngine';
import {
  Sparkles,
  Sliders,
  Volume2,
  Wand2,
  Play,
  RotateCcw,
  Loader2,
  Layers,
  Activity,
} from 'lucide-react';

interface SynthRackProps {
  track: Track;
  onUpdatePatch: (patch: SynthPatch) => void;
}

export const SynthRack: React.FC<SynthRackProps> = memo(({ track, onUpdatePatch }) => {
  const patch = track.synthPatch || SYNTH_PRESETS.neonLead;
  const [aiPrompt, setAiPrompt] = useState('');
  const [isAiDesigning, setIsAiDesigning] = useState(false);

  const update = (partial: Partial<SynthPatch>) => {
    onUpdatePatch({ ...patch, ...partial });
  };

  const handleAudition = () => {
    const testNote = track.role === 'bass' ? 'D2' : 'D4';
    audioEngine.previewSynthNote(track.id, testNote, 0.6, 0.9);
  };

  // AI Sound Design
  const handleAiSoundDesign = async () => {
    if (!aiPrompt.trim()) return;
    try {
      setIsAiDesigning(true);
      const res = await fetch('/api/gemini/sound-design', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: aiPrompt,
          trackType: track.role,
        }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        update(json.data);
        handleAudition();
        setAiPrompt('');
      } else {
        alert(json.error || 'Failed to design sound with AI.');
      }
    } catch (e: any) {
      alert('AI Sound Design Error: ' + e.message);
    } finally {
      setIsAiDesigning(false);
    }
  };

  const waveforms: OscillatorWaveform[] = ['sawtooth', 'square', 'sine', 'triangle'];

  return (
    <div className="flex-1 flex flex-col bg-[#0a0c11] overflow-y-auto p-4 select-none">
      {/* Top Header: Track info, Preset Selector, Audition, AI Sound Design */}
      <div className="bg-[#121620] border border-zinc-800 rounded-xl p-3.5 mb-4 flex flex-wrap items-center justify-between gap-3 shadow-lg">
        {/* Track Title & Preset dropdown */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full" style={{ backgroundColor: track.color }} />
            <span className="font-extrabold text-sm text-zinc-100">{track.name}</span>
            <span className="text-[10px] text-zinc-400 uppercase font-mono px-2 py-0.5 rounded bg-zinc-800">
              {patch.patchName}
            </span>
          </div>

          <div className="h-4 w-px bg-zinc-800" />

          {/* Preset Selector */}
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] uppercase font-bold text-zinc-500">Preset:</span>
            <select
              value=""
              onChange={(e) => {
                const selected = SYNTH_PRESETS[e.target.value];
                if (selected) {
                  update(selected);
                  handleAudition();
                }
              }}
              className="bg-[#181d28] border border-zinc-700/80 rounded px-2 py-1 text-xs text-cyan-300 font-medium focus:outline-none cursor-pointer"
            >
              <option value="" disabled>
                Load Preset...
              </option>
              {Object.entries(SYNTH_PRESETS).map(([key, p]) => (
                <option key={key} value={key} className="bg-zinc-900 text-white">
                  {p.patchName}
                </option>
              ))}
            </select>
          </div>

          {/* Test Sound Button */}
          <button
            onClick={handleAudition}
            className="px-3 py-1 rounded bg-cyan-600 hover:bg-cyan-500 text-black text-xs font-bold flex items-center gap-1 active:scale-95 shadow transition"
          >
            <Play size={12} className="fill-current" />
            Test Note
          </button>
        </div>

        {/* Gemini AI Sound Designer Input */}
        <div className="flex items-center gap-1.5 bg-[#171c26] px-3 py-1.5 rounded-lg border border-purple-500/30 shadow-inner flex-1 max-w-md">
          <Sparkles size={14} className="text-purple-400 shrink-0 animate-pulse" />
          <input
            type="text"
            placeholder="AI Sound Designer (e.g. '80s analog brass pad with lush reverb')..."
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAiSoundDesign()}
            className="w-full bg-transparent text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none"
          />
          <button
            onClick={handleAiSoundDesign}
            disabled={isAiDesigning || !aiPrompt.trim()}
            className="px-2.5 py-1 rounded bg-purple-600 hover:bg-purple-500 text-[10px] font-bold text-white shrink-0 active:scale-95 disabled:opacity-40 transition"
          >
            {isAiDesigning ? <Loader2 size={11} className="animate-spin" /> : 'Morph'}
          </button>
        </div>
      </div>

      {/* Modular Synth Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Module 1: Oscillators & Generators */}
        <div className="bg-[#121620] border border-zinc-800 rounded-xl p-4 shadow-md flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-3 pb-2 border-b border-zinc-800/80">
              <Layers size={14} className="text-cyan-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                Oscillators
              </h3>
            </div>

            {/* OSC 1 Waveform */}
            <div className="mb-3">
              <label className="text-[10px] uppercase font-bold text-zinc-400 block mb-1">
                OSC 1 Shape
              </label>
              <div className="grid grid-cols-4 gap-1">
                {waveforms.map((w) => (
                  <button
                    key={w}
                    onClick={() => update({ osc1Type: w })}
                    className={`py-1 text-[10px] font-mono uppercase rounded transition ${
                      patch.osc1Type === w
                        ? 'bg-cyan-500 text-black font-bold'
                        : 'bg-zinc-800/80 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {w.slice(0, 4)}
                  </button>
                ))}
              </div>
            </div>

            {/* OSC 2 Waveform */}
            <div className="mb-3">
              <label className="text-[10px] uppercase font-bold text-zinc-400 block mb-1">
                OSC 2 Shape
              </label>
              <div className="grid grid-cols-4 gap-1">
                {waveforms.map((w) => (
                  <button
                    key={w}
                    onClick={() => update({ osc2Type: w })}
                    className={`py-1 text-[10px] font-mono uppercase rounded transition ${
                      patch.osc2Type === w
                        ? 'bg-indigo-500 text-white font-bold'
                        : 'bg-zinc-800/80 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {w.slice(0, 4)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Knobs: Detune, OSC2 Mix, Sub, Noise */}
          <div className="grid grid-cols-4 gap-2 pt-2 border-t border-zinc-800/80">
            <Knob
              label="Detune"
              value={patch.osc2Detune}
              min={-50}
              max={50}
              step={1}
              unit="c"
              color="#818cf8"
              onChange={(v) => update({ osc2Detune: v })}
            />
            <Knob
              label="Osc 2"
              value={patch.osc2Mix}
              min={0}
              max={1}
              step={0.01}
              unit="%"
              color="#818cf8"
              onChange={(v) => update({ osc2Mix: v })}
            />
            <Knob
              label="Sub Osc"
              value={patch.subOscMix}
              min={0}
              max={1}
              step={0.01}
              unit="%"
              color="#38bdf8"
              onChange={(v) => update({ subOscMix: v })}
            />
            <Knob
              label="Noise"
              value={patch.noiseMix}
              min={0}
              max={1}
              step={0.01}
              unit="%"
              color="#94a3b8"
              onChange={(v) => update({ noiseMix: v })}
            />
          </div>
        </div>

        {/* Module 2: Filter Section */}
        <div className="bg-[#121620] border border-zinc-800 rounded-xl p-4 shadow-md flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-3 pb-2 border-b border-zinc-800/80">
              <Activity size={14} className="text-emerald-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                Filter & Timbre
              </h3>
            </div>

            {/* Filter Type */}
            <div className="mb-4">
              <label className="text-[10px] uppercase font-bold text-zinc-400 block mb-1">
                Filter Mode
              </label>
              <div className="grid grid-cols-3 gap-1">
                {(['lowpass', 'highpass', 'bandpass'] as const).map((ft) => (
                  <button
                    key={ft}
                    onClick={() => update({ filterType: ft })}
                    className={`py-1 text-[10px] font-mono uppercase rounded transition ${
                      patch.filterType === ft
                        ? 'bg-emerald-500 text-black font-bold'
                        : 'bg-zinc-800/80 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {ft === 'lowpass' ? 'Low Pass' : ft === 'highpass' ? 'High Pass' : 'Band Pass'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Knobs: Cutoff, Res Q, Env Mod, Overdrive */}
          <div className="grid grid-cols-4 gap-2 pt-2 border-t border-zinc-800/80">
            <Knob
              label="Cutoff"
              value={patch.filterCutoff}
              min={60}
              max={18000}
              step={10}
              unit="Hz"
              color="#34d399"
              onChange={(v) => update({ filterCutoff: v })}
            />
            <Knob
              label="Res Q"
              value={patch.filterResonance}
              min={0.5}
              max={18}
              step={0.1}
              color="#34d399"
              onChange={(v) => update({ filterResonance: v })}
            />
            <Knob
              label="Env Mod"
              value={patch.filterEnvAmount}
              min={-5000}
              max={5000}
              step={50}
              color="#34d399"
              onChange={(v) => update({ filterEnvAmount: v })}
            />
            <Knob
              label="Drive"
              value={patch.drive}
              min={0}
              max={1}
              step={0.01}
              color="#f59e0b"
              onChange={(v) => update({ drive: v })}
            />
          </div>
        </div>

        {/* Module 3: ADSR Amp Envelope & LFO */}
        <div className="bg-[#121620] border border-zinc-800 rounded-xl p-4 shadow-md flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-3 pb-2 border-b border-zinc-800/80">
              <Sliders size={14} className="text-amber-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                ADSR Envelope & LFO
              </h3>
            </div>

            {/* LFO Target Selection */}
            <div className="mb-3">
              <label className="text-[10px] uppercase font-bold text-zinc-400 block mb-1">
                LFO Modulation Target
              </label>
              <div className="grid grid-cols-4 gap-1">
                {(['cutoff', 'pitch', 'amp', 'none'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => update({ lfoTarget: t })}
                    className={`py-1 text-[10px] font-mono uppercase rounded transition ${
                      patch.lfoTarget === t
                        ? 'bg-amber-500 text-black font-bold'
                        : 'bg-zinc-800/80 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* LFO Knobs */}
            <div className="grid grid-cols-2 gap-2 mb-2">
              <Knob
                label="LFO Rate"
                value={patch.lfoRate}
                min={0.1}
                max={20}
                step={0.1}
                unit="Hz"
                color="#fbbf24"
                onChange={(v) => update({ lfoRate: v })}
              />
              <Knob
                label="LFO Depth"
                value={patch.lfoDepth}
                min={0}
                max={1}
                step={0.01}
                color="#fbbf24"
                onChange={(v) => update({ lfoDepth: v })}
              />
            </div>
          </div>

          {/* ADSR Knobs */}
          <div className="grid grid-cols-4 gap-2 pt-2 border-t border-zinc-800/80">
            <Knob
              label="Attack"
              value={patch.attack}
              min={0.002}
              max={2.5}
              step={0.01}
              unit="s"
              color="#f59e0b"
              onChange={(v) => update({ attack: v })}
            />
            <Knob
              label="Decay"
              value={patch.decay}
              min={0.02}
              max={3.5}
              step={0.01}
              unit="s"
              color="#f59e0b"
              onChange={(v) => update({ decay: v })}
            />
            <Knob
              label="Sustain"
              value={patch.sustain}
              min={0}
              max={1}
              step={0.01}
              color="#f59e0b"
              onChange={(v) => update({ sustain: v })}
            />
            <Knob
              label="Release"
              value={patch.release}
              min={0.01}
              max={4.0}
              step={0.01}
              unit="s"
              color="#f59e0b"
              onChange={(v) => update({ release: v })}
            />
          </div>
        </div>

        {/* Module 4: Delay & Reverb Space */}
        <div className="bg-[#121620] border border-zinc-800 rounded-xl p-4 shadow-md flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-3 pb-2 border-b border-zinc-800/80">
              <Sparkles size={14} className="text-purple-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                Spatial Delay & Reverb
              </h3>
            </div>

            <p className="text-[11px] text-zinc-400 mb-4 leading-relaxed">
              Stereo ping-pong delay and algorithmic convolution space for cinematic width.
            </p>
          </div>

          <div className="grid grid-cols-4 gap-2 pt-2 border-t border-zinc-800/80">
            <Knob
              label="Delay Time"
              value={patch.delayTime}
              min={0.05}
              max={0.85}
              step={0.01}
              unit="s"
              color="#c084fc"
              onChange={(v) => update({ delayTime: v })}
            />
            <Knob
              label="Dly Feed"
              value={patch.delayFeedback}
              min={0}
              max={0.85}
              step={0.01}
              color="#c084fc"
              onChange={(v) => update({ delayFeedback: v })}
            />
            <Knob
              label="Reverb Ring"
              value={patch.reverbDecay}
              min={0.3}
              max={7.0}
              step={0.1}
              unit="s"
              color="#ec4899"
              onChange={(v) => update({ reverbDecay: v })}
            />
            <Knob
              label="Rev Wet"
              value={patch.reverbMix}
              min={0}
              max={1}
              step={0.01}
              color="#ec4899"
              onChange={(v) => update({ reverbMix: v })}
            />
          </div>
        </div>
      </div>
    </div>
  );
});
SynthRack.displayName = 'SynthRack';
