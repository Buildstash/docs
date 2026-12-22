'use client';

import type { ReactNode } from 'react';

/**
 * Icons reach client components ready-made: lib/icons.ts turns icon names
 * into elements on the server, so no icon library is bundled for the
 * browser. They can arrive as elements or as lazy references from the RSC
 * payload, so anything other than a string is rendered as it is. A string
 * means a name skipped that step.
 */
export function resolveIcon(icon: ReactNode): ReactNode {
  if (typeof icon === 'string') {
    if (process.env.NODE_ENV !== 'production') {
      console.warn(`[icon-resolver] Icon "${icon}" reached the client as a name. Resolve it with iconFromName() from lib/icons.ts.`);
    }
    return null;
  }
  return icon ?? null;
}

export function ResolvedIcon({ icon, className }: { icon: ReactNode; className?: string }) {
  const element = resolveIcon(icon);
  if (!element) return null;

  return <span className={className}>{element}</span>;
}
