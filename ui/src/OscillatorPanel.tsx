import type { Rect } from '@samplerealm/modules/editor/layout.ts';
import { useParam } from '@samplerealm/modules/editor/hooks.ts';
import type { ModulateBackend } from './backend.ts';
import { Panel, Switched } from './controls/basics.tsx';
import { Choice } from './controls/Choice.tsx';
import { Knob } from './controls/Knob.tsx';
import { NumberBox } from './controls/NumberBox.tsx';
import { Toggle } from './controls/Toggle.tsx';
import { curvePath, LINE_WIDTH, traceCurve } from './curveDisplay.tsx';
import { HeardDisplay, type Colours } from './LiveLayer.tsx';
import { generateWavetable, perWaveform } from './waveforms.ts';

const WAVE = { left: 14, top: 32, width: 230, height: 42 };
const WAVE_HEIGHT = 17;
// How much the two waves it morphs between show behind it
const ENDS_ALPHA = 0.16;
const CHOICE_WIDTH = 112;

// A point for each pixel is plenty
const tableOf = perWaveform((waveform) => generateWavetable(waveform, WAVE.width));
const pointAt = (x: number) => Math.round(x * (WAVE.width - 1));

const pathOf = perWaveform((waveform) => {
  const table = tableOf(waveform);
  return curvePath(WAVE.width - 1, WAVE.width, WAVE.height, (x) => 0.5 + (table[pointAt(x)]! * WAVE_HEIGHT) / WAVE.height);
});

// The morph is only given where the two waves differ
const drawWaveform = (context: CanvasRenderingContext2D, [a, b, morph = 0]: number[], { accent }: Colours) => {
  const [from, to] = [tableOf(Math.round(a!)), tableOf(Math.round(b!))];
  context.strokeStyle = accent;
  context.lineJoin = 'round';
  context.lineWidth = LINE_WIDTH;
  context.beginPath();
  traceCurve(context, WAVE.width - 1, WAVE.width, (x) => {
    const i = pointAt(x);
    return WAVE.height / 2 - (from[i]! + morph * (to[i]! - from[i]!)) * WAVE_HEIGHT;
  });
  context.stroke();
};

export function OscillatorPanel({ backend, index, bounds }: { backend: ModulateBackend; index: number; bounds: Rect }) {
  const id = (name: string) => `osc${index + 1}_${name}`;
  const enabled = useParam(backend, id('enable')).value >= 0.5;
  const ends = [useParam(backend, id('waveform')).value, useParam(backend, id('waveform_b')).value];
  const morphs = ends[0] !== ends[1];

  return (
    <Panel bounds={bounds}>
      <Switched on={enabled}>
        <HeardDisplay backend={backend} ids={[id('waveform'), id('waveform_b'), ...(morphs ? [id('morph')] : [])]} bounds={WAVE} draw={drawWaveform}>
          {morphs && (
            <svg className="block overflow-visible" width={WAVE.width} height={WAVE.height} aria-hidden>
              <path d={ends.map(pathOf).join(' ')} stroke="var(--color-accent)" strokeOpacity={ENDS_ALPHA} strokeLinejoin="round" fill="none" />
            </svg>
          )}
        </HeardDisplay>
        <Choice backend={backend} id={id('waveform')} place={{ left: WAVE.left, top: 78, maxWidth: CHOICE_WIDTH }} />
        <Choice backend={backend} id={id('waveform_b')} place={{ right: bounds.width - WAVE.left - WAVE.width, top: 78, maxWidth: CHOICE_WIDTH }} />
        <NumberBox backend={backend} id={id('pitch')} left={266} top={20} width={94} name="semi" />
        <NumberBox backend={backend} id={id('fine')} left={266} top={56} width={94} name="fine" />
        <Knob backend={backend} id={id('morph')} x={406} y={22} size={38} name="morph" modulatable />
        <Knob backend={backend} id={id('gain')} x={468} y={22} size={38} name="level" modulatable />
      </Switched>
      <Toggle backend={backend} id={id('enable')} text={`osc ${index + 1}`} left={14} top={9} />
    </Panel>
  );
}
