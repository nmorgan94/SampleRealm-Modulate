// Everything that moves with the sound but the picture, on one canvas over the editor. A canvas or a layer for each
// makes the page's update cost several times as much
import { createContext, useContext, useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { areaInEditor } from '@samplerealm/modules/editor/editorRoot.ts';
import type { Rect } from '@samplerealm/modules/editor/layout.ts';
import { usePixelRatio } from '@samplerealm/modules/editor/hooks.ts';
import { rangeFromProportion } from '@samplerealm/modules/editor/params.ts';
import { subscribeAll, type Live, type ModulateBackend } from './backend.ts';
import { DISABLED_ALPHA, SwitchedContext } from './controls/basics.tsx';
import { EDITOR_HEIGHT, EDITOR_WIDTH } from './layout.ts';
import { heardProportion } from './modulation.ts';

export interface Colours {
  accent: string;
  pale: string;
  fg: string;
}

export interface Drawing {
  // Drawn again when this changes
  key: string;
  // All it draws on. This and draw are from its element's top left corner
  area: Rect;
  draw: (context: CanvasRenderingContext2D, colours: Colours) => void;
}

interface Item {
  element: RefObject<HTMLElement>;
  now: (live: Live | null) => Drawing | null;
  alpha: number;
  place?: Rect;
  drawn?: { key: string; area: Rect };
}

export function createLiveLayer(backend: ModulateBackend) {
  const items = new Set<Item>();
  let live: Live | null = null;
  let context: CanvasRenderingContext2D | null = null;
  let colours: Colours = { accent: '', pale: '', fg: '' };

  const erase = ({ place, drawn }: Item) => {
    if (place && drawn) context?.clearRect(place.left + drawn.area.left, place.top + drawn.area.top, drawn.area.width, drawn.area.height);
  };

  const refresh = (item: Item) => {
    if (!context || !item.element.current) return;
    const drawing = item.now(live);
    const key = drawing ? `${item.alpha} ${drawing.key}` : undefined;
    if (key === item.drawn?.key) return;

    erase(item);
    item.drawn = undefined;
    if (!drawing || !key) return;

    item.drawn = { key, area: drawing.area };
    item.place ??= areaInEditor(item.element.current, context.canvas.parentElement!);
    context.save();
    context.translate(item.place.left, item.place.top);
    context.globalAlpha = item.alpha;
    drawing.draw(context, colours);
    context.restore();
  };

  const refreshAll = () => items.forEach(refresh);

  return {
    attach: (element: HTMLCanvasElement, pixelRatio: number) => {
      element.width = Math.round(EDITOR_WIDTH * pixelRatio);
      element.height = Math.round(EDITOR_HEIGHT * pixelRatio);
      context = element.getContext('2d');
      context?.scale(pixelRatio, pixelRatio);
      items.forEach((item) => (item.drawn = undefined));
      const styles = getComputedStyle(element);
      const colour = (name: string) => styles.getPropertyValue(`--color-${name}`);
      colours = { accent: colour('accent'), pale: colour('pale'), fg: colour('fg') };
      refreshAll();

      const stops = [
        backend.onModulation(refreshAll),
        backend.onLive((next) => {
          live = next;
          refreshAll();
        }),
      ];
      return () => {
        stops.forEach((stop) => stop());
        context = null;
      };
    },
    add: (item: Item) => {
      items.add(item);
      return () => {
        erase(item);
        items.delete(item);
      };
    },
    refresh,
  };
}

export type LiveLayer = ReturnType<typeof createLiveLayer>;

export const LiveLayerContext = createContext<LiveLayer | null>(null);

export function LiveLayerCanvas({ layer }: { layer: LiveLayer }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pixelRatio = usePixelRatio();
  useEffect(() => layer.attach(canvas.current!, pixelRatio), [layer, pixelRatio]);

  return <canvas ref={canvas} className="pointer-events-none absolute top-0 left-0" style={{ width: EDITOR_WIDTH, height: EDITOR_HEIGHT }} aria-hidden />;
}

// Draws over an element, which stays where it is. Asked with each live state, and after the component is redrawn
export function useLiveDrawing(element: RefObject<HTMLElement>, now: Item['now']) {
  const layer = useContext(LiveLayerContext);
  const on = useContext(SwitchedContext);
  const item = useRef<Item>({ element, now, alpha: 1 });
  item.current.now = now;
  item.current.alpha = on ? 1 : DISABLED_ALPHA;

  useLayoutEffect(() => layer?.add(item.current), [layer]);
  useLayoutEffect(() => layer?.refresh(item.current));

  return () => layer?.refresh(item.current);
}

// With room for its smoothed edge
const around = ({ left, top, width, height }: Rect): Rect => ({ left: left - 1, top: top - 1, width: width + 2, height: height + 2 });

// A dot where a source is now, or none
export function useLiveDot(element: RefObject<HTMLElement>, size: number, place: (live: Live) => readonly [x: number, y: number] | null) {
  useLiveDrawing(element, (live) => {
    const at = live && place(live);
    if (!at) return null;
    const [x, y] = at;
    return {
      key: `${x.toFixed(1)} ${y.toFixed(1)}`,
      area: around({ left: x - size / 2, top: y - size / 2, width: size, height: size }),
      draw: (context, { pale }) => {
        context.fillStyle = pale;
        context.beginPath();
        context.arc(x, y, size / 2, 0, 2 * Math.PI);
        context.fill();
      },
    };
  });
}

// Finer than a pixel of the displays that use it
const HEARD_STEPS = 500;

// A display drawn from parameters as the voices hear them, over its children
export function HeardDisplay({ backend, ids, bounds, draw, children }: {
  backend: ModulateBackend;
  ids: readonly string[];
  bounds: Rect;
  draw: (context: CanvasRenderingContext2D, values: number[], colours: Colours) => void;
  children?: ReactNode;
}) {
  const place = useRef<HTMLDivElement>(null);

  const refresh = useLiveDrawing(place, (live) => {
    const steps = ids.map((id) => Math.round(heardProportion(backend, id, live) * HEARD_STEPS));
    return {
      key: steps.join(),
      area: around({ left: 0, top: 0, width: bounds.width, height: bounds.height }),
      draw: (context, colours) =>
        draw(context, ids.map((id, i) => rangeFromProportion(backend.param(id), steps[i]! / HEARD_STEPS)), colours),
    };
  });

  useEffect(() => subscribeAll(backend, ids, refresh), [backend, ids.join()]);

  return <div ref={place} className="pointer-events-none absolute" style={bounds}>{children}</div>;
}
