import type { GraphicsQuality } from '../state/gameStore';

export const phone = typeof navigator !== 'undefined' && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);

export function defaultQuality(): GraphicsQuality {
  if (!phone) return 'high';
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return (memory && memory <= 4) || navigator.hardwareConcurrency <= 4 ? 'low' : 'medium';
}

// Cap actual drawing-buffer pixels, including on high-DPI devices after rotation.
const budgets = {
  low:    { pixels: 520000, dpr: 1.1, shadow: 0,    particles: 0.20, traffic: 4,  bloom: false, fps: 30 },
  medium: { pixels: 810000, dpr: 1.5, shadow: 0,    particles: 0.40, traffic: 6,  bloom: false, fps: 30 },
  high:   { pixels: 1100000, dpr: 1.8, shadow: 512, particles: 0.60, traffic: 9,  bloom: false, fps: 60 },
  ultra:  { pixels: 1500000, dpr: 2, shadow: 1024, particles: 0.85, traffic: 12, bloom: true, fps: 60 },
};

export function phoneQuality(q: GraphicsQuality) {
  return budgets[q] ?? budgets.medium;
}

export function pixelRatio(w: number, h: number, dpr: number, budget: number) {
  return Math.min(dpr, Math.sqrt(budget / Math.max(1, w * h)));
}
