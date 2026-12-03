import { useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { useParam } from '@samplerealm/modules/editor/hooks.ts';
import type { Rect } from '@samplerealm/modules/editor/layout.ts';
import { snap } from '@samplerealm/modules/editor/params.ts';
import type { ModulateBackend } from './backend.ts';
import { Knob } from './controls/Knob.tsx';
import { ControlPoint, CurveGrid, CurveShape, nearestPoint, RIDING_DOT } from './curveDisplay.tsx';
import { draggedCurve, envelopeShape, notePosition } from './envelope.ts';
import { pointIn } from './layout.ts';
import { useLiveDot } from './LiveLayer.tsx';

const STAGES = ['attack', 'decay', 'sustain', 'release'] as const;
const CURVES = ['attack_curve', 'decay_curve', 'release_curve'] as const;

const envelopeId = (envelope: number, name: string) => `env${envelope + 1}_${name}`;

export function useEnvelopeShape(backend: ModulateBackend, envelope: number, width: number, height: number) {
  const [attack, decay, sustain, release] = STAGES.map((stage) => useParam(backend, envelopeId(envelope, stage)).value) as [number, number, number, number];
  const curves = CURVES.map((curve) => useParam(backend, envelopeId(envelope, curve)));
  const [attackCurve, decayCurve, releaseCurve] = curves.map(({ value }) => value) as [number, number, number];

  const shape = useMemo(
    () => envelopeShape({ attack, decay, sustain, release, curves: [attackCurve, decayCurve, releaseCurve] }, width, height),
    [attack, decay, sustain, release, attackCurve, decayCurve, releaseCurve, width, height]
  );
  return { shape, curves };
}

function ShapeEditor({ backend, envelope, bounds, running }: { backend: ModulateBackend; envelope: number; bounds: Rect; running: boolean }) {
  const { width, height } = bounds;
  const { shape, curves } = useEnvelopeShape(backend, envelope, width, height);
  const { attackX, decayX, sustainX, path, handles } = shape;
  const display = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [dragged, setDragged] = useState<{ index: number; startY: number; startCurve: number } | null>(null);

  const positionOf = (e: ReactMouseEvent<HTMLElement>) => pointIn(e.currentTarget, width, e.clientX, e.clientY);
  const nearest = (at: { x: number; y: number }) => nearestPoint(handles, at);

  const endDrag = (e: ReactMouseEvent<HTMLElement>) => {
    if (dragged === null) return;
    backend.endGesture(envelopeId(envelope, CURVES[dragged.index]!));
    setDragged(null);
    const at = positionOf(e);
    const inside = at.x >= 0 && at.x <= width && at.y >= 0 && at.y <= height;
    setHovered(inside ? nearest(at) : null);
  };

  useLiveDot(display, RIDING_DOT, (live) => (running ? notePosition(shape, live, envelope, width, height) : null));

  const active = dragged?.index ?? hovered;

  return (
    <div
      ref={display}
      className="absolute touch-none"
      style={{ ...bounds, cursor: active === null ? undefined : 'ns-resize' }}
      role="img"
      aria-label={`Envelope ${envelope + 1}`}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        const at = positionOf(e);
        const index = nearest(at);
        if (index === null) return;

        backend.beginGesture(envelopeId(envelope, CURVES[index]!));
        setDragged({ index, startY: at.y, startCurve: curves[index]!.value });
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onDoubleClick={(e) => {
        const index = nearest(positionOf(e));
        if (index !== null) curves[index]!.commit(0);
      }}
      onPointerMove={(e) => {
        const at = positionOf(e);
        if (dragged === null) setHovered(nearest(at));
        else {
          const { set, param } = curves[dragged.index]!;
          set(snap(param, draggedCurve(dragged.index, dragged.startCurve, at.y - dragged.startY)));
        }
      }}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onPointerLeave={() => dragged === null && setHovered(null)}
    >
      <svg className="absolute inset-0 overflow-visible" width={width} height={height} aria-hidden>
        <CurveGrid width={width} height={height} lines={[attackX, decayX, sustainX].map((x) => x / width)} />
        <CurveShape path={path} width={width} height={height} />
        {handles.map(({ x, y }, i) => (
          <ControlPoint key={i} x={x} y={y} highlighted={i === active} />
        ))}
      </svg>
    </div>
  );
}

// running: whether the synth moves it, so there's a note to show
export function EnvelopeEditor({ backend, envelope, display, running }: { backend: ModulateBackend; envelope: number; display: Rect; running: boolean }) {
  return (
    <>
      <ShapeEditor backend={backend} envelope={envelope} bounds={display} running={running} />
      {STAGES.map((stage, i) => (
        <Knob key={stage} backend={backend} id={envelopeId(envelope, stage)} x={382 + 66 * (i % 2)} y={164 + 76 * Math.floor(i / 2)} size={38} name={stage} />
      ))}
    </>
  );
}
