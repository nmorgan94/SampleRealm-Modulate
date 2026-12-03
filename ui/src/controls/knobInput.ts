import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { useParam } from '@samplerealm/modules/editor/hooks.ts';
import { formatValue, fromProportion, nudged, toProportion } from '@samplerealm/modules/editor/params.ts';
import type { ModulateBackend, ParamInfo } from '../backend.ts';
import { parseKnobValue } from '../params.ts';

const PIXELS_FOR_FULL_DRAG = 250;
// Few values are nearer each other than that
const MAX_PIXELS_PER_STEP = 10;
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

const pixelsForFullDrag = (param: ParamInfo) =>
  param.kind === 'real' ? PIXELS_FOR_FULL_DRAG : Math.min(PIXELS_FOR_FULL_DRAG, (param.max - param.min) * MAX_PIXELS_PER_STEP);

// A drag, the mouse wheel, a typed value, and a double-click or Alt+click back to the default
export function useKnobInput(backend: ModulateBackend, id: string, onChange?: (value: number) => void) {
  const state = useParam(backend, id);
  const { value, param } = state;
  const knob = useRef<HTMLDivElement>(null);
  // Where the pointer last was, and the control's position, which may be past an end
  const drag = useRef<{ x: number; y: number; proportion: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  // What the typing box opened with, while it's open
  const [openedWith, setOpenedWith] = useState<string | null>(null);
  // Scrolling not yet worth a step, and the value it has reached while its gesture is open
  const wheel = useRef<{ notches: number; value?: number; timer?: number }>({ notches: 0 });
  const [scrolling, setScrolling] = useState(false);
  const [hovered, setHovered] = useState(false);
  const { shown, hold, release, pause } = useValueShown(dragging || scrolling);
  const text = formatValue(param, value);

  const set = (next: number) => {
    state.set(next);
    onChange?.(next);
  };

  // Set at once, and shown for a moment, as a drag does
  const move = (next: number) => {
    if (next !== value) {
      state.commit(next);
      onChange?.(next);
    }
    hold();
    release();
  };

  const endDrag = () => {
    if (!drag.current) return;
    drag.current = null;
    setDragging(false);
    backend.endGesture(id);
  };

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

  return {
    value,
    param,
    text,
    knob,
    dragging,
    valueShown: shown || hovered,
    openTyping: () => {
      pause();
      setOpenedWith(text);
    },
    // For ValueInput, while it's open
    typing: openedWith === null ? null : {
      openedWith,
      onType: (typed: string) => {
        setOpenedWith(null);
        // Anything but a value leaves it as it is
        move(parseKnobValue(param, typed) ?? value);
      },
      onCancel: () => {
        setOpenedWith(null);
        release();
      },
    },
    aria: {
      'aria-label': param.name,
      'aria-valuemin': param.min,
      'aria-valuemax': param.max,
      'aria-valuenow': value,
      'aria-valuetext': text,
    },
    handlers: {
      onPointerDown: (e: ReactPointerEvent) => {
        if (e.button !== 0) return;
        endWheel();
        if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
          move(param.defaultValue);
          return;
        }
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, y: e.clientY, proportion: toProportion(param, value) };
        setDragging(true);
        backend.beginGesture(id);
      },
      // Each move from the last, so holding or letting go of the fine key doesn't jump
      onPointerMove: (e: ReactPointerEvent) => {
        const last = drag.current;
        if (!last) return;
        const moved = e.clientX - last.x - (e.clientY - last.y);
        last.proportion += (moved * (e.metaKey || e.ctrlKey ? FINE_DRAG : 1)) / pixelsForFullDrag(param);
        last.x = e.clientX;
        last.y = e.clientY;
        const next = fromProportion(param, last.proportion);
        if (next !== value) set(next);
      },
      onPointerUp: endDrag,
      onPointerCancel: endDrag,
      onDoubleClick: () => move(param.defaultValue),
      onPointerEnter: () => setHovered(true),
      onPointerLeave: () => setHovered(false),
    },
  };
}
