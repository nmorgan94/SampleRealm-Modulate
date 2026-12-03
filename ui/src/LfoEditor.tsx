import { useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { useParam } from '@samplerealm/modules/editor/hooks.ts';
import type { Rect } from '@samplerealm/modules/editor/layout.ts';
import { clamp01 } from '@samplerealm/modules/editor/params.ts';
import { MAX_CURVE_POINTS, type ModulateBackend, type Point } from './backend.ts';
import { Choice, MenuWord } from './controls/Choice.tsx';
import { Knob } from './controls/Knob.tsx';
import { Toggle } from './controls/Toggle.tsx';
import { ControlPoint, CurveGrid, curvePath, CurveShape, nearestPoint, RIDING_DOT } from './curveDisplay.tsx';
import { evaluate, pointsOrDefault, SHAPES } from './curves.ts';
import { useCurve } from './hooks.ts';
import { pointIn } from './layout.ts';
import { useLiveDot } from './LiveLayer.tsx';

const MIN_GAP = 0.01;
const PIXELS_PER_STEP = 2;

export function useLfoPath(backend: ModulateBackend, lfo: number, width: number, height: number) {
  const stored = useCurve(backend, lfo);
  const tension = useParam(backend, `lfo${lfo + 1}_tension`).value;
  const points = pointsOrDefault(stored);
  const path = useMemo(() => curvePath(width / PIXELS_PER_STEP, width, height, (x) => evaluate(points, tension, x)), [points, tension, width, height]);
  return { points, path };
}

function CurveEditor({ backend, lfo, bounds }: { backend: ModulateBackend; lfo: number; bounds: Rect }) {
  const { width, height } = bounds;
  const { points, path } = useLfoPath(backend, lfo, width, height);
  const display = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const dragged = useRef<number | null>(null);

  const inPixels = points.map(({ x, y }) => ({ x: x * width, y: (1 - y) * height }));

  const positionOf = (e: ReactMouseEvent<HTMLElement>) => pointIn(e.currentTarget, width, e.clientX, e.clientY);

  const nearest = (at: { x: number; y: number }) => nearestPoint(inPixels, at);

  const save = (next: Point[]) => backend.setCurve(lfo, next);
  const endDrag = () => (dragged.current = null);

  useLiveDot(display, RIDING_DOT, ({ lfoPhase, lfoValue }) => [lfoPhase[lfo]! * width, (1 - lfoValue[lfo]!) * height]);

  return (
    <div
      ref={display}
      className="absolute cursor-pointer touch-none"
      style={bounds}
      role="img"
      aria-label={`LFO ${lfo + 1} shape`}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        const index = nearest(positionOf(e));
        dragged.current = index;
        if (index !== null) e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onDoubleClick={(e) => {
        const at = positionOf(e);
        const index = nearest(at);

        if (index !== null && index > 0 && index < points.length - 1) save(points.filter((_, i) => i !== index));
        else if (index === null && points.length < MAX_CURVE_POINTS) {
          const added = { x: clamp01(at.x / width), y: clamp01(1 - at.y / height) };
          save([...points.filter((p) => p.x < added.x), added, ...points.filter((p) => p.x >= added.x)]);
        }
      }}
      onPointerMove={(e) => {
        const at = positionOf(e);
        const index = dragged.current;

        if (index === null) {
          setHovered(nearest(at));
          return;
        }

        const y = clamp01(1 - at.y / height);
        const next = points.map((p) => ({ ...p }));
        const last = next.length - 1;

        // The ends stay at 0 and 1 and share a height, so the loop is seamless
        if (index === 0) next[last]!.y = y;
        if (index === last) next[0]!.y = y;
        const x = index === 0 ? 0 : index === last ? 1 : Math.min(next[index + 1]!.x - MIN_GAP, Math.max(next[index - 1]!.x + MIN_GAP, at.x / width));

        next[index] = { x, y };
        save(next);
      }}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onPointerLeave={() => dragged.current === null && setHovered(null)}
    >
      <svg className="absolute inset-0 overflow-visible" width={width} height={height} aria-hidden>
        <CurveGrid width={width} height={height} lines={[0.25, 0.5, 0.75]} />
        <CurveShape path={path} width={width} height={height} />
        {inPixels.map(({ x, y }, i) => (
          <ControlPoint key={i} x={x} y={y} highlighted={i === hovered || i === dragged.current} />
        ))}
      </svg>
    </div>
  );
}

// The curve stays editable, so no shape's name stays showing
function ShapeMenu({ backend, lfo }: { backend: ModulateBackend; lfo: number }) {
  const tension = useParam(backend, `lfo${lfo + 1}_tension`);

  return (
    <MenuWord
      name="Shape"
      text="shape"
      place={{ left: 350, top: 234 }}
      items={SHAPES.map((shape) => ({
        kind: 'item',
        label: shape.name,
        onSelect: () => {
          tension.commit(shape.tension);
          backend.setCurve(lfo, shape.points.map((p) => ({ ...p })));
        },
      }))}
    />
  );
}

export function LfoEditor({ backend, lfo, display }: { backend: ModulateBackend; lfo: number; display: Rect }) {
  const id = (name: string) => `lfo${lfo + 1}_${name}`;
  const synced = useParam(backend, id('sync')).value >= 0.5;

  return (
    <>
      <CurveEditor backend={backend} lfo={lfo} bounds={display} />
      <Knob
        key={synced ? 'sync' : 'free'}
        backend={backend}
        id={synced ? id('sync_rate') : id('rate')}
        x={382}
        y={164}
        size={38}
        name="rate"
        modulatable={!synced}
      />
      <Knob backend={backend} id={id('tension')} x={448} y={164} size={38} name="tension" />
      <ShapeMenu backend={backend} lfo={lfo} />
      <Choice backend={backend} id={id('mode')} place={{ left: 350, top: 260 }} />
      <Toggle backend={backend} id={id('sync')} text="tempo sync" left={350} top={286} small />
    </>
  );
}
