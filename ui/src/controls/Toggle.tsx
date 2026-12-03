import { juceHeight } from '@samplerealm/modules/editor/fonts.ts';
import { useParam } from '@samplerealm/modules/editor/hooks.ts';
import type { Rect } from '@samplerealm/modules/editor/layout.ts';
import type { ModulateBackend } from '../backend.ts';
import { at } from './basics.tsx';

export function Toggle({ backend, id, bounds }: { backend: ModulateBackend; id: string; bounds: Rect }) {
  const { value, commit, param } = useParam(backend, id);
  const on = value >= 0.5;
  const size = Math.min(bounds.width, bounds.height) - 4;
  const centre = Math.min(bounds.width, bounds.height) / 2;

  return (
    <button type="button" className="cursor-pointer" style={at(bounds)} aria-label={param.name} aria-pressed={on} onClick={() => commit(on ? 0 : 1)}>
      <svg className="absolute" style={{ left: (bounds.width - centre * 2) / 2, top: (bounds.height - centre * 2) / 2 }} width={centre * 2} height={centre * 2} aria-hidden>
        <circle cx={centre} cy={centre} r={size / 2 - 1} fill="none" stroke={on ? 'var(--color-accent)' : 'var(--color-widget)'} strokeWidth={2} />
        {on && (
          <>
            <circle cx={centre} cy={centre} r={size / 2 - 3} fill="#00aa2e" fillOpacity={0.3} />
            <circle cx={centre} cy={centre} r={size * 0.15 + 2} fill="var(--color-accent)" fillOpacity={0.4} />
            <circle cx={centre} cy={centre} r={size * 0.15} fill="var(--color-accent)" />
          </>
        )}
      </svg>
    </button>
  );
}

export function PillToggle({ backend, id, bounds, text }: { backend: ModulateBackend; id: string; bounds: Rect; text: string }) {
  const { value, commit, param } = useParam(backend, id);
  const on = value >= 0.5;

  return (
    <button
      type="button"
      className="cursor-pointer p-0.5"
      style={at(bounds)}
      aria-label={param.name}
      aria-pressed={on}
      onClick={() => commit(on ? 0 : 1)}
    >
      <span
        className="flex size-full items-center justify-center rounded-[3px] border-[1.5px]"
        style={{ borderColor: on ? 'var(--color-accent)' : 'var(--color-widget-border)', color: on ? 'var(--color-accent)' : 'var(--color-dim)', fontSize: juceHeight(10) }}
      >
        {text}
      </span>
    </button>
  );
}
