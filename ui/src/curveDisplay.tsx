import type { RefObject } from 'react';

const PLAYHEAD_WIDTH = 2;

// Moved as a layer, so nothing is redrawn. Null hides it
export function placePlayhead(playhead: RefObject<HTMLElement | null>, x: number | null) {
  if (!playhead.current) return;
  playhead.current.style.visibility = x === null ? 'hidden' : 'visible';
  if (x !== null) playhead.current.style.transform = `translateX(${(x - PLAYHEAD_WIDTH / 2).toFixed(1)}px)`;
}

export function Playhead({ at }: { at: RefObject<HTMLDivElement> }) {
  return (
    <div
      ref={at}
      className="pointer-events-none absolute inset-y-0 left-0 bg-[#55ff80] will-change-transform"
      style={{ width: PLAYHEAD_WIDTH, visibility: 'hidden' }}
    />
  );
}

export function CurveBackground({ width, height, centreLine = false }: { width: number; height: number; centreLine?: boolean }) {
  return (
    <>
      <rect width={width} height={height} rx={4} fill="var(--color-display)" />
      {[1, 2, 3, 4, 5, 6, 7].map((i) => (
        <line key={`v${i}`} x1={(width * i) / 8} x2={(width * i) / 8} y1={0} y2={height} stroke="var(--color-widget)" />
      ))}
      {[1, 2, 3].map((i) => (
        <line key={`h${i}`} x1={0} x2={width} y1={(height * i) / 4} y2={(height * i) / 4} stroke="var(--color-widget)" />
      ))}
      {centreLine && <line x1={0} x2={width} y1={height / 2} y2={height / 2} stroke="var(--color-widget-border)" strokeWidth={1.5} />}
    </>
  );
}

export function ControlPoint({ x, y, highlighted = false }: { x: number; y: number; highlighted?: boolean }) {
  return (
    <>
      <circle cx={x} cy={y} r={6} fill="var(--color-accent)" />
      <circle cx={x} cy={y} r={4} fill={highlighted ? 'var(--color-fg)' : 'var(--color-display)'} />
    </>
  );
}

// value(x) is 0..1 for x in 0..1, drawn with 1 at the top
export const curvePath = (resolution: number, width: number, height: number, value: (x: number) => number) =>
  Array.from({ length: resolution + 1 }, (_, i) => {
    const x = i / resolution;
    return `${i === 0 ? 'M' : 'L'} ${x * width} ${(1 - value(x)) * height}`;
  }).join(' ');
