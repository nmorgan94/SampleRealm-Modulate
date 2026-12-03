import { useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { FittedText } from '@samplerealm/modules/editor/controls.tsx';
import { areaInEditor, useEditorRoot } from '@samplerealm/modules/editor/editorRoot.ts';
import { juceHeight } from '@samplerealm/modules/editor/fonts.ts';
import { arcPath, pointAt, rotaryAngle } from '@samplerealm/modules/editor/LabeledSlider.tsx';
import type { Rect } from '@samplerealm/modules/editor/layout.ts';
import { useSpring } from '@samplerealm/modules/editor/motion.ts';
import { formatValue, toProportion } from '@samplerealm/modules/editor/params.ts';
import type { ModulateBackend } from '../backend.ts';
import { bubbleAt } from '../bubble.ts';
import { layOutBelowLabel } from '../layout.ts';
import { heardRange } from '../modulation.ts';
import { parseKnobValue } from '../params.ts';
import { at, dimmed, LABEL_INSET } from './basics.tsx';
import { useKnobInput } from './knobInput.ts';
import { Badge, LiveDot, MOD_TARGET, useModulationControls } from './modulationControls.tsx';

// A little shorter than rotaryAngle's, which the modulation's arc uses
const DRAWN_START = 1.25 * Math.PI;
const DRAWN_END = 2.75 * Math.PI;

function KnobGraphic({ size, proportion, enabled }: { size: number; proportion: number; enabled: boolean }) {
  const centre = size / 2;
  const radius = size / 2;
  const arcRadius = radius - 5;
  const angle = DRAWN_START + proportion * (DRAWN_END - DRAWN_START);
  const notch = { width: 2.5, length: radius * 0.3, distance: radius * 0.55 };

  return (
    <>
      <circle cx={centre} cy={centre} r={radius - 2} fill="var(--color-widget)" />
      <path d={arcPath(centre, centre, arcRadius, DRAWN_START, DRAWN_END)} stroke="var(--color-widget-border)" strokeWidth={3} strokeLinecap="round" fill="none" />
      {proportion > 0 && (
        <path d={arcPath(centre, centre, arcRadius, DRAWN_START, angle)} stroke={enabled ? 'var(--color-accent)' : 'var(--color-dim)'} strokeWidth={3} strokeLinecap="round" fill="none" />
      )}
      <rect
        x={centre - notch.width / 2}
        y={centre - notch.distance}
        width={notch.width}
        height={notch.length}
        rx={1}
        fill={enabled ? 'var(--color-fg)' : '#888888'}
        transform={`rotate(${(angle * 180) / Math.PI} ${centre} ${centre})`}
      />
    </>
  );
}

const INPUT_CLASS = 'border border-input-outline bg-input text-fg outline-none selection:bg-input-highlight focus:border-input-focus';

const LABEL_STYLE: CSSProperties = { fontSize: juceHeight(15), lineHeight: 1 };

function Bubble({ target, text }: { target: RefObject<HTMLElement | null>; text: string }) {
  const root = useEditorRoot();
  const box = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    if (root && target.current && box.current) setPosition(bubbleAt(areaInEditor(target.current, root), box.current.offsetWidth, box.current.offsetHeight));
  }, [root, target, text]);

  if (!root) return null;

  return createPortal(
    <div
      ref={box}
      className="pointer-events-none absolute z-30 rounded-xs border border-accent bg-widget px-1.5 py-0.5 whitespace-nowrap text-accent"
      style={{ ...(position ?? { visibility: 'hidden' }), fontSize: juceHeight(12) }}
    >
      {text}
    </div>,
    root
  );
}

interface KnobLabelProps {
  bounds: Rect;
  text: string;
  colour?: string;
  valueText: string;
  valueShown: boolean;
  enabled: boolean;
  onEdit: () => void;
  onType: (typed: string) => void;
  onCancel: () => void;
}

// The name, or the value while the knob moves and a moment after. Click it to type a value
function KnobLabel({ bounds, text, colour, valueText, valueShown, enabled, onEdit, onType, onCancel }: KnobLabelProps) {
  // What the typing box opened with, while it's open
  const [openedWith, setOpenedWith] = useState<string | null>(null);
  const style = { ...at(bounds), ...LABEL_STYLE, color: colour, ...dimmed(enabled) };

  if (openedWith !== null)
    return (
      <input
        className={`${INPUT_CLASS} text-center`}
        style={style}
        autoFocus
        defaultValue={openedWith}
        onFocus={(e) => e.currentTarget.select()}
        onBlur={(e) => {
          setOpenedWith(null);
          if (e.currentTarget.value === openedWith) onCancel();
          else onType(e.currentTarget.value);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') e.currentTarget.value = openedWith;
          if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur();
        }}
      />
    );

  return (
    <button
      type="button"
      className="flex cursor-text items-center justify-center"
      style={style}
      disabled={!enabled}
      onClick={() => {
        onEdit();
        setOpenedWith(valueText);
      }}
    >
      <FittedText text={valueShown ? valueText : text} width={bounds.width - 2 * LABEL_INSET} centred />
    </button>
  );
}

interface KnobProps {
  backend: ModulateBackend;
  id: string;
  // With a label, the label's and the knob's together
  bounds: Rect;
  // Shows the value while the knob turns. Without one, a bubble does
  label?: { text: string; colour?: string };
  modulatable?: boolean;
  enabled?: boolean;
}

export function Knob({ backend, id, bounds: area, label, modulatable = false, enabled = true }: KnobProps) {
  const modulationControls = useModulationControls(backend, id);
  const controls = modulatable ? modulationControls : null;
  const { value, param, knob, dragging, moving, valueShown, pause, release, move, handlers, aria } = useKnobInput(backend, id, controls?.followValue);
  const modulation = controls?.modulation ?? null;
  const range = modulation && heardRange(modulation);
  const drawnProportion = useSpring(toProportion(param, value), { immediate: dragging });
  const labelled = label && { ...label, ...layOutBelowLabel(area) };
  const bounds = labelled?.control ?? area;

  // Anything but a value leaves it as it is
  const type = (typed: string) => move(parseKnobValue(param, typed) ?? value);

  const size = Math.min(bounds.width, bounds.height);
  const centre = size / 2;
  const trackWidth = (size / 2) * 0.15;
  const arcRadius = size / 2 - trackWidth / 2;
  const badge = { left: size - 18, top: 2, width: 16, height: 12 };

  return (
    <>
      {labelled && (
        <KnobLabel
          bounds={labelled.label}
          text={labelled.text}
          colour={labelled.colour}
          valueText={aria['aria-valuetext']}
          valueShown={valueShown}
          enabled={enabled}
          onEdit={pause}
          onType={type}
          onCancel={release}
        />
      )}
      <div
        ref={knob}
        className="cursor-ns-resize touch-none"
        role="slider"
        {...aria}
        {...{ [MOD_TARGET]: modulatable ? id : undefined }}
        style={{ ...at(bounds), ...dimmed(enabled) }}
        {...handlers}
        onContextMenu={controls?.onContextMenu}
      >
        <svg className="absolute" style={{ left: (bounds.width - size) / 2, top: (bounds.height - size) / 2 }} width={size} height={size} aria-hidden>
          <KnobGraphic size={size} proportion={drawnProportion} enabled={enabled} />
          {range && range.max > range.min && (
            <path
              d={arcPath(centre, centre, arcRadius, rotaryAngle(range.min), rotaryAngle(range.max))}
              stroke="var(--color-accent)"
              strokeOpacity={0.5}
              strokeWidth={trackWidth}
              strokeLinecap="round"
              fill="none"
            />
          )}
        </svg>
        {modulation && controls && (
          <div className="absolute" style={{ left: (bounds.width - size) / 2, top: (bounds.height - size) / 2 }}>
            <LiveDot backend={backend} modulation={modulation} size={6} place={(proportion) => pointAt(centre, centre, arcRadius, rotaryAngle(proportion))}>
              <div className="absolute inset-0 rounded-full bg-accent/70" />
              <div className="absolute inset-[1.5px] rounded-full bg-fg/80" />
            </LiveDot>
            <div {...controls.badgeHandlers} className="cursor-ns-resize">
              <Badge rect={badge} modulation={modulation} />
            </div>
          </div>
        )}
        {!label && moving && <Bubble target={knob} text={formatValue(param, value)} />}
      </div>
      {controls?.menu}
    </>
  );
}
