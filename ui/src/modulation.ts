import type { Live, Modulation } from './backend.ts';
import { clamp01 } from '@samplerealm/modules/editor/params.ts';

// Where in the parameter's range the voices hear it, as in Source/dsp/Modulation.h
export const modulatedProportion = ({ min, max }: Modulation, sourceValue: number) => clamp01(min + sourceValue * (max - min));

const DEFAULT_DEPTH = 0.25;

export const makeDefaultRange = (source: Modulation['source'], index: number, base: number): Modulation =>
  source === 'env'
    ? { source, index, min: base, max: Math.min(1, base + DEFAULT_DEPTH) }
    : { source, index, min: clamp01(base - DEFAULT_DEPTH), max: Math.min(1, base + DEFAULT_DEPTH) };

export const applyDepthChange = (modulation: Modulation, base: number, delta: number): Modulation => {
  if (modulation.source === 'env') {
    const roomAbove = Math.max(0, 1 - base);
    const depth = Math.min(roomAbove, Math.max(Math.min(0.05, roomAbove), modulation.max - modulation.min + delta));
    return { ...modulation, min: base, max: base + depth };
  }

  const depth = Math.min(1, Math.max(0.05, (modulation.max - modulation.min) * 0.5 + delta));
  const roomBelow = base;
  const roomAbove = 1 - base;

  if (depth <= Math.min(roomBelow, roomAbove)) return { ...modulation, min: base - depth, max: base + depth };

  const actual = Math.min(depth, Math.max(roomBelow, roomAbove));
  return { ...modulation, min: Math.max(0, base - actual), max: Math.min(1, base + actual) };
};

export const sourceValue = (live: Live, { source, index }: Modulation) =>
  (source === 'lfo' ? live.lfoValue[index] : live.envelopeLevel[index]) ?? 0;
