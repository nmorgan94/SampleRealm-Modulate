export const EDITOR_WIDTH = 1040;
export const EDITOR_HEIGHT = 660;

// The picture behind the header, across the whole width
export const WAKE_HEIGHT = 176;

// A pointer's position in an element's own pixels, given its unscaled width
export function pointIn(element: Element, width: number, clientX: number, clientY: number) {
  const box = element.getBoundingClientRect();
  const scale = box.width / width;
  return { x: (clientX - box.left) / scale, y: (clientY - box.top) / scale };
}
