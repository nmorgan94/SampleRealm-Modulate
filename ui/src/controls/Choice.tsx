import type { CSSProperties } from 'react';
import { useParam } from '@samplerealm/modules/editor/hooks.ts';
import { useMenu, type MenuItem } from '@samplerealm/modules/editor/Menu.tsx';
import { formatValue, snap } from '@samplerealm/modules/editor/params.ts';
import type { ModulateBackend } from '../backend.ts';

const ARROW_STEPS: Record<string, number> = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 };

// As the rest of the editor's words, but a unit keeps its case
const asShown = (text: string) => (/^\d/.test(text) ? text : text.toLowerCase());

// Where a choice sits, from either side
export type Place = Pick<CSSProperties, 'left' | 'right' | 'top' | 'maxWidth'>;

// A word that opens a menu
export function MenuWord({ name, text, place, items, enabled = true, onStep }: {
  name: string;
  text: string;
  place: Place;
  items: MenuItem[];
  enabled?: boolean;
  // An arrow key, while the menu is closed: 1 for the next item, -1 for the one before
  onStep?: (step: number) => void;
}) {
  const menu = useMenu();

  return (
    <>
      <button
        type="button"
        className="absolute flex h-5 cursor-pointer items-center gap-1.5 rounded-sm text-fg/80 outline-offset-2 outline-pale hover:text-fg focus-visible:outline-1 disabled:pointer-events-none disabled:opacity-30"
        style={place}
        aria-label={`${name}: ${text}`}
        aria-haspopup="menu"
        disabled={!enabled}
        onKeyDown={(e) => {
          const step = ARROW_STEPS[e.key];
          if (step === undefined || !onStep || menu.element) return;
          e.preventDefault();
          onStep(step);
        }}
        onClick={(e) => {
          // WebKit doesn't focus a clicked button
          e.currentTarget.focus();
          menu.open(e.currentTarget, items);
        }}
      >
        <span className="truncate leading-normal">{asShown(text)}</span>
        <svg className="flex-none opacity-60" width="8" height="5" viewBox="0 0 8 5" aria-hidden>
          <path d="M1 1l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      </button>
      {menu.element}
    </>
  );
}

export function Choice({ backend, id, place, enabled }: { backend: ModulateBackend; id: string; place: Place; enabled?: boolean }) {
  const { value, commit, param } = useParam(backend, id);

  return (
    <MenuWord
      name={param.name}
      place={place}
      enabled={enabled}
      text={formatValue(param, value)}
      items={param.choices.map((choice, index) => ({ kind: 'item', label: choice, ticked: index === value, onSelect: () => commit(index) }))}
      onStep={(step) => commit(snap(param, value + step))}
    />
  );
}
