// What can be done with a space, and what it is like: whether it goes out, how
// it is sorted, whether its drafts say how far along they are. All of that can
// change at any time, and nothing is published or lost by it.

import { hasSteps, isByHand, MAIN, type Space } from '../shared/model.ts';
import { t } from '../shared/words.ts';
import { newPost } from './actions.ts';
import { allows, homeUrl, type World } from './library.tsx';
import { go, to } from './route.ts';
import { KEYS } from './shortcuts.ts';
import { nameSpace, spaceName, spacesOf } from './spaces.tsx';
import { sure } from './ui/Over.tsx';
import { say, type MenuItem } from './ui/ui.tsx';
import { remove } from './undo.ts';

/** What a new one in it is called. */
export const newLabel = ({ kind }: Pick<Space, 'kind'>) => (kind === 'site' ? t('New post') : t('New page'));

/** From now on what is in it goes out, once it is published. */
async function letOut({ sync }: World, space: Space): Promise<void> {
  const links = sync.posts.filter((post) => post.space === space.id && post.shared).length;
  if (links && !await sure(t('Publish {name} to a site?', { name: spaceName(space) }), t('Go on'), t('{n} shared link stops working|{n} shared links stop working', { n: links }))) return;
  sync.update('space', space.id, { kind: 'site' });
  say(t('Everything in it is a draft now'), { action: { label: t('Connect'), run: () => go(to.settings('sites')) } });
}

/** `named`: whether its name can be changed where this is opened. `left`: the page of it is open and is to be left when it goes. */
export function spaceMenu(world: World, space: Space, { named = true, left = false } = {}): MenuItem[] {
  const { sync } = world;
  const mine = sync.posts.filter((post) => post.space === space.id);
  const out = space.kind === 'site';
  const live = mine.some((post) => post.live);
  const hand = isByHand(space);
  const set = (change: Partial<Space>) => () => sync.update('space', space.id, change);
  const others = spacesOf(world).filter(({ id }) => id !== MAIN);
  const index = others.findIndex(({ id }) => id === space.id);
  const swap = (by: number) => () => {
    const next = others.toSpliced(index, 1).toSpliced(index + by, 0, space);
    next.forEach((other, order) => { if (other.order !== order + 1) sync.update('space', other.id, { order: order + 1 }); });
  };
  const items: (MenuItem | false)[] = [
    { id: 'new', label: newLabel(space), icon: 'plus', keys: KEYS.create, run: () => newPost(world, { space: space.id }) },
    named && { id: 'name', label: t('Rename'), icon: 'pencil', keys: KEYS.name, run: () => nameSpace(space.id) },
    space.id !== MAIN && {
      id: 'kind', label: t('Publish to'), icon: 'upload', apart: true,
      more: [
        { id: 'site', label: t('Website'), icon: 'globe', checked: out, run: () => { if (!out) void letOut(world, space); } },
        { id: 'notes', label: t('Stays in here'), icon: 'hidden', checked: !out, disabled: out && live, hint: out && live ? t('Unpublish first') : undefined, run: set({ kind: 'notes' }) },
      ],
    },
    {
      id: 'sort', label: t('Sort'), icon: 'swap', apart: space.id === MAIN,
      more: [
        { id: 'date', label: t('By date'), icon: 'calendar', checked: !hand, run: set({ sort: 'date' }) },
        { id: 'hand', label: t('By hand@sort'), icon: 'bullet', checked: hand, run: set({ sort: 'hand' }) },
      ],
    },
    { id: 'steps', label: t('Writing status'), icon: 'done', checked: hasSteps(space), run: set({ steps: !hasSteps(space) }) },
    out && { id: 'see', label: t('View site'), icon: 'globe', keys: KEYS.page, apart: true, run: () => void window.open(homeUrl(world.library, space), '_blank', 'noopener') },
    out && { id: 'connect', label: t('Connection'), icon: 'link', run: () => go(to.settings('sites')) },
    index > 0 && { id: 'up', label: t('Move up'), icon: 'up', apart: true, run: swap(-1) },
    index >= 0 && index < others.length - 1 && { id: 'down', label: t('Move down'), icon: 'lower', apart: index === 0, run: swap(1) },
    space.id !== MAIN && {
      id: 'delete', label: t('Delete'), icon: 'trash', keys: KEYS.remove, danger: true, apart: true, disabled: mine.length > 0, hint: mine.length ? t('Not empty') : undefined,
      run: () => { if (left) go(to.shelf()); remove(sync, 'space', space.id); },
    },
  ];
  const runs = allows(world, 'manage', true);
  return items.filter((item) => item !== false).filter(({ id }) => id === 'see' || (id === 'new' ? allows(world, 'write') : runs));
}
