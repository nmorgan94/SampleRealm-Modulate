import { useMemo } from 'react';
import type { ModulateBackend } from './backend.ts';
import { at, Label, PanelBox } from './controls/basics.tsx';
import { ChoiceBox } from './controls/ComboBox.tsx';
import { Knob } from './controls/Knob.tsx';
import { Toggle } from './controls/Toggle.tsx';
import type { Rect } from '@samplerealm/modules/editor/layout.ts';
import { curvePath } from './curveDisplay.tsx';
import { FilterMode, filterMagnitude } from './filterResponse.ts';
import { juceHeight } from '@samplerealm/modules/editor/fonts.ts';
import { useParam } from '@samplerealm/modules/editor/hooks.ts';
import { clamp01 } from '@samplerealm/modules/editor/params.ts';
import { useHeard } from './hooks.ts';
import { LABEL_HEIGHT } from './layout.ts';

// Only the curve's shape, so any rate will do
const DISPLAY_SAMPLE_RATE = 48000;
const RESOLUTION = 200;

function ResponseDisplay({ backend, bounds, enabled }: { backend: ModulateBackend; bounds: Rect; enabled: boolean }) {
  const mode = Math.round(useParam(backend, 'filter_mode').value);
  const slope = Math.round(useParam(backend, 'filter_slope').value);
  const cutoff = useHeard(backend, 'filter_cutoff');
  const resonance = useHeard(backend, 'filter_resonance');
  const { width, height } = bounds;

  const curve = useMemo(
    () =>
      curvePath(RESOLUTION, width, height, (x) => {
        const magnitude = filterMagnitude(mode, slope, cutoff, resonance, 20 * Math.pow(1000, x), DISPLAY_SAMPLE_RATE);
        const db = 20 * Math.log10(Math.max(magnitude, 0.00001));
        return clamp01((db + 60) / 80);
      }),
    [mode, slope, cutoff, resonance, width, height]
  );
  const colour = enabled ? 'var(--color-accent)' : 'var(--color-dim)';
  const labelColour = enabled ? 'var(--color-dim)' : 'var(--color-widget-border)';

  return (
    <div style={at(bounds)}>
      <svg className="absolute inset-0 will-change-transform" width={width} height={height} aria-hidden>
        <rect width={width} height={height} rx={4} fill="var(--color-display)" />
        <path d={`${curve} L ${width} ${height} L 0 ${height} Z`} fill={colour} fillOpacity={0.2} />
        <path d={curve} stroke={colour} strokeWidth={2} fill="none" />
      </svg>
      <div className="absolute inset-x-0 bottom-0 flex h-3 justify-between leading-3" style={{ color: labelColour, fontSize: juceHeight(10) }}>
        <span>20</span>
        <span>1k</span>
        <span>20k</span>
      </div>
    </div>
  );
}

export function FilterPanel({ backend, bounds }: { backend: ModulateBackend; bounds: Rect }) {
  const enabled = useParam(backend, 'filter_enable').value >= 0.5;
  const mode = Math.round(useParam(backend, 'filter_mode').value);
  // A notch has no skirt to steepen
  const slopeUsable = enabled && mode !== FilterMode.Notch;

  const knob = (id: string, text: string, left: number) => (
    <Knob
      backend={backend}
      id={id}
      bounds={{ left, top: 190, width: 70, height: LABEL_HEIGHT + 40 }}
      label={{ text }}
      modulatable
      enabled={enabled}
    />
  );

  return (
    <PanelBox bounds={bounds}>
      <Toggle backend={backend} id="filter_enable" bounds={{ left: 10, top: 10, width: 30, height: 30 }} />
      <Label bounds={{ left: 50, top: 10, width: 80, height: 30 }} text="FILTER" bold size={16} align="left" enabled={enabled} />

      <Label bounds={{ left: 10, top: 45, width: 50, height: 25 }} text="Mode" align="left" enabled={enabled} />
      <ChoiceBox backend={backend} id="filter_mode" bounds={{ left: 60, top: 45, width: 110, height: 25 }} enabled={enabled} />
      <ChoiceBox backend={backend} id="filter_slope" bounds={{ left: 175, top: 45, width: 75, height: 25 }} enabled={slopeUsable} />

      <ResponseDisplay backend={backend} bounds={{ left: 10, top: 80, width: 240, height: 100 }} enabled={enabled} />

      {knob('drive', 'Drive', 15)}
      {knob('filter_cutoff', 'Cutoff', 95)}
      {knob('filter_resonance', 'Resonance', 175)}
    </PanelBox>
  );
}
