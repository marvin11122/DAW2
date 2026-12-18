import React, { useRef, useEffect, useState } from 'react';
import { audioEngine } from '../audio/audioEngine';
import { Activity, BarChart2, Radio } from 'lucide-react';

export const Visualizer: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mode, setMode] = useState<'spectrum' | 'scope' | 'split'>('split');

  useEffect(() => {
    let animId: number;
    // Pre-allocated typed arrays to prevent garbage collection pauses
    let freqData: Uint8Array | null = null;
    let timeData: Uint8Array | null = null;
    let cachedGrad: CanvasGradient | null = null;
    let lastHeight = 0;

    const render = () => {
      animId = requestAnimationFrame(render);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const analyser = audioEngine.getAnalyser();
      const width = canvas.width;
      const height = canvas.height;

      // Dark canvas background
      ctx.fillStyle = '#090b0e';
      ctx.fillRect(0, 0, width, height);

      // Center baseline
      ctx.strokeStyle = '#141a22';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();

      if (!analyser) {
        ctx.strokeStyle = '#222938';
        ctx.beginPath();
        ctx.moveTo(0, height / 2);
        ctx.lineTo(width, height / 2);
        ctx.stroke();
        return;
      }

      const bufferLength = analyser.frequencyBinCount;
      if (!freqData || freqData.length !== bufferLength) {
        freqData = new Uint8Array(bufferLength);
        timeData = new Uint8Array(bufferLength);
      }

      analyser.getByteFrequencyData(freqData);
      analyser.getByteTimeDomainData(timeData);

      // Cache vertical gradient
      if (!cachedGrad || lastHeight !== height) {
        cachedGrad = ctx.createLinearGradient(0, height, 0, 0);
        cachedGrad.addColorStop(0, 'rgba(6, 182, 212, 0.25)');
        cachedGrad.addColorStop(0.5, 'rgba(139, 92, 246, 0.7)');
        cachedGrad.addColorStop(1, 'rgba(244, 63, 94, 0.95)');
        lastHeight = height;
      }

      // Draw Frequency Spectrum
      if (mode === 'spectrum' || mode === 'split') {
        const barCount = mode === 'split' ? 36 : 48;
        const barWidth = width / barCount;
        const maxHeight = mode === 'split' ? height * 0.5 : height - 4;
        const yOffset = height;

        ctx.fillStyle = cachedGrad;

        for (let i = 0; i < barCount; i++) {
          // Logarithmic bin mapping
          const logIdx = Math.floor(Math.pow(i / barCount, 1.7) * (bufferLength * 0.6));
          const val = freqData[logIdx] || 0;
          const barHeight = (val / 255) * maxHeight;

          if (barHeight > 1.5) {
            const x = i * barWidth;
            const y = yOffset - barHeight;
            ctx.fillRect(x + 1, y, Math.max(1, barWidth - 1.5), barHeight);
          }
        }
      }

      // Draw Oscilloscope Waveform (zero shadow blur for maximum FPS)
      if (mode === 'scope' || mode === 'split') {
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = '#38bdf8';
        ctx.beginPath();

        const sliceWidth = (width * 1.0) / bufferLength;
        let x = 0;
        const targetHeight = mode === 'split' ? height * 0.45 : height;
        const baseOffset = mode === 'split' ? height * 0.26 : height / 2;

        for (let i = 0; i < bufferLength; i += 2) {
          const v = timeData[i] / 128.0;
          const y = (v - 1) * (targetHeight / 2) + baseOffset;

          if (i === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
          x += sliceWidth * 2;
        }

        ctx.stroke();
      }
    };

    render();

    return () => {
      cancelAnimationFrame(animId);
    };
  }, [mode]);

  return (
    <div className="relative flex items-center bg-[#090b0e] border border-zinc-800/80 rounded-lg p-1.5 h-16 w-64 shadow-inner overflow-hidden">
      <canvas
        ref={canvasRef}
        width={240}
        height={56}
        className="w-full h-full rounded"
      />

      {/* Mode switcher overlay */}
      <div className="absolute top-1 right-1 flex items-center gap-0.5 bg-black/60 backdrop-blur-sm rounded px-1 py-0.5 border border-zinc-800">
        <button
          onClick={() => setMode('split')}
          title="Split View"
          className={`p-0.5 rounded text-[10px] ${
            mode === 'split' ? 'text-cyan-400 bg-cyan-950/40' : 'text-zinc-500 hover:text-zinc-300'
          }`}
        >
          <Radio size={11} />
        </button>
        <button
          onClick={() => setMode('spectrum')}
          title="Frequency Spectrum"
          className={`p-0.5 rounded text-[10px] ${
            mode === 'spectrum' ? 'text-cyan-400 bg-cyan-950/40' : 'text-zinc-500 hover:text-zinc-300'
          }`}
        >
          <BarChart2 size={11} />
        </button>
        <button
          onClick={() => setMode('scope')}
          title="Oscilloscope"
          className={`p-0.5 rounded text-[10px] ${
            mode === 'scope' ? 'text-cyan-400 bg-cyan-950/40' : 'text-zinc-500 hover:text-zinc-300'
          }`}
        >
          <Activity size={11} />
        </button>
      </div>
    </div>
  );
};
