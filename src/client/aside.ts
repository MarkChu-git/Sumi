// What of the sidebar somebody left out of it. It is still there by its key and
// by searching. The way back is in the same menu, and in the settings as long
// as anything is left out.

import * as React from 'react';

import { isLent } from '#core/shared/model.ts';
import { t } from '#core/shared/words.ts';
import type { World } from './library.tsx';
import { SHELF_NAMES } from './parts.tsx';
import { prefer, prefs } from './prefs.ts';
import { SpaceIcon, spaceName, spacesOf } from './spaces.tsx';
import { say, type MenuItem } from './ui/ui.tsx';

const LINKS: Record<string, string> = { tags: t('Tags'), templates: t('Templates'), trash: t('Trash'), site: t('View site'), github: 'GitHub' };

function hide(id: string, hidden = true): void {
  const without = prefs().hidden.filter((other) => other !== id);
  prefer({ hidden: hidden ? [...without, id] : without });
}

/** Each of those left out, to bring it back. One that is gone altogether is not among them. */
export function leftOut(world: World): MenuItem[] {
  const spaces = spacesOf(world).filter(({ id }) => !isLent(id));
  return prefs().hidden.flatMap((id): MenuItem[] => {
    const space = spaces.find((other) => other.id === id);
    const label = space ? spaceName(space) : LINKS[id] ?? (id in SHELF_NAMES ? SHELF_NAMES[id as keyof typeof SHELF_NAMES] : undefined);
    return label === undefined ? [] : [{ id: `show-${id}`, label, icon: space ? React.createElement(SpaceIcon, { space }) : undefined, run: () => hide(id, false) }];
  });
}

/** For the menu of whatever has a row there. */
export function hideItems(world: World, id: string): MenuItem[] {
  const out = leftOut(world);
  return [
    prefs().hidden.includes(id) ? { id: 'show', label: t('Show in sidebar'), icon: 'eye', run: () => hide(id, false) } : {
      id: 'hide', label: t('Hide from sidebar'), icon: 'hidden',
      run: () => { hide(id); say(t('Hidden from the sidebar'), { action: { label: t('Undo'), run: () => hide(id, false) } }); },
    },
    ...(out.length ? [{ id: 'left-out', label: t('Show hidden'), icon: 'eye', more: out } satisfies MenuItem] : []),
  ];
}
