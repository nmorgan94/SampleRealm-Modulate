import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useParam } from '@samplerealm/modules/editor/hooks.ts';
import { rangeFromProportion } from '@samplerealm/modules/editor/params.ts';
import type { Live, ModulateBackend, Modulation, Point } from './backend.ts';
import { modulatedProportion, sourceValue } from './modulation.ts';

export function useModulation(backend: ModulateBackend, id: string): Modulation | null {
  const [modulation, setModulation] = useState(() => backend.getModulation(id));

  useEffect(() => {
    setModulation(backend.getModulation(id));
    return backend.onModulation(() => setModulation(backend.getModulation(id)));
  }, [backend, id]);

  return modulation;
}

export function useCurve(backend: ModulateBackend, lfo: number): Point[] {
  const [points, setPoints] = useState(() => backend.getCurve(lfo));

  useEffect(() => {
    setPoints(backend.getCurve(lfo));
    return backend.onCurve((changed) => changed === lfo && setPoints(backend.getCurve(lfo)));
  }, [backend, lfo]);

  return points;
}

// Calls draw with the live state when it changes, and again after the component is redrawn: for moving its layers.
// Only listens while enabled
export function useLiveDraw(backend: ModulateBackend, enabled: boolean, draw: (live: Live) => void) {
  const latest = useRef({ draw, live: null as Live | null });
  latest.current.draw = draw;

  useLayoutEffect(() => {
    const { live } = latest.current;
    if (live) draw(live);
  });

  useLayoutEffect(() => {
    if (!enabled) return;
    const stop = backend.onLive((live) => {
      latest.current.live = live;
      latest.current.draw(live);
    });
    return () => {
      stop();
      latest.current.live = null;
    };
  }, [backend, enabled]);
}

// Finer than a pixel of the displays that use it
const HEARD_STEPS = 500;

// A parameter's value as the voices hear it, for a display drawn from it
export function useHeard(backend: ModulateBackend, id: string) {
  const { value, param } = useParam(backend, id);
  const modulation = useModulation(backend, id);
  const [heard, setHeard] = useState<number | null>(null);

  useLiveDraw(backend, modulation !== null, (live) => {
    if (modulation) setHeard(Math.round(modulatedProportion(modulation, sourceValue(live, modulation)) * HEARD_STEPS) / HEARD_STEPS);
  });

  return modulation && heard !== null ? rangeFromProportion(param, heard) : value;
}
