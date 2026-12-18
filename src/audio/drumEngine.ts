import { DrumVoice } from '../types/daw';

let drumNoiseBuffer: AudioBuffer | null = null;
function getDrumNoise(ctx: BaseAudioContext): AudioBuffer {
  if (drumNoiseBuffer && drumNoiseBuffer.sampleRate === ctx.sampleRate) {
    return drumNoiseBuffer;
  }
  const size = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, size, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < size; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  drumNoiseBuffer = buffer;
  return buffer;
}

export function playDrumVoice(
  ctx: BaseAudioContext,
  voice: DrumVoice,
  startTime: number,
  velocity = 0.85,
  destination: AudioNode
) {
  const now = Math.max(ctx.currentTime, startTime);
  const vel = Math.max(0.1, Math.min(1.0, velocity));

  switch (voice) {
    case 'kick': {
      // Punchy 808/EDM Kick
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(45, now + 0.08);

      gain.gain.setValueAtTime(0.68 * vel, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

      osc.connect(gain);
      gain.connect(destination);

      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {}
      };

      osc.start(now);
      osc.stop(now + 0.36);
      break;
    }

    case 'snare': {
      // Snare: Tone + Noise Snap
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(185, now);
      osc.frequency.exponentialRampToValueAtTime(80, now + 0.1);

      oscGain.gain.setValueAtTime(0.42 * vel, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

      osc.connect(oscGain);
      oscGain.connect(destination);

      // Noise
      const noise = ctx.createBufferSource();
      noise.buffer = getDrumNoise(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(1200, now);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.45 * vel, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(destination);

      osc.onended = () => {
        try {
          osc.disconnect();
          oscGain.disconnect();
        } catch {}
      };
      noise.onended = () => {
        try {
          noise.disconnect();
          filter.disconnect();
          noiseGain.disconnect();
        } catch {}
      };

      osc.start(now);
      osc.stop(now + 0.16);
      noise.start(now);
      noise.stop(now + 0.23);
      break;
    }

    case 'hihat': {
      // Closed Hi-Hat (smooth, non-fatiguing top end)
      const noise = ctx.createBufferSource();
      noise.buffer = getDrumNoise(ctx);

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(8500, now);
      bandpass.Q.setValueAtTime(1.2, now);

      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.setValueAtTime(6000, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.35 * vel, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

      noise.connect(bandpass);
      bandpass.connect(highpass);
      highpass.connect(gain);
      gain.connect(destination);

      noise.onended = () => {
        try {
          noise.disconnect();
          bandpass.disconnect();
          highpass.disconnect();
          gain.disconnect();
        } catch {}
      };

      noise.start(now);
      noise.stop(now + 0.06);
      break;
    }

    case 'openhat': {
      // Open Hi-Hat
      const noise = ctx.createBufferSource();
      noise.buffer = getDrumNoise(ctx);

      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.setValueAtTime(6000, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.35 * vel, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);

      noise.connect(highpass);
      highpass.connect(gain);
      gain.connect(destination);

      noise.onended = () => {
        try {
          noise.disconnect();
          highpass.disconnect();
          gain.disconnect();
        } catch {}
      };

      noise.start(now);
      noise.stop(now + 0.36);
      break;
    }

    case 'clap': {
      // Multi-click 808 clap
      const clapTimes = [0, 0.012, 0.024];
      clapTimes.forEach((t) => {
        const noise = ctx.createBufferSource();
        noise.buffer = getDrumNoise(ctx);

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1600, now + t);
        filter.Q.setValueAtTime(1.5, now + t);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.35 * vel, now + t);
        gain.gain.exponentialRampToValueAtTime(0.001, now + t + 0.025);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(destination);

        noise.onended = () => {
          try {
            noise.disconnect();
            filter.disconnect();
            gain.disconnect();
          } catch {}
        };

        noise.start(now + t);
        noise.stop(now + t + 0.03);
      });

      // Tail
      const tail = ctx.createBufferSource();
      tail.buffer = getDrumNoise(ctx);
      const tailFilter = ctx.createBiquadFilter();
      tailFilter.type = 'bandpass';
      tailFilter.frequency.setValueAtTime(1400, now + 0.035);

      const tailGain = ctx.createGain();
      tailGain.gain.setValueAtTime(0.38 * vel, now + 0.035);
      tailGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

      tail.connect(tailFilter);
      tailFilter.connect(tailGain);
      tailGain.connect(destination);

      tail.onended = () => {
        try {
          tail.disconnect();
          tailFilter.disconnect();
          tailGain.disconnect();
        } catch {}
      };

      tail.start(now + 0.035);
      tail.stop(now + 0.3);
      break;
    }

    case 'tom': {
      // Deep resonant synth tom
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(80, now + 0.22);

      gain.gain.setValueAtTime(0.52 * vel, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

      osc.connect(gain);
      gain.connect(destination);

      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {}
      };

      osc.start(now);
      osc.stop(now + 0.28);
      break;
    }

    case 'perc': {
      // High metallic rimshot / perc ping
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(840, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.06);

      gain.gain.setValueAtTime(0.45 * vel, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

      osc.connect(gain);
      gain.connect(destination);

      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {}
      };

      osc.start(now);
      osc.stop(now + 0.1);
      break;
    }

    case 'sub808': {
      // Heavy 808 sub bass drop (calibrated low-end)
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.12);

      gain.gain.setValueAtTime(0.65 * vel, now);
      gain.gain.setValueAtTime(0.55 * vel, now + 0.2);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);

      osc.connect(gain);
      gain.connect(destination);

      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {}
      };

      osc.start(now);
      osc.stop(now + 0.72);
      break;
    }
  }
}
