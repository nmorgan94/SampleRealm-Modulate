import { arcPath, pointAt, rotaryAngle } from '@samplerealm/modules/editor/LabeledSlider.tsx';
import { useSpring } from '@samplerealm/modules/editor/motion.ts';
import { toProportion } from '@samplerealm/modules/editor/params.ts';
import type { ModulateBackend } from '../backend.ts';
import { heardRange } from '../modulation.ts';
import { ValueInput } from './basics.tsx';
import { useKnobInput } from './knobInput.ts';
import { sourceText, useModulationControls, useModulationDot } from './modulationControls.tsx';

const RANGE_GAP = 4;
const RANGE_GRIP = 9;
const DOT_SIZE = 5;
const LABEL_WIDTH = 72;
const LABEL_HEIGHT = 16;

function KnobGraphic({ size, proportion, immediate, shortPointer }: { size: number; proportion: number; immediate: boolean; shortPointer: boolean }) {
  const angle = rotaryAngle(useSpring(proportion, { immediate }));
  const centre = size / 2;
  const radius = centre - 1;
  const [fromX, fromY] = pointAt(centre, centre, radius - (shortPointer ? 5.5 : 8), angle);
  const [toX, toY] = pointAt(centre, centre, radius - 2.5, angle);

  return (
    <>
      <path d={arcPath(centre, centre, radius, rotaryAngle(0), rotaryAngle(1))} stroke="var(--color-fg)" strokeOpacity={0.2} strokeWidth={1.25} fill="none" />
      {angle > rotaryAngle(0) + 0.01 && (
        <path d={arcPath(centre, centre, radius, rotaryAngle(0), angle)} stroke="var(--color-accent)" strokeWidth={1.75} strokeLinecap="round" fill="none" />
      )}
      <path d={`M ${fromX} ${fromY} L ${toX} ${toY}`} stroke="var(--color-fg)" strokeWidth={1.5} strokeLinecap="round" />
    </>
  );
}

interface KnobProps {
  backend: ModulateBackend;
  id: string;
  // Its middle, and its top
  x: number;
  y: number;
  size: number;
  // Shown below, or to its left. Pointing at the knob shows the value instead
  name: string;
  nameOnLeft?: boolean;
  modulatable?: boolean;
}

export function Knob({ backend, id, x, y, size, name, nameOnLeft = false, modulatable = false }: KnobProps) {
  const modulationControls = useModulationControls(backend, id);
  const controls = modulatable ? modulationControls : null;
  const { value, param, text, knob, dragging, valueShown, openTyping, typing, handlers, aria } = useKnobInput(backend, id, controls?.followValue);
  const modulation = controls?.modulation ?? null;
  const range = modulation && heardRange(modulation);
  const centre = size / 2;
  const rangeRadius = centre - 1 + RANGE_GAP;

  useModulationDot(knob, modulation, DOT_SIZE, (proportion) => pointAt(centre, centre, rangeRadius, rotaryAngle(proportion)));

  const label = nameOnLeft
    ? { left: x - centre - 10 - LABEL_WIDTH, top: y + centre - LABEL_HEIGHT / 2, width: LABEL_WIDTH, height: LABEL_HEIGHT }
    : { left: x - LABEL_WIDTH / 2, top: y + size + 3, width: LABEL_WIDTH, height: LABEL_HEIGHT };

  return (
    <>
      <div
        ref={knob}
        className="absolute cursor-ns-resize touch-none"
        role="slider"
        {...aria}
        {...controls?.targetProps}
        style={{ left: x - centre, top: y, width: size, height: size }}
        {...handlers}
        onContextMenu={controls?.onContextMenu}
      >
        <svg className="absolute inset-0 overflow-visible" width={size} height={size} aria-hidden>
          <KnobGraphic size={size} proportion={toProportion(param, value)} immediate={dragging} shortPointer={modulation !== null} />
          {range && range.max > range.min && (
            <path d={arcPath(centre, centre, rangeRadius, rotaryAngle(range.min), rotaryAngle(range.max))} stroke="var(--color-pale)" strokeOpacity={0.4} strokeWidth={1.25} fill="none" />
          )}
          {modulation && controls && (
            <path
              {...controls.depthHandlers}
              d={arcPath(centre, centre, rangeRadius + 1, rotaryAngle(0), rotaryAngle(1))}
              stroke="transparent"
              strokeWidth={RANGE_GRIP}
              fill="none"
              pointerEvents="stroke"
            >
              <title>Drag to set how far it moves</title>
            </path>
          )}
        </svg>
        {modulation && <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[10px] text-pale/75">{sourceText(modulation)}</span>}
      </div>
      {typing ? (
        <ValueInput {...typing} className="rounded-sm" style={label} />
      ) : (
        <button
          type="button"
          className={`absolute flex cursor-text items-center whitespace-nowrap ${nameOnLeft ? 'justify-end' : 'justify-center'} ${valueShown ? 'text-fg' : 'text-dim hover:text-fg'}`}
          style={label}
          onClick={openTyping}
        >
          {valueShown ? text : name}
        </button>
      )}
      {controls?.menu}
    </>
  );
}
