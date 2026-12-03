// What both backends do with ModulateSynth::Live::values
import { LOW_POWER_TICKS_PER_DRAW, pageLowPower } from '@samplerealm/modules/editor/lowPower.ts';
import { UPDATE_HZ } from '@samplerealm/modules/editor/meter.ts';
import { listenerSet, NUM_ENVELOPES, NUM_LFOS, type EnvelopeStage, type Live } from './backend.ts';

export function toLive(values: ArrayLike<number>): Live {
  let next = 0;
  const list = (length: number) => Array.from({ length }, () => values[next++]!);

  return {
    lfoPhase: list(NUM_LFOS),
    lfoValue: list(NUM_LFOS),
    envelopeLevel: list(NUM_ENVELOPES),
    envelopeProgress: list(NUM_ENVELOPES),
    envelopeStage: list(NUM_ENVELOPES) as EnvelopeStage[],
  };
}

// The displays' rate: half of it while the UI is low power
const displayTicks = () => (pageLowPower().on() ? LOW_POWER_TICKS_PER_DRAW : 1);

// Tells every listener on the same tick, and of the last values once they stop coming. Keeps those for a listener
// that comes while nothing changes
export function liveState(initial?: ArrayLike<number>, ticksPerDraw = displayTicks) {
  const listeners = listenerSet<[live: Live]>();
  let values = initial;
  let live = initial && toLive(initial);
  let ticksToDraw = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const tell = (next: ArrayLike<number>) => {
    live = toLive(next);
    listeners.notify(live);
  };

  return {
    update: (next: ArrayLike<number>) => {
      if (values && Array.from(next).every((value, i) => value === values![i])) return;
      values = next;
      clearTimeout(timer);

      if (ticksToDraw > 0) {
        ticksToDraw--;
        timer = setTimeout(() => tell(next), (1000 * ticksPerDraw()) / UPDATE_HZ);
        return;
      }

      ticksToDraw = ticksPerDraw() - 1;
      tell(next);
    },
    onLive: (listener: (live: Live) => void) => {
      if (live) listener(live);
      return listeners.add(listener);
    },
  };
}
