import { createContext, useRef, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { useMenu } from '@samplerealm/modules/editor/Menu.tsx';
import { snap, toProportion } from '@samplerealm/modules/editor/params.ts';
import { sourceKey, type ModulateBackend, type Modulation, type SourceId } from '../backend.ts';
import { useModulation } from '../hooks.ts';
import { pointIn } from '../layout.ts';
import { useLiveDot } from '../LiveLayer.tsx';
import { depthOf, modulatedProportion, moveRange, resizeRange, sourceValue } from '../modulation.ts';

const MOD_DRAG_PER_PIXEL = 0.003;

export interface SourceHandling {
  // Carries a source to the control it's dropped on
  drag(source: SourceId, e: ReactPointerEvent): void;
  // Lights what a source moves. Null for none
  light(source: SourceId | null): void;
}

export const SourceContext = createContext<SourceHandling | null>(null);

export const MOD_TARGET = 'data-mod-target';

export const sourceText = ({ source, index }: SourceId) => `${source === 'lfo' ? 'l' : 'e'}${index + 1}`;

// Where the modulation is now. place gives its centre for a proportion of the control's range
export const useModulationDot = (
  element: RefObject<HTMLElement>,
  modulation: Modulation | null,
  size: number,
  place: (proportion: number) => readonly [x: number, y: number]
) => useLiveDot(element, size, (live) => modulation && place(modulatedProportion(modulation, sourceValue(live, modulation))));

// The depth drag and the Clear Assignment menu, which knobs and number boxes share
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
    targetProps: { [MOD_TARGET]: id, 'data-mod-source': modulation ? sourceKey(modulation) : undefined },
    depthHandlers: {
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
