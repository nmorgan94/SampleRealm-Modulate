// All eight LFOs and envelopes in view, and the one chosen, large, below them
import { useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Rect } from '@samplerealm/modules/editor/layout.ts';
import { NUM_ENVELOPES, NUM_LFOS, sourceKey, type Live, type ModulateBackend, type ModulationSource, type SourceId } from './backend.ts';
import { Panel } from './controls/basics.tsx';
import { SourceContext } from './controls/modulationControls.tsx';
import { EnvelopeEditor, useEnvelopeShape } from './EnvelopeEditor.tsx';
import { notePosition } from './envelope.ts';
import { LfoEditor, useLfoPath } from './LfoEditor.tsx';
import { useLiveDot } from './LiveLayer.tsx';

const CURVE = { width: 100, height: 26 };
const THUMBNAIL_DOT = 4;
// As many as fit before the next source
const MAX_TARGET_DOTS = 7;
const COLUMN = 118;
const ROW = 62;
const CARRY_DISTANCE = 5;
const DISPLAY: Rect = { left: 20, top: 160, width: 304, height: 146 };

const sources = (source: ModulationSource, count: number) => Array.from({ length: count }, (_, index) => ({ source, index }));
const ROWS = [sources('lfo', NUM_LFOS), sources('env', NUM_ENVELOPES)];

// How many controls each source moves
function useTargetCounts(backend: ModulateBackend) {
  const count = () => {
    const counts: Record<string, number> = {};
    for (const { id } of backend.info.params) {
      const modulation = backend.getModulation(id);
      if (!modulation) continue;
      const key = sourceKey(modulation);
      counts[key] = (counts[key] ?? 0) + 1;
    }
    return counts;
  };
  const [counts, setCounts] = useState(count);

  useEffect(() => {
    // Told at each move of a modulated knob, when they stay as they are
    const update = () => setCounts((shown) => (JSON.stringify(count()) === JSON.stringify(shown) ? shown : count()));
    update();
    return backend.onModulation(update);
  }, [backend]);

  return counts;
}

function Thumbnail({ path, place }: { path: string; place: (live: Live) => readonly [x: number, y: number] | null }) {
  const curve = useRef<HTMLDivElement>(null);
  useLiveDot(curve, THUMBNAIL_DOT, place);

  return (
    <div ref={curve} className="pointer-events-none absolute top-0.5 left-0" style={CURVE} aria-hidden>
      <svg className="block overflow-visible" {...CURVE}>
        <path d={path} fill="none" stroke="currentColor" strokeWidth={1.25} strokeLinejoin="round" />
      </svg>
    </div>
  );
}

function LfoThumbnail({ backend, lfo, running }: { backend: ModulateBackend; lfo: number; running: boolean }) {
  const { path } = useLfoPath(backend, lfo, CURVE.width, CURVE.height);
  return (
    <Thumbnail path={path} place={({ lfoPhase, lfoValue }) => (running ? [lfoPhase[lfo]! * CURVE.width, (1 - lfoValue[lfo]!) * CURVE.height] : null)} />
  );
}

function EnvelopeThumbnail({ backend, envelope, running }: { backend: ModulateBackend; envelope: number; running: boolean }) {
  const { shape } = useEnvelopeShape(backend, envelope, CURVE.width, CURVE.height);
  return <Thumbnail path={shape.path} place={(live) => (running ? notePosition(shape, live, envelope, CURVE.width, CURVE.height) : null)} />;
}

// Press it to edit, or drag it onto a control
function SourceButton({ source, left, top, chosen, targets, onChoose, children }: {
  source: SourceId;
  left: number;
  top: number;
  chosen: boolean;
  targets: number;
  onChoose: () => void;
  children: ReactNode;
}) {
  const handling = useContext(SourceContext);
  const pressed = useRef<{ x: number; y: number } | null>(null);
  const carried = useRef(false);
  const name = `${source.source} ${source.index + 1}`;

  return (
    <button
      type="button"
      className={`absolute h-13.5 cursor-grab touch-none rounded-sm text-left outline-offset-4 outline-pale focus-visible:outline-1 ${chosen ? 'text-accent' : 'text-fg/42 hover:text-fg/70'}`}
      style={{ left, top, width: CURVE.width }}
      aria-label={`${name}, moves ${targets}`}
      aria-pressed={chosen}
      title="Press to edit. Drag onto a control to move it"
      onPointerEnter={() => handling?.light(source)}
      onPointerLeave={() => handling?.light(null)}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        // Moves keep coming once the pointer leaves it
        e.currentTarget.setPointerCapture(e.pointerId);
        pressed.current = { x: e.clientX, y: e.clientY };
        carried.current = false;
      }}
      onPointerMove={(e) => {
        if (!pressed.current || Math.hypot(e.clientX - pressed.current.x, e.clientY - pressed.current.y) <= CARRY_DISTANCE) return;
        pressed.current = null;
        carried.current = true;
        handling?.drag(source, e);
      }}
      onPointerUp={() => (pressed.current = null)}
      onPointerCancel={() => (pressed.current = null)}
      onClick={() => {
        if (!carried.current) onChoose();
        carried.current = false;
      }}
    >
      {children}
      <span className={`absolute top-9.5 left-0 leading-none ${chosen ? '' : 'text-dim'}`}>{name}</span>
      {targets > MAX_TARGET_DOTS ? (
        <span className="absolute top-9.5 left-11.5 leading-none">{targets}</span>
      ) : (
        <span className="absolute top-10.5 left-11.5 flex gap-1">
          {Array.from({ length: targets }, (_, i) => (
            <i key={i} className="size-1 rounded-full bg-current" />
          ))}
        </span>
      )}
    </button>
  );
}

export function ModulatorPanel({ backend, bounds }: { backend: ModulateBackend; bounds: Rect }) {
  const [chosen, setChosen] = useState<SourceId>({ source: 'lfo', index: 0 });
  const counts = useTargetCounts(backend);
  const targetsOf = (source: SourceId) => counts[sourceKey(source)] ?? 0;
  // Envelope 1 is the volume, so it always runs
  const isRunning = (source: SourceId) => targetsOf(source) > 0 || sourceKey(source) === 'env0';
  const key = sourceKey(chosen);

  return (
    <Panel bounds={bounds}>
      {ROWS.flatMap((row, rowIndex) =>
        row.map((source) => (
          <SourceButton
            key={sourceKey(source)}
            source={source}
            left={16 + COLUMN * source.index}
            top={12 + ROW * rowIndex}
            chosen={sourceKey(source) === key}
            targets={targetsOf(source)}
            onChoose={() => setChosen(source)}
          >
            {source.source === 'lfo' ? (
              <LfoThumbnail backend={backend} lfo={source.index} running={isRunning(source)} />
            ) : (
              <EnvelopeThumbnail backend={backend} envelope={source.index} running={isRunning(source)} />
            )}
          </SourceButton>
        ))
      )}
      <div className="absolute inset-x-4 top-35 h-px bg-line" />
      {chosen.source === 'lfo' ? (
        <LfoEditor key={key} backend={backend} lfo={chosen.index} display={DISPLAY} />
      ) : (
        <EnvelopeEditor key={key} backend={backend} envelope={chosen.index} display={DISPLAY} running={isRunning(chosen)} />
      )}
    </Panel>
  );
}
