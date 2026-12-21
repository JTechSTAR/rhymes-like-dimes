import { useEffect, useRef } from 'react';

interface SpectrumBarsProps {
  getAnalyser: () => AnalyserNode | null;
  active: boolean;
  bars?: number;
  className?: string;
  from?: string;
  to?: string;
  minBar?: number;
}

/**
 * Canvas spectrum visualizer. It reads the live Web Audio analyser and lets
 * values fall away smoothly when the audio pauses.
 */
export function SpectrumBars({
  getAnalyser,
  active,
  bars = 48,
  className,
  from = '#d9ff45',
  to = '#ff5a2b',
  minBar = 1.5,
}: SpectrumBarsProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let width = 1;
    let height = 1;
    let dpr = 1;
    let freq: Uint8Array<ArrayBuffer> | null = null;
    const levels = new Float32Array(bars);

    const resize = () => {
      const rect = host.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
    };

    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();

    const draw = () => {
      const analyser = active ? getAnalyser() : null;
      if (analyser) {
        if (!freq || freq.length !== analyser.frequencyBinCount) {
          freq = new Uint8Array(analyser.frequencyBinCount);
        }
        analyser.getByteFrequencyData(freq);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const grad = ctx.createLinearGradient(0, 0, width, 0);
      grad.addColorStop(0, from);
      grad.addColorStop(1, to);
      ctx.fillStyle = grad;

      const gap = width < 220 ? 2 : 3;
      const bw = Math.max(1.5, (width - gap * (bars - 1)) / bars);
      const maxH = Math.max(1, height - 1);
      const maxBin = analyser ? Math.min(analyser.frequencyBinCount - 1, 104) : 1;
      const minBin = analyser ? Math.max(1, Math.floor(analyser.frequencyBinCount * 0.035)) : 1;

      ctx.beginPath();
      for (let i = 0; i < bars; i += 1) {
        let target = 0;
        if (analyser && freq) {
          const a = Math.floor(minBin + (maxBin - minBin) * Math.pow(i / bars, 1.7));
          const b = Math.max(a + 1, Math.floor(minBin + (maxBin - minBin) * Math.pow((i + 1) / bars, 1.7)));
          let peak = 0;
          for (let j = a; j <= Math.min(b, freq.length - 1); j += 1) {
            if (freq[j] > peak) peak = freq[j];
          }
          const v = peak / 255;
          // Tilt the top end up a little so hi-hats and synth sparkle stay visible.
          target = Math.min(1, Math.pow(v, 1.55) * (0.86 + 0.3 * (i / bars)));
        }

        const prev = levels[i];
        levels[i] = target > prev ? prev + (target - prev) * 0.55 : prev + (target - prev) * 0.11;
        const eased = Math.min(1, Math.max(0, levels[i]));
        const bh = Math.max(minBar, eased * maxH);
        const x = i * (bw + gap);
        const y = (height - bh) / 2;
        const r = Math.min(bw / 2, 2.5, bh / 2);
        ctx.roundRect ? ctx.roundRect(x, y, bw, bh, r) : ctx.rect(x, y, bw, bh);
      }
      ctx.fill();

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [bars, from, to, active, getAnalyser, minBar]);

  return (
    <span className={`spectrum ${className ?? ''}`} aria-hidden="true">
      <canvas ref={canvasRef} />
    </span>
  );
}
