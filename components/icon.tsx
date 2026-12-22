'use client';

import { resolveIcon } from './icon-resolver';
import type { ReactNode } from 'react';

interface IconProps {
  icon: ReactNode;
  className?: string;
}

/** Renders an icon element resolved on the server by lib/icons.ts. */
export function Icon({ icon, className }: IconProps) {
  const resolved = resolveIcon(icon);
  if (!resolved) return null;

  return className ? <span className={className}>{resolved}</span> : resolved;
}
