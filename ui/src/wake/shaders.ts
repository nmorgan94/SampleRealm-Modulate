import type { Mesh } from '@samplerealm/modules/editor/ShaderCanvas.tsx';
import { EYE, viewMatrix } from './camera.ts';
import { HISTORY_ROWS } from './history.ts';

const COLUMNS = 480;
// Half of it, in the editor's pixels. It fades over the last screen pixel
const EDGE = 'const float EDGE_HALF_WIDTH = 0.75;';
const DEPTH_ROWS = HISTORY_ROWS - 2;
const VERTICES_PER_CELL = 6;

const numbers = (values: readonly number[]) => values.map((value) => value.toFixed(6)).join(', ');

// The surface from the back, the face below its front edge, then the edge itself
export const wakeMesh = (width: number, height: number): Mesh => ({
  vertexCount: (DEPTH_ROWS + 2) * COLUMNS * VERTICES_PER_CELL,
  vertex: `#version 300 es
precision highp float;
precision highp int;

const int COLUMNS = ${COLUMNS};
const int DEPTH_ROWS = ${DEPTH_ROWS};
const mat4 VIEW = mat4(${numbers(viewMatrix(width / height))});
const vec2 CORNERS[6] = vec2[](vec2(0, 0), vec2(1, 0), vec2(1, 1), vec2(0, 0), vec2(1, 1), vec2(0, 1));

const float SPAN = 18.0;
const float CYCLE = 4.6;
const float HEIGHT = 0.55;
const float ROW_DEPTH = 0.066;
const float FLOOR = -0.62;
${EDGE}

uniform highp sampler2D history;
uniform float head, part, pixelRatio;
uniform vec2 resolution;

out vec3 normal, position;
out float across, age, brightness;
flat out int piece;

// The height and brightness at a point of the cycle, this many rows ago
vec2 rowAt(float turn, float rowsAgo) {
  ivec2 size = textureSize(history, 0);
  float x = fract(turn) * float(size.x);
  int i = int(x);
  int row = (int(head) - int(clamp(rowsAgo, 0.0, float(DEPTH_ROWS))) + ${HISTORY_ROWS}) % size.y;
  return mix(texelFetch(history, ivec2(i % size.x, row), 0).rg, texelFetch(history, ivec2((i + 1) % size.x, row), 0).rg, x - float(i));
}

float turnAt(float x) { return x / CYCLE + 0.5; }
float depthOf(float rowsAgo) { return rowsAgo < 0.5 ? 0.0 : rowsAgo - 1.0 + part; }
vec4 edgeAt(float x) { return VIEW * vec4(x, rowAt(turnAt(x), 0.0).r * HEIGHT, 0.0, 1.0); }

void main() {
  int cell = gl_VertexID / ${VERTICES_PER_CELL};
  int row = cell / COLUMNS;
  vec2 corner = CORNERS[gl_VertexID % ${VERTICES_PER_CELL}];
  piece = max(0, row - DEPTH_ROWS + 1);

  float x = ((float(cell % COLUMNS) + corner.x) / float(COLUMNS) - 0.5) * SPAN;
  float rowsAgo = piece == 0 ? float(DEPTH_ROWS - row) - corner.y : 0.0;
  float turn = turnAt(x);
  vec2 here = rowAt(turn, rowsAgo);
  float top = here.r * HEIGHT;
  float depth = depthOf(rowsAgo);

  across = corner.y;
  age = depth / float(DEPTH_ROWS);
  brightness = here.g;
  normal = vec3(0.0, 1.0, 0.0);
  position = vec3(x, piece == 1 ? mix(FLOOR, top, corner.y) : top, -depth * ROW_DEPTH);
  gl_Position = VIEW * vec4(position, 1.0);

  if (piece == 0) {
    float step = 1.5 / 255.0;
    float newer = max(rowsAgo - 1.0, 0.0);
    float slopeX = (rowAt(turn + step, rowsAgo).r - rowAt(turn - step, rowsAgo).r) * HEIGHT / (2.0 * step * CYCLE);
    float slopeZ = (rowAt(turn, rowsAgo + 1.0).r - rowAt(turn, newer).r) * HEIGHT / max(0.06, (depthOf(rowsAgo + 1.0) - depthOf(newer)) * ROW_DEPTH);
    normal = normalize(vec3(-slopeX, 1.0, slopeZ));
  }

  if (piece == 2) {
    vec4 from = edgeAt(x - 0.01), to = edgeAt(x + 0.01);
    vec2 along = normalize((to.xy / to.w - from.xy / from.w) * resolution);
    gl_Position.xy += vec2(-along.y, along.x) * (corner.y * 2.0 - 1.0) * (EDGE_HALF_WIDTH * pixelRatio + 0.5) * 2.0 / resolution * gl_Position.w;
    gl_Position.z -= 0.002 * gl_Position.w;
  }
}`,
});

export const WAKE_FRAGMENT = `#version 300 es
precision highp float;
precision highp int;

const vec3 EYE = vec3(${numbers(EYE)});
// --color-accent and --color-pale
const vec3 ACCENT = vec3(0.365, 0.949, 0.627);
const vec3 PALE = vec3(0.83, 1.0, 0.894);
const vec3 BODY = vec3(0.016, 0.034, 0.029);
${EDGE}

uniform vec2 resolution;
uniform float pixelRatio;

in vec3 normal, position;
in float across, age, brightness;
flat in int piece;
out vec4 colour;

// The header's text stays readable over it
float underHeader() {
  float y = (resolution.y - gl_FragCoord.y) / pixelRatio;
  return y < 50.0 ? mix(0.22, 0.5, y / 50.0) : mix(0.5, 1.0, clamp((y - 50.0) / 42.0, 0.0, 1.0));
}

vec4 surface() {
  vec3 n = normalize(normal), toEye = normalize(EYE - position), toLight = normalize(vec3(-0.75, 0.5, -0.42));
  float diffuse = pow(0.5 + 0.5 * dot(n, toLight), 2.2);
  float shine = pow(max(dot(n, normalize(toLight + toEye)), 0.0), 22.0);
  float rim = pow(1.0 - max(dot(n, toEye), 0.0), 2.5);
  vec3 lit = BODY + ACCENT * (diffuse * 0.52 + rim * 0.2) * (0.4 + 0.6 * brightness) + PALE * shine * 0.5 * (0.35 + 0.65 * brightness);
  float alpha = 1.0 - smoothstep(0.22, 0.85, age);
  return vec4(lit * mix(0.72, 1.25, exp(-age * 9.0)) * alpha, alpha);
}

void main() {
  if (piece == 0) colour = surface();
  else if (piece == 1) {
    float alpha = pow(across, 2.6) * (0.1 + 0.3 * brightness);
    colour = vec4(ACCENT * alpha, alpha);
  }
  else {
    float halfWidth = EDGE_HALF_WIDTH * pixelRatio + 0.5;
    float fromMiddle = abs(across * 2.0 - 1.0) * halfWidth;
    colour = vec4(PALE, 1.0) * (0.55 + 0.45 * brightness) * clamp(halfWidth - fromMiddle, 0.0, 1.0);
  }
  colour *= underHeader();
}`;
