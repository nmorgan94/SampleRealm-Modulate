import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { fromProportion, nudged, toProportion } from '@samplerealm/modules/editor/params.ts';
import type { ModulateBackend, ParamInfo } from '../backend.ts';
import { useValueDrag, type Drag } from './valueDrag.ts';

const PIXELS_FOR_FULL_DRAG = 250;
// With Cmd or Ctrl held, a drag moves the knob this much of its usual distance
const FINE_DRAG = 0.1;

// The mouse wheel moves this much of the travel for a notch, which is about this many pixels of scrolling
const WHEEL_PROPORTION = 0.15;
const WHEEL_NOTCH_PIXELS = 100;
const WHEEL_NOTCH_LINES = 3;
// Scrolling this long after the last is another gesture
const WHEEL_QUIET_MS = 250;

// How long the value stays after a move, before the name comes back
const NAME_DELAY_MS = 600;

// Whether a knob's label shows the value: while the knob moves, and a moment after
function useValueShown(moving: boolean) {
  const [held, setHeld] = useState(false);
  const nameTimer = useRef<number>();

  const hold = () => {
    clearTimeout(nameTimer.current);
    setHeld(true);
  };

  const release = () => {
    clearTimeout(nameTimer.current);
    nameTimer.current = window.setTimeout(() => setHeld(false), NAME_DELAY_MS);
  };

  useEffect(() => {
    if (moving) hold();
    else if (held) release();
  }, [moving]);

  useEffect(() => () => clearTimeout(nameTimer.current), []);

  // While a value is typed
  const pause = () => clearTimeout(nameTimer.current);

  return { shown: moving || held, hold, release, pause };
}

// Each move from the last, so holding or letting go of the fine key doesn't jump
const rotaryValueAt = (e: ReactPointerEvent, drag: Drag, param: ParamInfo) => {
  const moved = e.clientX - drag.x - (e.clientY - drag.y);
  drag.proportion += (moved * (e.metaKey || e.ctrlKey ? FINE_DRAG : 1)) / PIXELS_FOR_FULL_DRAG;
  drag.x = e.clientX;
  drag.y = e.clientY;
  return fromProportion(param, drag.proportion);
};

// A drag, the mouse wheel, and a double-click or Alt+click back to the default
export function useKnobInput(backend: ModulateBackend, id: string, onChange?: (value: number) => void) {
  const state = useValueDrag(backend, id, rotaryValueAt, onChange);
  const { value, set, param, commit, dragging, handlers } = state;
  const knob = useRef<HTMLDivElement>(null);
  // Scrolling not yet worth a step, and the value it has reached while its gesture is open
  const wheel = useRef<{ notches: number; value?: number; timer?: number }>({ notches: 0 });
  const [scrolling, setScrolling] = useState(false);
  const { shown: valueShown, hold, release, pause } = useValueShown(dragging || scrolling);

  const endWheel = () => {
    const { timer, value: reached } = wheel.current;
    clearTimeout(timer);
    wheel.current = { notches: 0 };
    if (reached === undefined) return;
    backend.endGesture(id);
    setScrolling(false);
  };

  // A trackpad sends many small scrolls: they add up until they're worth a step, and all of them are one gesture
  const onWheel = useRef<(e: WheelEvent) => void>();
  onWheel.current = (e) => {
    e.preventDefault();
    if (dragging) return;

    const scroll = wheel.current;
    scroll.notches -= e.deltaY / (e.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? WHEEL_NOTCH_PIXELS : WHEEL_NOTCH_LINES);
    clearTimeout(scroll.timer);
    scroll.timer = window.setTimeout(endWheel, WHEEL_QUIET_MS);

    const from = scroll.value ?? value;
    const travel = scroll.notches * WHEEL_PROPORTION;
    // A whole notch moves a step at least
    const next = Math.abs(scroll.notches) >= 1 ? nudged(param, from, travel) : fromProportion(param, toProportion(param, from) + travel);
    if (next === from) {
      // Nothing adds up past an end, so scrolling back moves at once
      if (from === fromProportion(param, travel > 0 ? 1 : 0)) scroll.notches = 0;
      return;
    }

    if (scroll.value === undefined) {
      backend.beginGesture(id);
      setScrolling(true);
    }
    scroll.value = next;
    scroll.notches = 0;
    set(next);
  };

  // React's own wheel listener is passive, so the page around the editor would scroll too
  useEffect(() => {
    const element = knob.current;
    const listener = (e: WheelEvent) => onWheel.current?.(e);
    element?.addEventListener('wheel', listener, { passive: false });
    return () => element?.removeEventListener('wheel', listener);
  }, []);

  useEffect(
    () => () => {
      clearTimeout(wheel.current.timer);
      if (wheel.current.value !== undefined) backend.endGesture(id);
    },
    [backend, id]
  );

  // Shows the value for a moment, as a drag does
  const move = (next: number) => {
    if (next !== value) commit(next);
    hold();
    release();
  };

  return {
    ...state,
    knob,
    moving: dragging || scrolling,
    valueShown,
    pause,
    release,
    move,
    handlers: {
      ...handlers,
      onPointerDown: (e: ReactPointerEvent) => {
        if (e.button !== 0) return;
        endWheel();
        if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) move(param.defaultValue);
        else handlers.onPointerDown(e);
      },
      onDoubleClick: () => move(param.defaultValue),
    },
  };
}
