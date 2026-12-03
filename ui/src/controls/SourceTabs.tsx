import { useContext, useRef, type ReactNode } from 'react';
import { juceHeight } from '@samplerealm/modules/editor/fonts.ts';
import type { ModulationSource } from '../backend.ts';
import { ModulationDragContext } from './modulationControls.tsx';

const TAB_BAR_HEIGHT = 40;
const HANDLE_WIDTH = 18;
const HANDLE_DRAG_DISTANCE = 5;

export function Cross({ size = 8, thickness = 2 }: { size?: number; thickness?: number }) {
  return (
    <svg width={size} height={size} aria-hidden>
      <rect x={(size - thickness) / 2} y={0} width={thickness} height={size} fill="var(--color-accent)" />
      <rect x={0} y={(size - thickness) / 2} width={size} height={thickness} fill="var(--color-accent)" />
    </svg>
  );
}

// Tabs, whose active one's cross drags its source onto a control
export function SourceTabs({ source, names, width, active, onSelect, children }: {
  source: ModulationSource;
  names: string[];
  width: number;
  active: number;
  onSelect: (index: number) => void;
  children: ReactNode;
}) {
  const drag = useContext(ModulationDragContext);
  const pressed = useRef<{ x: number; y: number } | null>(null);
  const tabWidth = width / names.length;

  return (
    <>
      <div className="absolute inset-x-0 top-0 flex" style={{ height: TAB_BAR_HEIGHT }} role="tablist">
        {names.map((name, index) => {
          const isActive = index === active;
          return (
            <div
              key={name}
              className="relative flex cursor-pointer items-center justify-center font-bold"
              style={{ width: tabWidth, background: isActive ? 'var(--color-widget)' : 'var(--color-panel)', color: isActive ? 'var(--color-accent)' : 'var(--color-dim)', fontSize: juceHeight(14) }}
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelect(index)}
            >
              {name}
              {isActive && <div className="absolute inset-x-0 bottom-0 h-0.75 bg-accent" />}
              {isActive && (
                <div
                  className="absolute inset-y-0 right-0 flex cursor-grab touch-none items-center justify-center"
                  style={{ width: HANDLE_WIDTH }}
                  aria-label={`Drag ${name} onto a control`}
                  onClick={(e) => e.stopPropagation()}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    // Moves keep coming once the pointer leaves the handle
                    e.currentTarget.setPointerCapture(e.pointerId);
                    pressed.current = { x: e.clientX, y: e.clientY };
                  }}
                  onPointerMove={(e) => {
                    if (!pressed.current || Math.hypot(e.clientX - pressed.current.x, e.clientY - pressed.current.y) <= HANDLE_DRAG_DISTANCE) return;
                    pressed.current = null;
                    drag?.start(source, index, e);
                  }}
                  onPointerUp={() => (pressed.current = null)}
                >
                  <Cross />
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="absolute inset-x-0 bottom-0 bg-panel" style={{ top: TAB_BAR_HEIGHT }}>
        {children}
      </div>
    </>
  );
}
