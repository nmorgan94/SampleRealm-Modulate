import type { ModulateBackend } from '../backend.ts';
import { heardRange } from '../modulation.ts';
import { ValueInput } from './basics.tsx';
import { useKnobInput } from './knobInput.ts';
import { sourceText, useModulationControls, useModulationDot } from './modulationControls.tsx';

export const NUMBER_HEIGHT = 30;
const SIDE = 8;
const BORDER = 1;
const DOT_SIZE = 4;

const MINUS = '\u2212';

interface NumberBoxProps {
  backend: ModulateBackend;
  id: string;
  left: number;
  top: number;
  width: number;
  name: string;
  // Inside a box of its own
  bare?: boolean;
}

// A name and a number. Drag or scroll it, or click the name to type one
export function NumberBox({ backend, id, left, top, width, name, bare = false }: NumberBoxProps) {
  const controls = useModulationControls(backend, id);
  const { value, param, text, knob, dragging, openTyping, typing, handlers, aria } = useKnobInput(backend, id, controls.followValue);
  const { modulation } = controls;
  const range = modulation && heardRange(modulation);
  const travel = width - 2 * SIDE;

  useModulationDot(knob, modulation, DOT_SIZE, (proportion) => [SIDE + proportion * travel, NUMBER_HEIGHT - 3.5]);

  return (
    <>
      <div
        ref={knob}
        className={`absolute flex cursor-ns-resize touch-none items-center justify-between rounded-[7px] border px-2 ${bare ? '' : 'bg-well'} ${dragging ? 'border-line-strong' : `${bare ? 'border-transparent' : 'border-line'} hover:border-line-strong`}`}
        role="spinbutton"
        {...aria}
        {...controls.targetProps}
        style={{ left, top, width, height: NUMBER_HEIGHT }}
        {...handlers}
        onContextMenu={controls.onContextMenu}
      >
        <button
          type="button"
          className="cursor-text text-dim hover:text-fg"
          onPointerDown={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          onClick={openTyping}
        >
          {name}
        </button>
        <span className="text-xs font-medium">{param.min < 0 && value > 0 ? `+${text}` : text.replace('-', MINUS)}</span>

        {modulation && range && (
          <>
            <span
              {...controls.depthHandlers}
              className="absolute -top-1.75 right-1.5 cursor-ns-resize bg-widget px-1 text-[10px] leading-3 text-pale"
              title="Drag to set how far it moves"
            >
              {sourceText(modulation)}
            </span>
            <span
              className="pointer-events-none absolute bottom-0.5 h-px bg-pale/45"
              style={{ left: SIDE - BORDER + range.min * travel, width: Math.max(2, (range.max - range.min) * travel) }}
            />
          </>
        )}
      </div>
      {typing && <ValueInput {...typing} className="rounded-[7px] text-xs" style={{ left, top, width, height: NUMBER_HEIGHT }} />}
      {controls.menu}
    </>
  );
}
