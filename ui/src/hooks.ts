import { useEffect, useState } from 'react';
import type { ModulateBackend, Modulation, Point } from './backend.ts';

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
