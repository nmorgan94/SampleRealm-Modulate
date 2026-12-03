import { useParam } from '@samplerealm/modules/editor/hooks.ts';
import type { ModulateBackend } from '../backend.ts';

// A dot and a name: a section's heading, or a smaller switch inside one
export function Toggle({ backend, id, text, left, top, small = false }: { backend: ModulateBackend; id: string; text: string; left: number; top: number; small?: boolean }) {
  const { value, commit, param } = useParam(backend, id);
  const on = value >= 0.5;

  return (
    <button
      type="button"
      className={`absolute flex h-5 cursor-pointer items-center gap-2 rounded-sm outline-offset-2 outline-pale focus-visible:outline-1 ${small ? (on ? 'text-fg' : 'text-dim') : 'text-xs font-medium'}`}
      style={{ left, top }}
      aria-label={param.name}
      aria-pressed={on}
      onClick={() => commit(on ? 0 : 1)}
    >
      <span className={`size-1.75 rounded-full ${on ? 'bg-accent' : 'ring-1 ring-fg/45'}`} />
      {text}
    </button>
  );
}
