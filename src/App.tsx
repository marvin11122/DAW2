import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ProjectState, Track, Note, DrumVoice, DrumStep } from './types/daw';
import { createCleanEmptyProject, createDemoProject } from './data/presets';
import { audioEngine } from './audio/audioEngine';
import { TransportBar } from './components/TransportBar';
import { ArrangerTimeline } from './components/ArrangerTimeline';
import { PianoRoll } from './components/PianoRoll';
import { DrumSequencer } from './components/DrumSequencer';
import { SynthRack } from './components/SynthRack';
import { VirtualKeyboard } from './components/VirtualKeyboard';
import { GeminiCopilot } from './components/GeminiCopilot';
import {
  Layers,
  Piano,
  Disc,
  Sliders,
  ChevronUp,
  ChevronDown,
  Sparkles,
  HelpCircle,
  Volume2,
} from 'lucide-react';

export default function App() {
  const [project, setProject] = useState<ProjectState>(() => createCleanEmptyProject());
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [activeView, setActiveView] = useState<'arranger' | 'pianoroll' | 'drums' | 'synth'>('arranger');
  const [isCopilotOpen, setIsCopilotOpen] = useState<boolean>(false);
  const [showKeyboard, setShowKeyboard] = useState<boolean>(true);
  const [isRecordingMic, setIsRecordingMic] = useState<boolean>(false);

  // Audio engine step callback
  useEffect(() => {
    audioEngine.setOnStepCallback((step: number) => {
      setCurrentStep(step);
    });
  }, []);

  // Synchronize audio engine project state whenever project updates
  useEffect(() => {
    audioEngine.loadProject(project);
  }, [project]);

  // Handle Play/Pause
  const handleTogglePlay = useCallback(async () => {
    if (isPlaying) {
      audioEngine.pause();
      setIsPlaying(false);
    } else {
      await audioEngine.init();
      audioEngine.play();
      setIsPlaying(true);
    }
  }, [isPlaying]);

  // Handle Stop
  const handleStop = useCallback(() => {
    audioEngine.stop();
    setIsPlaying(false);
    setCurrentStep(0);
  }, []);

  // Spacebar toggle playback shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleTogglePlay]);

  // Seek to step
  const handleSeek = (step: number) => {
    audioEngine.seekToStep(step);
    setCurrentStep(step);
  };

  // Find active track
  const activeTrack =
    project.tracks.find((t) => t.id === project.activeTrackId) || project.tracks[0];

  // Open editor for specific track
  const handleOpenEditorForTrack = (track: Track) => {
    if (track.type === 'drums') {
      setActiveView('drums');
    } else {
      setActiveView('pianoroll');
    }
  };

  // Toggle Microphone Recording
  const handleToggleRecordMic = async () => {
    if (!isRecordingMic) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mediaRecorder = new MediaRecorder(stream);
        const chunks: BlobPart[] = [];

        mediaRecorder.ondataavailable = (e) => chunks.push(e.data);
        mediaRecorder.onstop = async () => {
          const blob = new Blob(chunks, { type: 'audio/webm' });
          const arrayBuffer = await blob.arrayBuffer();
          const audioCtx = audioEngine.getContext();
          const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);

          // Add as new audio track
          const newTrack: Track = {
            id: `mic-${Date.now()}`,
            name: `Vocal Take ${project.tracks.filter((t) => t.type === 'audio').length + 1}`,
            type: 'audio',
            role: 'lead',
            color: '#f59e0b',
            volume: 0.85,
            pan: 0,
            muted: false,
            solo: false,
            notes: [],
            audioBuffer,
            audioName: `Take_${new Date().toLocaleTimeString()}`,
          };

          setProject((p) => ({
            ...p,
            tracks: [...p.tracks, newTrack],
            activeTrackId: newTrack.id,
          }));
        };

        mediaRecorder.start();
        setIsRecordingMic(true);

        // Store recorder on window or ref for stopping
        (window as any).__activeMediaRecorder = mediaRecorder;
      } catch (err: any) {
        alert('Microphone access denied or not available: ' + err.message);
      }
    } else {
      const rec = (window as any).__activeMediaRecorder;
      if (rec && rec.state !== 'inactive') {
        rec.stop();
      }
      setIsRecordingMic(false);
    }
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-[#07090d] text-zinc-100 overflow-hidden font-sans">
      {/* Top Master Transport Bar */}
      <TransportBar
        project={project}
        isPlaying={isPlaying}
        currentStep={currentStep}
        onUpdateProject={setProject}
        onTogglePlay={handleTogglePlay}
        onStop={handleStop}
        onOpenGeminiCopilot={() => setIsCopilotOpen(true)}
        isRecordingMic={isRecordingMic}
        onToggleRecordMic={handleToggleRecordMic}
      />

      {/* Sub-Header / View Selector Tabs */}
      <div className="h-10 bg-[#0e1219] border-b border-zinc-800/80 px-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setActiveView('arranger')}
            className={`px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition ${
              activeView === 'arranger'
                ? 'bg-cyan-500 text-black shadow-md shadow-cyan-500/20 font-bold'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
            }`}
          >
            <Layers size={13} />
            Arranger
          </button>

          <button
            onClick={() => setActiveView('pianoroll')}
            className={`px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition ${
              activeView === 'pianoroll'
                ? 'bg-indigo-500 text-white shadow-md shadow-indigo-500/20 font-bold'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
            }`}
          >
            <Piano size={13} />
            Piano Roll
          </button>

          <button
            onClick={() => setActiveView('drums')}
            className={`px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition ${
              activeView === 'drums'
                ? 'bg-rose-500 text-white shadow-md shadow-rose-500/20 font-bold'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
            }`}
          >
            <Disc size={13} />
            808 Drum Machine
          </button>

          <button
            onClick={() => setActiveView('synth')}
            className={`px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition ${
              activeView === 'synth'
                ? 'bg-purple-500 text-white shadow-md shadow-purple-500/20 font-bold'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
            }`}
          >
            <Sliders size={13} />
            Synth Lab
          </button>
        </div>

        {/* Right side helper info */}
        <div className="flex items-center gap-3 text-xs">
          <div className="flex items-center gap-1 text-[11px] text-zinc-400 font-mono">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: activeTrack.color }} />
            <span className="font-bold text-zinc-300 truncate max-w-[120px]">{activeTrack.name}</span>
          </div>

          <button
            onClick={() => setShowKeyboard(!showKeyboard)}
            title="Toggle Live Keyboard Controller"
            className="flex items-center gap-1 text-[11px] font-semibold text-zinc-400 hover:text-white px-2 py-0.5 rounded bg-zinc-800/80 transition"
          >
            <Piano size={12} />
            <span>Keyboard</span>
            {showKeyboard ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
          </button>
        </div>
      </div>

      {/* Main Studio View Workspace */}
      <main className="flex-1 flex flex-col overflow-hidden relative">
        {activeView === 'arranger' && (
          <ArrangerTimeline
            project={project}
            currentStep={currentStep}
            onUpdateProject={setProject}
            onSelectTrack={(trackId) => setProject((p) => ({ ...p, activeTrackId: trackId }))}
            onOpenEditorForTrack={handleOpenEditorForTrack}
            onSeek={handleSeek}
          />
        )}

        {activeView === 'pianoroll' && (
          <PianoRoll
            track={activeTrack}
            project={project}
            currentStep={currentStep}
            onUpdateTrackNotes={(notes) => {
              setProject((p) => ({
                ...p,
                tracks: p.tracks.map((t) => (t.id === activeTrack.id ? { ...t, notes } : t)),
              }));
            }}
            onOpenGeminiMelodyModal={() => setIsCopilotOpen(true)}
          />
        )}

        {activeView === 'drums' && (
          <DrumSequencer
            track={project.tracks.find((t) => t.type === 'drums') || activeTrack}
            project={project}
            currentStep={currentStep}
            onUpdateDrumPattern={(drumPattern) => {
              const drumTrack = project.tracks.find((t) => t.type === 'drums');
              if (drumTrack) {
                setProject((p) => ({
                  ...p,
                  tracks: p.tracks.map((t) => (t.id === drumTrack.id ? { ...t, drumPattern } : t)),
                }));
              }
            }}
            onOpenGeminiCopilot={() => setIsCopilotOpen(true)}
          />
        )}

        {activeView === 'synth' && (
          <SynthRack
            track={activeTrack}
            onUpdatePatch={(synthPatch) => {
              setProject((p) => ({
                ...p,
                tracks: p.tracks.map((t) => (t.id === activeTrack.id ? { ...t, synthPatch } : t)),
              }));
            }}
          />
        )}
      </main>

      {/* Bottom Live Playable Piano Keyboard & Drum Pads */}
      {showKeyboard && <VirtualKeyboard activeTrack={activeTrack} />}

      {/* Gemini Godlike Producer Copilot Modal */}
      <GeminiCopilot
        isOpen={isCopilotOpen}
        onClose={() => setIsCopilotOpen(false)}
        project={project}
        onUpdateProject={setProject}
      />
    </div>
  );
}
