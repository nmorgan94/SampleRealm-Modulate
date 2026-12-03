import { useRef } from 'react';
import type { Rect } from '@samplerealm/modules/editor/layout.ts';
import { LevelMeter, PREFERRED_WIDTH } from '@samplerealm/modules/editor/LevelMeter.tsx';
import type { ModulateBackend } from './backend.ts';
import { Knob } from './controls/Knob.tsx';
import { useLiveDrawing, type Drawing } from './LiveLayer.tsx';

const KNOB_SIZE = 32;

function Meter({ backend, bounds }: { backend: ModulateBackend; bounds: Rect }) {
  const { width, height } = bounds;
  const place = useRef<HTMLDivElement>(null);
  const paints = useRef(0);
  const drawing = useRef<Drawing | null>(null);
  const refresh = useLiveDrawing(place, () => drawing.current);

  return (
    <div ref={place} className="absolute" style={bounds}>
      <LevelMeter
        backend={backend}
        x={0}
        y={0}
        width={width}
        height={height}
        onPaint={(draw) => {
          drawing.current = { key: String(++paints.current), area: { left: 0, top: 0, width, height }, draw };
          refresh();
        }}
      />
    </div>
  );
}

export function MasterMeter({ backend, bounds }: { backend: ModulateBackend; bounds: Rect }) {
  const meterLeft = bounds.left + bounds.width - PREFERRED_WIDTH;

  return (
    <>
      <Knob backend={backend} id="master_gain" x={meterLeft - 14 - KNOB_SIZE / 2} y={bounds.top + (bounds.height - KNOB_SIZE) / 2} size={KNOB_SIZE} name="output" nameOnLeft />
      <Meter backend={backend} bounds={{ left: meterLeft, top: bounds.top, width: PREFERRED_WIDTH, height: bounds.height }} />
    </>
  );
}
