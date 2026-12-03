import { createContext, type CSSProperties, type ReactNode } from 'react';
import type { Rect } from '@samplerealm/modules/editor/layout.ts';

export const DISABLED_ALPHA = 0.3;

// Whether the section round it is switched on
export const SwitchedContext = createContext(true);

export function Panel({ bounds, children }: { bounds: Rect; children: ReactNode }) {
  return (
    <section className="absolute rounded-xl bg-panel shadow-[inset_0_0_0_1px_var(--color-line)]" style={bounds}>
      {children}
    </section>
  );
}

// What a section's switch turns off: dimmed, and taking no input
export function Switched({ on, children }: { on: boolean; children: ReactNode }) {
  return (
    <div className="absolute inset-0" style={on ? undefined : { opacity: DISABLED_ALPHA, pointerEvents: 'none' }} {...(on ? {} : { inert: '' })}>
      <SwitchedContext.Provider value={on}>{children}</SwitchedContext.Provider>
    </div>
  );
}

// Escape, or closing it unchanged, cancels
export function ValueInput({ openedWith, className, style, onType, onCancel }: {
  openedWith: string;
  className: string;
  style: CSSProperties;
  onType: (typed: string) => void;
  onCancel: () => void;
}) {
  return (
    <input
      className={`absolute border border-input-outline bg-input text-center text-fg outline-none selection:bg-input-highlight focus:border-input-focus ${className}`}
      style={style}
      autoFocus
      defaultValue={openedWith}
      onFocus={(e) => e.currentTarget.select()}
      onBlur={(e) => (e.currentTarget.value === openedWith ? onCancel() : onType(e.currentTarget.value))}
      onKeyDown={(e) => {
        if (e.key === 'Escape') e.currentTarget.value = openedWith;
        if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur();
      }}
    />
  );
}
