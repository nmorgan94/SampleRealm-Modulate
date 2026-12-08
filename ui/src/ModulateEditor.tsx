import { memo, useMemo, useRef, useState } from 'react';
import { EditorRootContext } from '@samplerealm/modules/editor/editorRoot.ts';
import { HeaderBar, type HeaderLayout } from '@samplerealm/modules/editor/HeaderBar.tsx';
import type { Rect } from '@samplerealm/modules/editor/layout.ts';
import { useManual } from '@samplerealm/modules/editor/ManualOverlay.tsx';
import { toProportion } from '@samplerealm/modules/editor/params.ts';
import { usePrompt } from '@samplerealm/modules/editor/PromptOverlay.tsx';
import manualText from '../../Assets/Manual.md?raw';
import { sourceKey, type ModulateBackend } from './backend.ts';
import { MOD_TARGET, SourceContext, sourceText, type SourceHandling } from './controls/modulationControls.tsx';
import { FilterPanel } from './FilterPanel.tsx';
import { EDITOR_HEIGHT, EDITOR_WIDTH, pointIn } from './layout.ts';
import { createLiveLayer, LiveLayerCanvas, LiveLayerContext } from './LiveLayer.tsx';
import { MasterMeter } from './MasterMeter.tsx';
import { makeDefaultRange } from './modulation.ts';
import { ModulatorPanel } from './ModulatorPanel.tsx';
import { NoisePanel } from './NoisePanel.tsx';
import { OscillatorPanel } from './OscillatorPanel.tsx';
import { VoicePanel } from './VoicePanel.tsx';
import { WakePicture } from './wake/WakePicture.tsx';

const HEADER_LAYOUT: HeaderLayout = {
  height: 60,
  edge: 16,
  titleWidth: 290,
  titleHeight: 36,
  gap: 24,
  controlsHeight: 30,
  // Wider than it is, so the presets stay short
  meterWidth: 260,
  meterInset: 10,
};

const PANELS_TOP = 168;
const OSCILLATOR_STEP = 114;
const LOWER_TOP = 510;
const LOWER_HEIGHT = 134;

const Title = ({ bounds }: { bounds: Rect }) => (
  <h1 className="absolute leading-none" style={{ left: bounds.left, top: 17 }}>
    <span className="block pl-px text-[9px] tracking-[0.34em] text-dim">SAMPLEREALM</span>
    <span className="mt-1.5 block text-[21px] font-extrabold tracking-[0.06em]">MODULATE</span>
  </h1>
);

// What's carried moves as a layer, and the rings are CSS, so a drag redraws no control
function sourceHandling(backend: ModulateBackend, root: HTMLElement, carried: HTMLElement): SourceHandling {
  return {
    light: (source) => {
      root.dataset.lit = source ? sourceKey(source) : '';
    },
    drag: (source, start) => {
      let over: Element | null = null;

      const setOver = (target: Element | null) => {
        if (target === over) return;
        over?.removeAttribute('data-mod-over');
        target?.setAttribute('data-mod-over', '');
        over = target;
      };

      const move = ({ clientX, clientY }: { clientX: number; clientY: number }) => {
        const { x, y } = pointIn(root, EDITOR_WIDTH, clientX, clientY);
        carried.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
        setOver(document.elementFromPoint(clientX, clientY)?.closest(`[${MOD_TARGET}]`) ?? null);
      };

      const stop = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', drop);
        window.removeEventListener('pointercancel', stop);
        window.removeEventListener('keydown', cancel);
        setOver(null);
        delete root.dataset.assigning;
        carried.style.visibility = 'hidden';
      };
      const cancel = (event: KeyboardEvent) => event.key === 'Escape' && stop();
      const drop = () => {
        const id = over?.getAttribute(MOD_TARGET);
        stop();
        if (id) backend.setModulation(id, makeDefaultRange(source.source, source.index, toProportion(backend.param(id), backend.getValue(id))));
      };

      carried.textContent = sourceText(source);
      carried.style.visibility = 'visible';
      root.dataset.assigning = '';
      move(start);

      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', drop);
      window.addEventListener('pointercancel', stop);
      window.addEventListener('keydown', cancel);
    },
  };
}

interface ModulateEditorProps {
  backend: ModulateBackend;
  // Only in a plugin licensed by Moonbase: shows its panel in place of the page
  showLicence?: () => void;
}

// The demo re-renders on every key press
export const ModulateEditor = memo(function ModulateEditor({ backend, showLicence }: ModulateEditorProps) {
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const carried = useRef<HTMLDivElement>(null);
  const liveLayer = useMemo(() => createLiveLayer(backend), [backend]);
  const { prompt, overlay } = usePrompt();
  const manual = useManual(manualText);
  const handling = useMemo(() => root && sourceHandling(backend, root, carried.current!), [backend, root]);

  return (
    <EditorRootContext.Provider value={root}>
      <SourceContext.Provider value={handling}>
        <div
          ref={setRoot}
          className="editor-ground relative overflow-hidden font-display text-[11px] leading-none tracking-[0.02em] text-fg select-none"
          style={{ width: EDITOR_WIDTH, height: EDITOR_HEIGHT }}
        >
          <WakePicture backend={backend} />

          <LiveLayerContext.Provider value={liveLayer}>
            <HeaderBar
              title={(bounds) => <Title bounds={bounds} />}
              width={EDITOR_WIDTH}
              layout={HEADER_LAYOUT}
              backend={backend}
              prompt={prompt}
              showManual={manual.showManual}
              meter={(bounds) => <MasterMeter backend={backend} bounds={bounds} />}
              ownMenuItems={showLicence && (() => [{ kind: 'item', label: 'Licence', onSelect: showLicence }])}
            />

            {[0, 1, 2].map((index) => (
              <OscillatorPanel key={index} backend={backend} index={index} bounds={{ left: 16, top: PANELS_TOP + OSCILLATOR_STEP * index, width: 510, height: 104 }} />
            ))}
            <ModulatorPanel backend={backend} bounds={{ left: 536, top: PANELS_TOP, width: 488, height: 332 }} />

            <NoisePanel backend={backend} bounds={{ left: 16, top: LOWER_TOP, width: 150, height: LOWER_HEIGHT }} />
            <FilterPanel backend={backend} bounds={{ left: 176, top: LOWER_TOP, width: 420, height: LOWER_HEIGHT }} />
            <VoicePanel backend={backend} bounds={{ left: 606, top: LOWER_TOP, width: 418, height: LOWER_HEIGHT }} />
          </LiveLayerContext.Provider>
          <LiveLayerCanvas layer={liveLayer} />

          <div
            ref={carried}
            className="pointer-events-none invisible absolute top-0 left-0 z-50 flex size-6.5 items-center justify-center rounded-full border border-pale bg-widget text-[10px] text-pale"
          />
          {overlay}
          {manual.overlay}
        </div>
      </SourceContext.Provider>
    </EditorRootContext.Provider>
  );
});
