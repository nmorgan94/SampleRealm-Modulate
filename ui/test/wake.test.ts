import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FilterMode, FilterSlope } from '../src/filterResponse.ts';
import { HISTORY_ROWS, wakeHistory } from '../src/wake/history.ts';
import { WAVE_POINTS, waveOf, type WaveSound } from '../src/wake/wave.ts';
import { generateWavetable } from '../src/waveforms.ts';

const SINE = 0;
const SAW = 1;

const oscillator = (part: Partial<WaveSound['oscillators'][number]> = {}) => ({ a: SINE, b: SINE, morph: 0, gain: 1, ...part });
const size = (wave: Float64Array) => Math.sqrt(wave.reduce((sum, value) => sum + value * value, 0) / wave.length);

const assertNear = (actual: Float64Array, expected: (i: number) => number, message: string) =>
  actual.forEach((value, i) => assert.ok(Math.abs(value - expected(i)) < 1e-6, `${message}, point ${i}: ${value}, expected ${expected(i)}`));

test("the picture's wave is the oscillators' mix, at the morph heard", () => {
  const sine = generateWavetable(SINE, WAVE_POINTS);
  const saw = waveOf({ oscillators: [oscillator({ a: SAW })], filter: null });

  assertNear(waveOf({ oscillators: [oscillator()], filter: null }), (i) => sine[i]!, 'a sine');
  assertNear(waveOf({ oscillators: [oscillator({ b: SAW, morph: 0.25 })], filter: null }), (i) => 0.75 * sine[i]! + 0.25 * saw[i]!, 'a quarter of the way to a saw');
  assertNear(waveOf({ oscillators: [oscillator(), oscillator({ a: SAW })], filter: null }), (i) => (sine[i]! + saw[i]!) / 2, 'a sine and a saw');
  assertNear(waveOf({ oscillators: [], filter: null }), () => 0, 'nothing on');
});

test('the filter takes its harmonics out of the wave', () => {
  const through = (cutoff: number) => size(waveOf({ oscillators: [oscillator({ a: SAW })], filter: { mode: FilterMode.Lowpass, slope: FilterSlope.TwoPole, cutoff, resonance: 0 } }));
  const open = size(waveOf({ oscillators: [oscillator({ a: SAW })], filter: null }));

  assert.ok(Math.abs(through(20000) - open) < 0.02 * open, 'open');
  assert.ok(through(300) < through(1000) && through(1000) < open, 'closing');
  assert.ok(through(20) < 0.1 * open, 'shut');
});

test('a change runs to the back of the picture, which then rests', () => {
  let height = 0;
  const history = wakeHistory((row) => row.fill(height));
  const frame = 1 / 30;
  const rowsAgo = (rows: number) => history.data[((history.head() - rows + HISTORY_ROWS) % HISTORY_ROWS) * WAVE_POINTS * 2];

  assert.equal(history.advance(frame), false, 'nothing has changed yet');

  height = 1;
  assert.equal(history.advance(frame), true);
  assert.deepEqual([rowsAgo(0), rowsAgo(1)], [1, 0], 'only the newest row has it at once');

  for (let i = 0; i < 30; i++) history.advance(frame);
  assert.deepEqual([rowsAgo(10), rowsAgo(30)], [1, 0], 'a second later');

  let frames = 30;
  while (history.advance(frame)) assert.ok(++frames < 200, 'it never rests');
  assert.ok(history.data.every((value) => value === 1));
});
