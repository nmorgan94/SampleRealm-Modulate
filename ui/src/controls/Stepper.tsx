import { juceHeight } from '@samplerealm/modules/editor/fonts.ts';
import type { Rect } from '@samplerealm/modules/editor/layout.ts';
import { snap } from '@samplerealm/modules/editor/params.ts';
import type { ModulateBackend } from '../backend.ts';
import { heardRange } from '../modulation.ts';
import { at, dimmed } from './basics.tsx';
import { Badge, LiveDot, MOD_TARGET, useModulationControls } from './modulationControls.tsx';
import { useValueDrag } from './valueDrag.ts';

const STEPPER_PIXELS_PER_STEP = 3;

interface StepperProps {
  backend: ModulateBackend;
  id: string;
  bounds: Rect;
  label: string;
  showSign?: boolean;
  enabled?: boolean;
}

export function Stepper({ backend, id, bounds, label, showSign = true, enabled = true }: StepperProps) {
  const controls = useModulationControls(backend, id);
  const { value, param, commit, handlers, aria } = useValueDrag(
    backend,
    id,
    (e, start, param) => snap(param, start.value + Math.trunc((start.y - e.clientY) / STEPPER_PIXELS_PER_STEP)),
    controls.followValue
  );
  const { modulation } = controls;
  const range = modulation && heardRange(modulation);

  const badge = { left: bounds.width - 16, top: -1, width: 15, height: 9 };
  const track = { left: 4, top: 1, width: Math.max(1, badge.left - 2 - 4), height: 3 };
  const shown = Math.round(value);

  return (
    <>
      <div
        className="flex cursor-ns-resize touch-none rounded-sm border border-widget-border bg-widget font-bold"
        role="spinbutton"
        {...aria}
        {...{ [MOD_TARGET]: id }}
        style={{ ...at(bounds), ...dimmed(enabled), paddingTop: modulation ? 7 : 0 }}
        {...handlers}
        onDoubleClick={() => commit(param.defaultValue)}
        onContextMenu={controls.onContextMenu}
      >
        <span className="flex flex-1 items-center justify-center text-[#808080]" style={{ fontSize: juceHeight(10) }}>{label}</span>
        <span className="flex flex-1 items-center justify-center" style={{ fontSize: juceHeight(12) }}>{`${showSign && shown >= 0 ? '+' : ''}${shown}`}</span>
        {modulation && range && (
          <>
            <div className="absolute rounded-full bg-black/40" style={at(track)}>
              <div
                className="absolute h-full rounded-full bg-accent/50"
                style={{ left: range.min * track.width, width: Math.max(1, (range.max - range.min) * track.width) }}
              />
              <LiveDot backend={backend} modulation={modulation} size={5} place={(proportion) => [proportion * track.width, track.height / 2]}>
                <div className="absolute inset-0 rounded-full bg-accent/90" />
                <div className="absolute inset-[1.5px] rounded-full bg-white/80" />
              </LiveDot>
            </div>
            <div {...controls.badgeHandlers} className="absolute" style={{ left: 0, top: 0 }}>
              <Badge rect={badge} modulation={modulation} />
            </div>
          </>
        )}
      </div>
      {controls.menu}
    </>
  );
}
