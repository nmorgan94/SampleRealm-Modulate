import { useParam } from '@samplerealm/modules/editor/hooks.ts';
import type { Rect } from '@samplerealm/modules/editor/layout.ts';
import type { ModulateBackend } from './backend.ts';
import { Panel, Switched } from './controls/basics.tsx';
import { Choice } from './controls/Choice.tsx';
import { Knob } from './controls/Knob.tsx';
import { Toggle } from './controls/Toggle.tsx';
import { FILL_ALPHA, GRID_ALPHA, LINE_WIDTH, traceCurve } from './curveDisplay.tsx';
import { filterGain, FilterMode } from './filterResponse.ts';
import { HeardDisplay, type Colours } from './LiveLayer.tsx';

// Only the curve's shape, so any rate will do
const DISPLAY_SAMPLE_RATE = 48000;
const RESPONSE = { left: 14, top: 40, width: 176, height: 80 };
const STEPS = 120;
const ZERO_DB_Y = 34;
const PIXELS_PER_DB = 1.35;
const MIN_DB = -70;
const DECADES = [100, 1000, 10000].map((hz) => Math.log10(hz / 20) / 3);

const RESPONSE_IDS = ['filter_mode', 'filter_slope', 'filter_cutoff', 'filter_resonance'];

const drawResponse = (context: CanvasRenderingContext2D, values: number[], { accent, fg }: Colours) => {
  const { width, height } = RESPONSE;
  const [mode, slope, cutoff, resonance] = values as [number, number, number, number];
  const gainAt = filterGain(Math.round(mode), Math.round(slope), cutoff, resonance, DISPLAY_SAMPLE_RATE);
  const alpha = context.globalAlpha;

  context.beginPath();
  context.rect(0, 0, width, height);
  context.clip();

  context.fillStyle = fg;
  context.globalAlpha = alpha * GRID_ALPHA;
  for (const x of DECADES) context.fillRect(Math.round(x * width), 0, 1, height);
  context.fillRect(0, height - 1, width, 1);

  context.beginPath();
  traceCurve(context, STEPS, width, (x) => Math.max(3, ZERO_DB_Y - Math.max(MIN_DB, 20 * Math.log10(gainAt(20 * 1000 ** x))) * PIXELS_PER_DB));
  context.strokeStyle = context.fillStyle = accent;
  context.lineJoin = 'round';
  context.globalAlpha = alpha;
  context.lineWidth = LINE_WIDTH;
  context.stroke();

  context.lineTo(width, height);
  context.lineTo(0, height);
  context.globalAlpha = alpha * FILL_ALPHA;
  context.fill();
};

export function FilterPanel({ backend, bounds }: { backend: ModulateBackend; bounds: Rect }) {
  const enabled = useParam(backend, 'filter_enable').value >= 0.5;
  const mode = Math.round(useParam(backend, 'filter_mode').value);

  return (
    <Panel bounds={bounds}>
      <Switched on={enabled}>
        <Choice backend={backend} id="filter_mode" place={{ right: 82, top: 10 }} />
        {/* A notch has no skirt to steepen */}
        <Choice backend={backend} id="filter_slope" place={{ right: 13, top: 10 }} enabled={mode !== FilterMode.Notch} />
        <HeardDisplay backend={backend} ids={RESPONSE_IDS} bounds={RESPONSE} draw={drawResponse} />
        <Knob backend={backend} id="drive" x={232} y={56} size={36} name="drive" modulatable />
        <Knob backend={backend} id="filter_cutoff" x={302} y={46} size={46} name="cutoff" modulatable />
        <Knob backend={backend} id="filter_resonance" x={374} y={56} size={36} name="resonance" modulatable />
      </Switched>
      <Toggle backend={backend} id="filter_enable" text="filter" left={14} top={10} />
    </Panel>
  );
}
