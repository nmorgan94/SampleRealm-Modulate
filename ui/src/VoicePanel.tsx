import { useParam } from '@samplerealm/modules/editor/hooks.ts';
import type { Rect } from '@samplerealm/modules/editor/layout.ts';
import type { ModulateBackend } from './backend.ts';
import { Panel } from './controls/basics.tsx';
import { NUMBER_HEIGHT, NumberBox } from './controls/NumberBox.tsx';

const BOX_WIDTH = 95;
const boxLeft = (column: number) => 13 + 98.5 * column;

const NUMBERS = [
  ['num_voices', 'voices'],
  ['unison_voices', 'unison'],
  ['unison_detune', 'detune'],
  ['unison_spread', 'spread'],
] as const;

// What the glide's time is for, in glide_mode's order
const GLIDE_PER = ['slide', 'octave'];

function Glide({ backend, bounds }: { backend: ModulateBackend; bounds: Rect }) {
  const { value, commit } = useParam(backend, 'glide_mode');

  return (
    <div className="absolute rounded-[7px] bg-well shadow-[inset_0_0_0_1px_var(--color-line)]" style={bounds}>
      <NumberBox backend={backend} id="glide_time" left={0} top={0} width={150} name="glide" bare />
      <div className="absolute inset-y-0 right-1 flex items-center" role="group" aria-label="Glide time is per">
        <span className="mr-1 text-dim">s per</span>
        {GLIDE_PER.map((per, mode) => (
          <button
            key={per}
            type="button"
            className={`h-7 cursor-pointer px-1.75 ${value === mode ? 'text-accent' : 'text-dim hover:text-fg'}`}
            aria-pressed={value === mode}
            onClick={() => commit(mode)}
          >
            {per}
          </button>
        ))}
      </div>
    </div>
  );
}

export function VoicePanel({ backend, bounds }: { backend: ModulateBackend; bounds: Rect }) {
  return (
    <Panel bounds={bounds}>
      <h2 className="absolute top-3.5 left-3.5 text-xs leading-none font-medium">voice</h2>
      {NUMBERS.map(([id, name], column) => (
        <NumberBox key={id} backend={backend} id={id} left={boxLeft(column)} top={42} width={BOX_WIDTH} name={name} />
      ))}
      <NumberBox backend={backend} id="coarse_pitch" left={boxLeft(0)} top={84} width={BOX_WIDTH} name="pitch" />
      <Glide backend={backend} bounds={{ left: boxLeft(1), top: 84, width: boxLeft(3) + BOX_WIDTH - boxLeft(1), height: NUMBER_HEIGHT }} />
    </Panel>
  );
}
