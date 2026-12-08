import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { formatValue, fromProportion } from '@samplerealm/modules/editor/params.ts';
import { parseKnobValue } from '../src/params.ts';
import { info, param } from './engine.ts';

// Each snapshot row's id, and its text at 0, half way and 1
const snapshot = readFileSync(new URL('../../Tests/ParameterSnapshotTests.cpp', import.meta.url), 'utf8');
const pluginText = new Map([...snapshot.matchAll(/\{ "(\w+)", .*\{ "(.*)", "(.*)", "(.*)" \} \}/g)].map(([, id, ...text]) => [id, text] as const));

test('every value reads as the plugin shows it, at the same knob position', () => {
  for (const spec of info.params)
    assert.deepEqual([0, 0.5, 1].map((proportion) => formatValue(spec, fromProportion(spec, proportion))), pluginText.get(spec.id), spec.id);
});

test('a choice knob takes only its names as typed text, whatever their case, and the rest take numbers', () => {
  assert.equal(parseKnobValue(param('lfo1_sync_rate'), '1/4'), 6);
  assert.equal(parseKnobValue(param('lfo1_sync_rate'), ' 2 bars '), 13);
  assert.equal(parseKnobValue(param('lfo1_sync_rate'), '2'), null);
  assert.equal(parseKnobValue(param('master_gain'), '-3.14'), -3.1);
});
