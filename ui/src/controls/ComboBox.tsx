import { juceHeight } from '@samplerealm/modules/editor/fonts.ts';
import { useParam } from '@samplerealm/modules/editor/hooks.ts';
import type { Rect } from '@samplerealm/modules/editor/layout.ts';
import { useMenu, type MenuItem } from '@samplerealm/modules/editor/Menu.tsx';
import { formatValue, snap } from '@samplerealm/modules/editor/params.ts';
import type { ModulateBackend } from '../backend.ts';
import { at, dimmed } from './basics.tsx';

const ARROW_STEPS: Record<string, number> = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 };

export function ComboBox({ bounds, text, isPlaceholder = false, items, enabled = true, onStep }: {
  bounds: Rect;
  text: string;
  // Dimmer, as it isn't one of the items
  isPlaceholder?: boolean;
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
        className="flex cursor-pointer items-center rounded-sm border border-widget-border bg-widget text-left outline-none focus-visible:outline-1 focus-visible:outline-solid focus-visible:outline-accent"
        style={{ ...at(bounds), ...dimmed(enabled), fontSize: juceHeight(14) }}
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
        <span className={`flex-1 truncate pl-1.5 ${isPlaceholder ? 'opacity-50' : ''}`}>{text}</span>
        <svg className="mx-1.25 flex-none" width="10" height="6" viewBox="0 0 10 6" aria-hidden>
          <path d="M 0 0 L 10 0 L 5 6 Z" fill={enabled ? 'var(--color-accent)' : 'var(--color-dim)'} />
        </svg>
      </button>
      {menu.element}
    </>
  );
}

// A ComboBox on a choice parameter
export function ChoiceBox({ backend, id, bounds, enabled = true }: { backend: ModulateBackend; id: string; bounds: Rect; enabled?: boolean }) {
  const { value, commit, param } = useParam(backend, id);

  return (
    <ComboBox
      bounds={bounds}
      enabled={enabled}
      text={formatValue(param, value)}
      items={param.choices.map((choice, index) => ({ kind: 'item', label: choice, ticked: index === value, onSelect: () => commit(index) }))}
      onStep={(step) => commit(snap(param, value + step))}
    />
  );
}
