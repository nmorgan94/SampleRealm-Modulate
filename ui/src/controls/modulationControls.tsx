import { createContext, useRef, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { juceHeight } from '@samplerealm/modules/editor/fonts.ts';
import type { Rect } from '@samplerealm/modules/editor/layout.ts';
import { useMenu } from '@samplerealm/modules/editor/Menu.tsx';
import { snap, toProportion } from '@samplerealm/modules/editor/params.ts';
import type { ModulateBackend, Modulation, ModulationSource } from '../backend.ts';
import { useLiveDraw, useModulation } from '../hooks.ts';
import { pointIn } from '../layout.ts';
import { depthOf, modulatedProportion, moveRange, resizeRange, sourceValue } from '../modulation.ts';
import { at } from './basics.tsx';

const MOD_DRAG_PER_PIXEL = 0.003;

// Dragging an LFO or envelope tab onto a control assigns it
export interface ModulationDrag {
  start(source: ModulationSource, index: number, e: ReactPointerEvent): void;
}

export const ModulationDragContext = createContext<ModulationDrag | null>(null);

export const MOD_TARGET = 'data-mod-target';

const badgeText = ({ source, index }: Modulation) => `${source === 'lfo' ? 'L' : 'E'}${index + 1}`;

export function Badge({ rect, modulation }: { rect: Rect; modulation: Modulation }) {
  return (
    <div className="flex items-center justify-center rounded-xs bg-widget text-accent" style={{ ...at(rect), fontSize: juceHeight(9) }}>
      {badgeText(modulation)}
    </div>
  );
}

// Where the modulation is now, moved as a layer. place gives its centre for a proportion of the control's range
export function LiveDot({ backend, modulation, size, children, place }: {
  backend: ModulateBackend;
  modulation: Modulation;
  size: number;
  children: ReactNode;
  place: (proportion: number) => readonly [x: number, y: number];
}) {
  const dot = useRef<HTMLDivElement>(null);

  useLiveDraw(backend, true, (live) => {
    if (!dot.current) return;
    const [x, y] = place(modulatedProportion(modulation, sourceValue(live, modulation)));
    dot.current.style.transform = `translate(${(x - size / 2).toFixed(1)}px, ${(y - size / 2).toFixed(1)}px)`;
    dot.current.style.visibility = 'visible';
  });

  return (
    <div
      ref={dot}
      className="pointer-events-none absolute top-0 left-0 flex items-center justify-center rounded-full will-change-transform"
      style={{ width: size, height: size, visibility: 'hidden' }}
    >
      {children}
    </div>
  );
}

// The badge drag and the Clear Assignment menu, which knobs and steppers share
export function useModulationControls(backend: ModulateBackend, id: string) {
  const modulation = useModulation(backend, id);
  const menu = useMenu();
  const depthDrag = useRef<{ y: number; depth: number } | null>(null);
  const param = backend.param(id);

  const clear = () => backend.setModulation(id, null);

  return {
    modulation,
    menu: menu.element,
    // Moving the value keeps the range on it
    followValue: (next: number) => {
      const current = backend.getModulation(id);
      if (current) backend.setModulation(id, moveRange(current, toProportion(param, next)));
    },
    badgeHandlers: {
      onPointerDown: (e: ReactPointerEvent) => {
        if (e.button !== 0 || !modulation) return;
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        depthDrag.current = { y: e.clientY, depth: depthOf(modulation) };
      },
      onPointerMove: (e: ReactPointerEvent) => {
        const start = depthDrag.current;
        if (!start || !modulation) return;
        const base = toProportion(param, snap(param, backend.getValue(id)));
        backend.setModulation(id, resizeRange(modulation, base, start.depth, (start.y - e.clientY) * MOD_DRAG_PER_PIXEL));
      },
      onPointerUp: () => (depthDrag.current = null),
      onPointerCancel: () => (depthDrag.current = null),
      // Only the control itself resets
      onDoubleClick: (e: ReactMouseEvent) => e.stopPropagation(),
    },
    onContextMenu: (e: ReactMouseEvent<HTMLElement>) => {
      e.preventDefault();
      if (!modulation) return;
      menu.open(e.currentTarget, [{ kind: 'item', label: 'Clear Assignment', onSelect: clear }], pointIn(e.currentTarget, e.currentTarget.offsetWidth, e.clientX, e.clientY));
    },
  };
}
