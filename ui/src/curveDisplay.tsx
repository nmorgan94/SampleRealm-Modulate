export const RIDING_DOT = 7;

// For those on a canvas too
export const GRID_ALPHA = 0.08;
export const FILL_ALPHA = 0.055;
export const LINE_WIDTH = 1.5;

const HIT_DISTANCE = 10;

// The index of the point under the pointer, if any
export function nearestPoint(points: readonly { x: number; y: number }[], at: { x: number; y: number }) {
  const distances = points.map(({ x, y }) => Math.hypot(at.x - x, at.y - y));
  const closest = Math.min(...distances);
  return closest < HIT_DISTANCE ? distances.indexOf(closest) : null;
}

export function CurveGrid({ width, height, lines }: { width: number; height: number; lines: readonly number[] }) {
  return <path d={`${lines.map((x) => `M ${x * width} 0 V ${height}`).join(' ')} M 0 ${height} H ${width}`} stroke="var(--color-fg)" strokeOpacity={GRID_ALPHA} fill="none" />;
}

export function CurveShape({ path, width, height }: { path: string; width: number; height: number }) {
  return (
    <>
      <path d={`${path} L ${width} ${height} L 0 ${height} Z`} fill="var(--color-accent)" fillOpacity={FILL_ALPHA} />
      <path d={path} stroke="var(--color-accent)" strokeWidth={LINE_WIDTH} strokeLinejoin="round" fill="none" />
    </>
  );
}

export function ControlPoint({ x, y, highlighted }: { x: number; y: number; highlighted: boolean }) {
  return <circle cx={x} cy={y} r={4} fill={highlighted ? 'var(--color-pale)' : '#0b0f0e'} stroke="var(--color-accent)" strokeWidth={1.5} />;
}

// value(x) is 0..1 for x in 0..1, drawn with 1 at the top
export const curvePath = (resolution: number, width: number, height: number, value: (x: number) => number) =>
  Array.from({ length: resolution + 1 }, (_, i) => {
    const x = i / resolution;
    return `${i === 0 ? 'M' : 'L'} ${(x * width).toFixed(2)} ${((1 - value(x)) * height).toFixed(2)}`;
  }).join(' ');

// On a canvas
export const traceCurve = (context: CanvasRenderingContext2D, steps: number, width: number, y: (x: number) => number) => {
  for (let i = 0; i <= steps; i++) context.lineTo((i / steps) * width, y(i / steps));
};
