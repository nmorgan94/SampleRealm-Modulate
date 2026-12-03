import { useParam } from '@samplerealm/modules/editor/hooks.ts';
import type { Rect } from '@samplerealm/modules/editor/layout.ts';
import type { ModulateBackend } from './backend.ts';
import { Panel, Switched } from './controls/basics.tsx';
import { Choice } from './controls/Choice.tsx';
import { Knob } from './controls/Knob.tsx';
import { Toggle } from './controls/Toggle.tsx';

export function NoisePanel({ backend, bounds }: { backend: ModulateBackend; bounds: Rect }) {
  const enabled = useParam(backend, 'noise_enable').value >= 0.5;

  return (
    <Panel bounds={bounds}>
      <Switched on={enabled}>
        <Choice backend={backend} id="noise_type" place={{ right: 13, top: 10 }} />
        <Knob backend={backend} id="noise_level" x={75} y={56} size={36} name="level" modulatable />
      </Switched>
      <Toggle backend={backend} id="noise_enable" text="noise" left={14} top={10} />
    </Panel>
  );
}
