// The sound as a surface: its wave now along the front edge, and the last three seconds of it behind
import { memo, useEffect, useMemo, useReducer } from 'react';
import { useStillUi } from '@samplerealm/modules/editor/motion.ts';
import { rangeFromProportion, toProportion } from '@samplerealm/modules/editor/params.ts';
import { ShaderCanvas, type OnChange, type Uniforms } from '@samplerealm/modules/editor/ShaderCanvas.tsx';
import { subscribeAll, type Live, type ModulateBackend } from '../backend.ts';
import { EDITOR_WIDTH, WAKE_HEIGHT } from '../layout.ts';
import { heardProportion } from '../modulation.ts';
import { HISTORY_ROWS, ROW_LENGTH, wakeHistory } from './history.ts';
import { WAKE_FRAGMENT, wakeMesh } from './shaders.ts';
import { WAVE_POINTS, waveOf } from './wave.ts';

const MESH = wakeMesh(EDITOR_WIDTH, WAKE_HEIGHT);

const OSCILLATORS = [1, 2, 3].map((n) => ({
  enable: `osc${n}_enable`,
  a: `osc${n}_waveform`,
  b: `osc${n}_waveform_b`,
  morph: `osc${n}_morph`,
  gain: `osc${n}_gain`,
}));
const FILTER = { enable: 'filter_enable', mode: 'filter_mode', slope: 'filter_slope', cutoff: 'filter_cutoff', resonance: 'filter_resonance' };
const IDS = [...OSCILLATORS, FILTER].flatMap((ids) => Object.values(ids));

// In silence the wave stays, lower and darker
const SILENT_HEIGHT = 0.4;
// How loud a note is before the picture shows all its modulation, so the end of one doesn't jump
const MODULATED_LEVEL = 0.12;
// How it looks while the UI keeps still
const STILL_LEVEL = 0.5;

const MAX_SECONDS = 0.1;
const FIRST_SECONDS = 1 / 30;

// Envelope 1 is the volume
const levelOf = (live: Live | null) => live?.envelopeLevel[0] ?? 0;

function drawRow(backend: ModulateBackend, live: Live | null, level: number, row: Float32Array) {
  const isOn = (id: string) => backend.getValue(id) >= 0.5;
  const choice = (id: string) => Math.round(backend.getValue(id));
  const modulated = Math.min(1, levelOf(live) / MODULATED_LEVEL);

  const heard = (id: string) => {
    const param = backend.param(id);
    const base = toProportion(param, backend.getValue(id));
    return rangeFromProportion(param, base + modulated * (heardProportion(backend, id, live) - base));
  };

  const wave = waveOf({
    oscillators: OSCILLATORS.filter(({ enable }) => isOn(enable)).map(({ a, b, morph, gain }) => ({
      a: choice(a),
      b: choice(b),
      morph: heard(morph),
      gain: heard(gain),
    })),
    filter: isOn(FILTER.enable)
      ? { mode: choice(FILTER.mode), slope: choice(FILTER.slope), cutoff: heard(FILTER.cutoff), resonance: heard(FILTER.resonance) }
      : null,
  });

  const height = SILENT_HEIGHT + (1 - SILENT_HEIGHT) * Math.sqrt(level);
  wave.forEach((value, i) => {
    row[i * 2] = value * height;
    row[i * 2 + 1] = level;
  });
}

function createWake(backend: ModulateBackend) {
  let live: Live | null = null;
  let shown = false;
  let moving = false;
  let steppedAt = 0;
  const history = wakeHistory((row) => drawRow(backend, live, levelOf(live), row));

  const uniforms = (): Uniforms | null => {
    const now = performance.now();
    const seconds = moving ? Math.min(MAX_SECONDS, (now - steppedAt) / 1000) : FIRST_SECONDS;
    steppedAt = now;
    moving = history.advance(seconds);
    if (!moving && shown) return null;

    shown = true;
    return { history: { width: WAVE_POINTS, height: HISTORY_ROWS, data: history.data }, head: history.head(), part: history.part() };
  };

  const onChange: OnChange = (listener) => {
    const stops = [
      subscribeAll(backend, IDS, listener),
      backend.onModulation(listener),
      // An LFO may run on in silence, unseen
      backend.onLive((next) => {
        const sounding = levelOf(next) > 0 || levelOf(live) > 0;
        live = next;
        if (sounding) listener();
      }),
    ];
    return () => stops.forEach((stop) => stop());
  };

  return { uniforms, onChange };
}

function stillUniforms(backend: ModulateBackend): Uniforms {
  const data = new Float32Array(ROW_LENGTH);
  drawRow(backend, null, STILL_LEVEL, data);
  return { history: { width: WAVE_POINTS, height: 1, data }, head: 0, part: 0 };
}

export const WakePicture = memo(function WakePicture({ backend }: { backend: ModulateBackend }) {
  const wake = useMemo(() => createWake(backend), [backend]);
  const still = useStillUi();
  const [, redraw] = useReducer((changes: number) => changes + 1, 0);

  useEffect(() => (still ? subscribeAll(backend, IDS, redraw) : undefined), [backend, still]);

  return (
    <ShaderCanvas
      className="absolute top-0 left-0"
      width={EDITOR_WIDTH}
      height={WAKE_HEIGHT}
      mesh={MESH}
      fragment={WAKE_FRAGMENT}
      uniforms={wake.uniforms}
      onChange={wake.onChange}
      restingUniforms={still ? stillUniforms(backend) : {}}
    />
  );
});
