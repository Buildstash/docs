import { icons as lucideIcons } from 'lucide-react';
import * as devicons from 'devicons-react';
import * as stashicons from 'stashicons/react';
import * as stashiconsBrand from 'stashicons/react/brand';
import { createElement, type ComponentType, type ReactElement } from 'react';
import type { LoaderPlugin } from 'fumadocs-core/source';

/**
 * Turns icon names from frontmatter and config into React elements.
 *
 * Server only: never import this from a 'use client' file. Each library is
 * imported whole, which costs nothing on the server, but in client code it
 * would ship every icon to every page (about 10 MiB of JavaScript).
 *
 * Names can be prefixed with their library ("Devicons-GitlabOriginal",
 * "Lucide-Webhook", "StashiconsBrand-BrandOktaIcon") or bare, in which case
 * they are Lucide names ("Upload"). An unknown name fails the build.
 */
const libraries: Record<string, Record<string, unknown>> = {
  Lucide: lucideIcons,
  Devicons: devicons,
  Stashicons: stashicons,
  StashiconsBrand: stashiconsBrand,
};

function isComponent(value: unknown): value is ComponentType {
  // Function components (devicons) or forwardRef objects (lucide, stashicons).
  return typeof value === 'function' || (typeof value === 'object' && value !== null && '$$typeof' in value);
}

export function iconFromName(name: string): ReactElement {
  const separator = name.indexOf('-');
  const prefix = separator === -1 ? 'Lucide' : name.slice(0, separator);
  const iconName = separator === -1 ? name : name.slice(separator + 1);
  const library = libraries[prefix];
  if (!library) {
    throw new Error(`Unknown icon library "${prefix}" in icon "${name}". Use one of: ${Object.keys(libraries).join(', ')}.`);
  }

  for (const candidate of [iconName, `${iconName}Icon`, `${iconName}Original`, `${iconName}Plain`]) {
    const Icon = library[candidate];
    if (isComponent(Icon)) return createElement(Icon);
  }
  throw new Error(`Unknown icon "${name}": "${iconName}" is not in ${prefix}.`);
}

/** Loader plugin that resolves icon names in the page tree on the server. */
export function iconsPlugin(): LoaderPlugin {
  function replaceIcon<T extends { icon?: unknown }>(node: T): T {
    if (typeof node.icon === 'string') return { ...node, icon: iconFromName(node.icon) };
    return node;
  }

  return {
    name: 'buildstash:icons',
    transformPageTree: {
      file: replaceIcon,
      folder: replaceIcon,
      separator: replaceIcon,
    },
  };
}
