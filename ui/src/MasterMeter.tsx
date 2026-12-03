import type { ModulateBackend } from './backend.ts';
import { PanelBox } from './controls/basics.tsx';
import { Knob } from './controls/Knob.tsx';
import type { Rect } from '@samplerealm/modules/editor/layout.ts';
import { LevelMeter, PREFERRED_WIDTH } from '@samplerealm/modules/editor/LevelMeter.tsx';

export function MasterMeter({ backend, bounds }: { backend: ModulateBackend; bounds: Rect }) {
  return (
    <PanelBox bounds={bounds}>
      <Knob backend={backend} id="master_gain" bounds={{ left: 6, top: 7, width: 44, height: 44 }} />
      <LevelMeter backend={backend} x={56} y={5} width={PREFERRED_WIDTH} height={bounds.height - 10} />
    </PanelBox>
  );
}
