import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Modulation } from '../src/backend.ts';
import { rangeFromProportion } from '@samplerealm/modules/editor/params.ts';
import { depthOf, heardRange, makeDefaultRange, modulatedProportion, moveRange, resizeRange } from '../src/modulation.ts';
import { engine, indexOf, param } from './engine.ts';

const near = (actual: number, expected: number, tolerance: number, message: string) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${message}: ${actual}, expected ${expected}`);

const nearRange = ({ min, max }: Pick<Modulation, 'min' | 'max'>,expected: readonly [number, number], message: string) => {
  near(min, expected[0], 1e-9, `${message} min`);
  near(max, expected[1], 1e-9, `${message} max`);
};

test('a dropped LFO moves the control both ways and an envelope up, as deep near an end as anywhere', () => {
  for (const [source, base, expected, heard] of [
    ['lfo', 0.5, [0.25, 0.75], [0.25, 0.75]],
    ['lfo', 0.1, [-0.15, 0.35], [0, 0.35]],
    ['env', 0.5, [0.5, 0.75], [0.5, 0.75]],
    ['env', 0.9, [0.9, 1.15], [0.9, 1]],
  ] as const) {
    const range = makeDefaultRange(source, 2, base);
    nearRange(range, expected, `${source} at ${base}`);
    nearRange(heardRange(range), heard, `${source} at ${base}, heard`);
  }

  assert.equal(makeDefaultRange('lfo', 2, 0.5).index, 2);
});

test("dragging the badge changes the depth around the value, from a little to all there's room for", () => {
  for (const [source, min, max, base, delta, expected] of [
    ['lfo', 0.25, 0.75, 0.5, 0.1, [0.15, 0.85]],
    ['lfo', 0.25, 0.75, 0.5, -0.3, [0.45, 0.55]],
    ['lfo', 0.25, 0.75, 0.5, 0.4, [0, 1]],
    ['lfo', 0.2, 0.8, 0.4, 0, [0.1, 0.7]],
    ['env', 0.4, 0.45, 0.4, 0.02, [0.4, 0.47]],
    ['env', 0.4, 0.45, 0.4, -0.3, [0.4, 0.45]],
    ['env', 0.4, 0.45, 0.4, 0.9, [0.4, 1]],
    // At the top, where none of it shows
    ['env', 1, 1.25, 1, -0.1, [1, 1.15]],
    ['env', 1, 1.25, 1, 0.5, [1, 1.25]],
  ] as const) {
    const modulation: Modulation = { source, index: 0, min, max };
    nearRange(resizeRange(modulation, base, depthOf(modulation), delta), expected, `${source} ${min}-${max} by ${delta}`);
  }
});

test('a range follows its value to either end and back without losing depth', () => {
  for (const [source, min, max] of [['lfo', 0.25, 0.75], ['lfo', 0, 1], ['env', 0.5, 0.75]] as const) {
    let modulation: Modulation = { source, index: 0, min, max };
    for (const base of [0.8, 1, 0.3, 0, 0.5]) modulation = moveRange(modulation, base);
    nearRange(modulation, [min, max], `${source} ${min}-${max}`);
  }

  nearRange(moveRange({ source: 'env', index: 0, min: 1, max: 1 }, 0.5), [0.5, 0.55], 'one saved with no depth');
});

test('the live dot and the displays sit where the voices hear the parameter', () => {
  for (const [min, max] of [[0.2, 0.9], [-0.3, 0.4], [0.8, 1.3]] as const)
    for (const [id, value] of [['filter_cutoff', 1000], ['osc1_pitch', 7], ['lfo1_sync_rate', 3], ['glide_time', 0.3]] as const)
      for (const source of [0, 0.37, 1]) {
        const expected = engine.modulatedValue(indexOf(id), value, min, max, source);
        const actual = rangeFromProportion(param(id), modulatedProportion({ source: 'lfo', index: 0, min, max }, source));
        near(actual, expected, 1e-4 * Math.max(1, Math.abs(expected)), `${id} over ${min}-${max} with the source at ${source}`);
      }
});
