import React, { useEffect, useRef } from 'react';
import { audioEngine } from '../audio/AudioEngine';

interface VisualizerCanvasProps {
  isPlaying: boolean;
  accentColor: string;
}

export const VisualizerCanvas: React.FC<VisualizerCanvasProps> = ({
  isPlaying,
  accentColor,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    let rafId = 0;
    const barCount = 36;
    const smoothBars = new Float32Array(barCount);

    const draw = (t: number) => {
      const dpr = window.devicePixelRatio || 1;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const analyser = audioEngine.getAnalyser();
      let freqData: Uint8Array<ArrayBuffer> | null = null;
      if (analyser && isPlaying) {
        freqData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
        analyser.getByteFrequencyData(freqData);
      }

      const gap = 4;
      const totalBarWidth = (width - gap * (barCount - 1)) / barCount;
      const barWidth = Math.max(2, totalBarWidth);
      const centerY = height / 2;

      for (let i = 0; i < barCount; i++) {
        let target = 0.08;
        if (isPlaying && freqData && freqData.length > 0) {
          const binIndex = Math.floor((i / barCount) * (freqData.length * 0.72));
          target = Math.max(0.08, freqData[binIndex] / 255);
        } else if (isPlaying && !prefersReduced) {
          target = 0.2 + Math.abs(Math.sin(t * 0.004 + i * 0.45)) * 0.45;
        }

        smoothBars[i] += (target - smoothBars[i]) * 0.22;
        const barH = Math.max(6, smoothBars[i] * height * 0.86);
        const x = i * (barWidth + gap);
        const y = centerY - barH / 2;

        ctx.fillStyle =
          i % 3 === 0 ? accentColor : 'rgba(255, 255, 255, 0.84)';
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barH, barWidth / 2);
        ctx.fill();
      }

      ctx.restore();
      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, accentColor]);

  return (
    <canvas
      ref={canvasRef}
      className="h-full w-full"
      aria-label="مؤشر تردد الصوت المباشر"
    />
  );
};
