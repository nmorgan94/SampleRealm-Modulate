// The view of the wake, as a column-major matrix
type Vector = readonly [x: number, y: number, z: number];

export const EYE: Vector = [0, 1.7, 4.1];
const TARGET: Vector = [0, 0.02, -0.72];
const FIELD_OF_VIEW = 0.36;
const NEAR = 0.1;
const FAR = 30;

const minus = (a: Vector, b: Vector): Vector => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vector, b: Vector): Vector => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v: Vector): Vector => {
  const length = Math.hypot(...v);
  return [v[0] / length, v[1] / length, v[2] / length];
};

export function viewMatrix(aspect: number): number[] {
  const forward = unit(minus(TARGET, EYE));
  const right = unit(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);
  const zoom = 1 / Math.tan(FIELD_OF_VIEW / 2);
  const depth = (FAR + NEAR) / (NEAR - FAR);

  const column = (x: number, y: number, z: number, w: number) => [(x * zoom) / aspect, y * zoom, z * depth + (w * 2 * FAR * NEAR) / (NEAR - FAR), -z];
  return [
    ...column(right[0], up[0], -forward[0], 0),
    ...column(right[1], up[1], -forward[1], 0),
    ...column(right[2], up[2], -forward[2], 0),
    ...column(-dot(right, EYE), -dot(up, EYE), dot(forward, EYE), 1),
  ];
}
