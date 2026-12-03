import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { useParam } from '@samplerealm/modules/editor/hooks.ts';
import { formatValue, toProportion } from '@samplerealm/modules/editor/params.ts';
import type { ModulateBackend, ParamInfo } from '../backend.ts';

// Where the pointer last was, and the knob's position, which may be past an end. A stepper uses where it began
export type Drag = { x: number; y: number; value: number; proportion: number };

export function useValueDrag(backend: ModulateBackend, id: string, valueAt: (e: ReactPointerEvent, drag: Drag, param: ParamInfo) => number, onChange?: (value: number) => void) {
  const drag = useRef<Drag | null>(null);
  const [dragging, setDragging] = useState(false);
  const state = useParam(backend, id);
  const { value, param } = state;

  const set = (next: number) => {
    state.set(next);
    onChange?.(next);
  };

  // A value set at once, as typed or reset by a double-click
  const commit = (next: number) => {
    if (next === value) return;
    state.commit(next);
    onChange?.(next);
  };

  const end = () => {
    if (!drag.current) return;
    drag.current = null;
    setDragging(false);
    backend.endGesture(id);
  };

  const handlers = {
    onPointerDown: (e: ReactPointerEvent) => {
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { x: e.clientX, y: e.clientY, value, proportion: toProportion(param, value) };
      setDragging(true);
      backend.beginGesture(id);
    },
    onPointerMove: (e: ReactPointerEvent) => {
      if (!drag.current) return;
      const next = valueAt(e, drag.current, param);
      if (next !== value) set(next);
    },
    onPointerUp: end,
    onPointerCancel: end,
  };

  const aria = {
    'aria-label': param.name,
    'aria-valuemin': param.min,
    'aria-valuemax': param.max,
    'aria-valuenow': value,
    'aria-valuetext': formatValue(param, value),
  };

  return { ...state, set, commit, dragging, handlers, aria };
}
