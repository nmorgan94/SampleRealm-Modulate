import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Live } from '../src/backend.ts';
import { liveState } from '../src/live.ts';

const frame = (phase: number) => Float32Array.of(phase, ...new Array(19).fill(0));
const phaseOf = ({ lfoPhase }: Live) => lfoPhase[0];

test('a repeated live state is heard once', () => {
  const { update, onLive } = liveState();
  const heard: (number | undefined)[] = [];
  onLive((live) => heard.push(phaseOf(live)));

  for (const phase of [0.25, 0.25, 0.5, 0.5, 0.5, 0.25]) update(frame(phase));
  assert.deepEqual(heard, [0.25, 0.5, 0.25]);
});

test('a listener that comes late hears the last live state', () => {
  const { update, onLive } = liveState(Array.from(frame(0.75)));
  const heard: (number | undefined)[] = [];

  onLive((live) => heard.push(phaseOf(live)))();
  update(frame(0.5));
  onLive((live) => heard.push(phaseOf(live)));
  assert.deepEqual(heard, [0.75, 0.5]);
});

test('at half the rate every listener hears the same ticks, and the last one', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { update, onLive } = liveState(undefined, () => 2);
  const first: (number | undefined)[] = [];
  const second: (number | undefined)[] = [];

  const tick = (phase: number) => {
    update(frame(phase));
    t.mock.timers.tick(33);
  };

  onLive((live) => first.push(phaseOf(live)));
  tick(0.125);
  // Comes between two drawn ticks
  onLive((live) => second.push(phaseOf(live)));
  [0.25, 0.375, 0.5].forEach(tick);
  assert.deepEqual(first, [0.125, 0.375]);
  assert.deepEqual(second, first);

  t.mock.timers.tick(100);
  assert.deepEqual(first, [0.125, 0.375, 0.5]);
  assert.deepEqual(second, first);
});
