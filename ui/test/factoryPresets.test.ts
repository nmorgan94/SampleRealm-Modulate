import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parsePreset } from '@samplerealm/modules/demo/localPresets.ts';
import { snap } from '@samplerealm/modules/editor/params.ts';
import { NUM_LFOS } from '../src/backend.ts';
import { parseState } from '@samplerealm/modules/demo/workletBackend.ts';
import { parseExtraState } from '../src/demo/presetState.ts';
import { engine, param } from './engine.ts';

// Typos here would load silently as defaults
const DIR = new URL('../../Assets/Presets/', import.meta.url);
const presets = readdirSync(DIR)
  .filter((file) => file.endsWith('.modulate'))
  .map((file) => ({ file, ...parsePreset(readFileSync(new URL(file, DIR), 'utf8'), (xml) => ({ ...parseState(xml), extra: parseExtraState(xml) })) }));

test('there are factory presets, each named after its file and in a category', () => {
  assert.ok(presets.length > 0);
  for (const { file, name, category } of presets) {
    assert.equal(file, `${name}.modulate`);
    assert.ok(category, `${name} has no category`);
  }
});

test('every value is one its parameter can take', () => {
  for (const { name, values } of presets)
    for (const [id, value] of Object.entries(values)) {
      assert.ok(Number.isFinite(value), `${name}: ${id} is not a number`);
      assert.equal(snap(param(id), value), value, `${name}: ${id}`);
    }
});

test('modulation targets a parameter from one of the four sources, no further than its whole travel', () => {
  for (const { name, extra } of presets)
    for (const [id, { index, min, max }] of Object.entries(extra.modulation)) {
      param(id);
      assert.ok(index >= 0 && index < NUM_LFOS, `${name}: ${id} source ${index}`);
      assert.ok(min < max && min >= -1 && max <= 2, `${name}: ${id} range ${min}..${max}`);
    }
});

test('drawn curves run from 0 to 1 in x, within the points the engine keeps', () => {
  for (const { name, extra } of presets)
    for (const points of extra.curves.filter((curve) => curve.length > 0)) {
      assert.ok(points.length <= engine.maxCurvePoints(), name);
      assert.equal(points[0]!.x, 0, name);
      assert.equal(points.at(-1)!.x, 1, name);
      assert.ok(points.every((point, i) => i === 0 || point.x >= points[i - 1]!.x), name);
      assert.ok(points.every(({ y }) => y >= 0 && y <= 1), name);
    }
});
