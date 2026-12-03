import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Modulation } from '../src/backend.ts';
import { rangeFromProportion } from '@samplerealm/modules/editor/params.ts';
import { applyDepthChange, makeDefaultRange, modulatedProportion } from '../src/modulation.ts';
import { engine, indexOf, param } from './engine.ts';

const near = (actual: number, expected: number, tolerance: number, message: string) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${message}: ${actual}, expected ${expected}`);

const nearRange = ({ min, max }: Modulation, expected: readonly [number, number], message: string) => {
  near(min, expected[0], 1e-9, `${message} min`);
  near(max, expected[1], 1e-9, `${message} max`);
};

test('a dropped LFO moves the control both ways, an envelope up, as far as the range goes', () => {
  for (const [source, base, expected] of [
    ['lfo', 0.5, [0.25, 0.75]],
    ['lfo', 0.1, [0, 0.35]],
    ['lfo', 0.9, [0.65, 1]],
    ['env', 0.5, [0.5, 0.75]],
    ['env', 0.9, [0.9, 1]],
  ] as const)
    nearRange(makeDefaultRange(source, 2, base), expected, `${source} at ${base}`);

  assert.equal(makeDefaultRange('lfo', 2, 0.5).index, 2);
});

test('dragging the badge changes the depth around the value, from a little to all the room there is', () => {
  for (const [source, min, max, base, delta, expected] of [
    ['lfo', 0.25, 0.75, 0.5, 0.1, [0.15, 0.85]],
    ['lfo', 0.25, 0.75, 0.5, -0.3, [0.45, 0.55]],
    ['lfo', 0.25, 0.75, 0.5, 0.4, [0, 1]],
    ['env', 0.4, 0.45, 0.4, 0.02, [0.4, 0.47]],
    ['env', 0.4, 0.45, 0.4, -0.3, [0.4, 0.45]],
    ['env', 0.4, 0.45, 0.4, 0.9, [0.4, 1]],
    ['env', 0.98, 1, 0.98, -0.3, [0.98, 1]],
  ] as const)
    nearRange(applyDepthChange({ source, index: 0, min, max }, base, delta), expected, `${source} ${min}-${max} by ${delta}`);
});

test('the live dot and the displays sit where the voices hear the parameter', () => {
  const modulation: Modulation = { source: 'lfo', index: 0, min: 0.2, max: 0.9 };

  for (const [id, value] of [['filter_cutoff', 1000], ['osc1_pitch', 7], ['lfo1_sync_rate', 3], ['glide_time', 0.3]] as const) {
    for (const source of [0, 0.37, 1]) {
      const expected = engine.modulatedValue(indexOf(id), value, modulation.min, modulation.max, source);
      const actual = rangeFromProportion(param(id), modulatedProportion(modulation, source));
      near(actual, expected, 1e-4 * Math.max(1, Math.abs(expected)), `${id} with the source at ${source}`);
    }
  }
});
