import type { CSSProperties, ReactNode } from 'react';
import { FittedText } from '@samplerealm/modules/editor/controls.tsx';
import { juceHeight } from '@samplerealm/modules/editor/fonts.ts';
import type { Rect } from '@samplerealm/modules/editor/layout.ts';

export const at = ({ left, top, width, height }: Rect): CSSProperties => ({ position: 'absolute', left, top, width, height });

const DISABLED_ALPHA = 0.3;

// Dims and blocks a control, as the panels do when their section is off
export const dimmed = (enabled: boolean): CSSProperties => (enabled ? {} : { opacity: DISABLED_ALPHA, pointerEvents: 'none' });

// A label keeps this far from its sides
export const LABEL_INSET = 5;

export function PanelBox({ bounds, children }: { bounds: Rect; children: ReactNode }) {
  return (
    <section className="rounded-lg bg-panel shadow-[inset_0_0_0_1px_var(--color-widget)]" style={at(bounds)}>
      {children}
    </section>
  );
}

export function Label({ bounds, text, bold = false, colour, align = 'center', size = 15, enabled = true }: {
  bounds: Rect;
  text: string;
  bold?: boolean;
  colour?: string;
  align?: 'left' | 'center';
  size?: number;
  enabled?: boolean;
}) {
  return (
    <div
      className={`flex items-center ${align === 'left' ? 'justify-start pl-1.25' : 'justify-center'} ${bold ? 'font-bold' : ''}`}
      style={{ ...at(bounds), fontSize: juceHeight(size), color: colour, opacity: enabled ? 1 : DISABLED_ALPHA }}
    >
      <FittedText text={text} width={bounds.width - 2 * LABEL_INSET} centred={align !== 'left'} />
    </div>
  );
}
