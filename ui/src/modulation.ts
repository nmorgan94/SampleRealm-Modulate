import { clamp01, toProportion } from '@samplerealm/modules/editor/params.ts';
import type { Live, ModulateBackend, Modulation } from './backend.ts';

// The part of a range the parameter has
export const heardRange = ({ min, max }: Modulation) => ({ min: clamp01(min), max: clamp01(max) });

// Where in the parameter's range the voices hear it, as in Source/dsp/Modulation.h
export const modulatedProportion = (modulation: Modulation, sourceValue: number) => {
  const { min, max } = heardRange(modulation);
  return clamp01(min + sourceValue * (max - min));
};

const DEFAULT_DEPTH = 0.25;
const MIN_DEPTH = 0.05;

// A range around the value, or up from it for an envelope
const withDepth = (modulation: Modulation, base: number, depth: number): Modulation => {
  const kept = Math.max(MIN_DEPTH, depth);
  return { ...modulation, min: modulation.source === 'env' ? base : base - kept, max: base + kept };
};

// How far the source moves a control from its value
export const depthOf = ({ source, min, max }: Modulation) => (source === 'env' ? max - min : (max - min) / 2);

export const makeDefaultRange = (source: Modulation['source'], index: number, base: number) =>
  withDepth({ source, index, min: 0, max: 1 }, base, DEFAULT_DEPTH);

export const moveRange = (modulation: Modulation, base: number) => withDepth(modulation, base, depthOf(modulation));

// From the depth a drag began with. It grows only as far as there's room to see it
export const resizeRange = (modulation: Modulation, base: number, startDepth: number, change: number) => {
  const room = modulation.source === 'env' ? 1 - base : Math.max(base, 1 - base);
  return withDepth(modulation, base, Math.min(startDepth + change, Math.max(startDepth, room)));
};

export const sourceValue = (live: Live, { source, index }: Modulation) =>
  (source === 'lfo' ? live.lfoValue[index] : live.envelopeLevel[index]) ?? 0;

// Where a parameter is in its range as the voices hear it
export const heardProportion = (backend: ModulateBackend, id: string, live: Live | null) => {
  const modulation = backend.getModulation(id);
  return modulation && live ? modulatedProportion(modulation, sourceValue(live, modulation)) : toProportion(backend.param(id), backend.getValue(id));
};
