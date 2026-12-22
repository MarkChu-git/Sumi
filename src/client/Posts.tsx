import * as React from 'react';

import { bodyId, isBack, isDeferred, isLent, type Post } from '../shared/model.ts';
import type { Prefs } from '../shared/prefs.ts';
import { atWidth } from '../shared/pictures.ts';
import { locale, t } from '../shared/words.ts';
import { newPost, postMenu } from './actions.ts';
import type { Glimpse } from './glimpses.ts';
import { Icon } from './icons.tsx';
import { allows, titleOf, useGlimpses, usePosts, useTags, useToday, useWorld } from './library.tsx';
import { byNeed, type Need } from './needs.ts';
import { Head } from './Head.tsx';
import { dateOf, Dot, inOrder, inShelf, SHELF_NAMES, STATE_NAMES, useStanding, useStandingWords, type Standing } from './parts.tsx';
import { usePrefs } from './prefs.ts';
import { go, Link, to, type Shelf } from './route.ts';
import { KEYS, rowKeys } from './shortcuts.ts';
import { drag, shelvesOf, spaceName, useSpaces } from './spaces.tsx';
import { pictureUrl } from './sync/files.ts';
import { openMenu } from './ui/Over.tsx';
import { Ink } from './ui/Ink.tsx';
import { Button, Menu, moment, Pop } from './ui/ui.tsx';
import { Img } from './ui/Img.tsx';
import { useNeeds, Waiting } from './Waiting.tsx';
import { useWants, Wants } from './Wants.tsx';

const inMonth = new Intl.DateTimeFormat(locale, { month: 'short' });
const EMPTY: Partial<Record<Shelf, string>> = { all: t('Blank paper'), drafts: t('No drafts'), published: t('Nothing published yet') };
const year = new Intl.DateTimeFormat(locale, { year: 'numeric' });
/** `steps`: drafts by how far along they are, where there is nothing but them. */
const groupOf = (post: Post, steps: boolean) => (post.live ? year.format(new Date(post.publishedAt!)) : post.archivedAt ? SHELF_NAMES.archived : isDeferred(post) ? SHELF_NAMES.deferred : steps ? STATE_NAMES[post.due ? 'due' : post.stage] : SHELF_NAMES.drafts);

/** Its picture, or nothing at all when it will not open. */
function Cover({ src }: { src: string }) {
  const [bad, setBad] = React.useState<string | null>(null);
  if (bad === src) return null;
  return <Img className="entry-cover" src={atWidth(src, 480)} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable={false} onError={() => setBad(src)} />;
}

const STILL: ReadonlySet<Standing> = new Set(['writing', 'live', 'archived']);
export function Entry({ post, tags, glimpse, steps, needs }: { post: Post; tags: Map<string, string>; glimpse: Glimpse | undefined; steps: boolean; needs: Need[] }) {
  const world = useWorld();
  const standing = useStanding(post);
  const words = useStandingWords(post);
  const back = isBack(post, useToday());
  const cover = pictureUrl(post.shareImage || glimpse?.picture || '');
  const mine = post.tags.filter((id) => tags.has(id));
  const date = dateOf(post);
  return (
    <li className="entry" draggable onDragStart={(event) => drag(event, post)} {...rowKeys(() => postMenu(world, post), titleOf(post))} onContextMenu={(event) => openMenu(event, postMenu(world, post), titleOf(post))}>
      <time className="entry-date" dateTime={date} title={moment(date)}><b>{new Date(date).getDate()}</b><span>{inMonth.format(new Date(date))}</span></time>
      <div className="entry-text">
        <h3 className="entry-title">
          <Link to={to.post(post.id)} lang={post.lang}>{titleOf(post)}</Link>
          {post.featured && <span className="entry-mark" title={t('Pinned')}><Icon name="pin" size={14} /></span>}
          {post.visibility === 'unlisted' && <span className="entry-mark" title={t('Unlisted')}><Icon name="hidden" size={14} /></span>}
        </h3>
        <p className="entry-opening" lang={post.lang}>{post.excerpt || glimpse?.opening || ''}</p>
      </div>
      <div className="entry-foot">
        {/* Most are being written, or out and settled, and those say nothing. */}
        {(back || standing === 'deferred' || post.due || !(steps || STILL.has(standing))) && <span className="entry-state" data-state={standing}><Dot state={back ? 'deferred' : standing} /><span>{words}</span></span>}
        <Waiting post={post} needs={needs} known={standing === 'news'} />
        {mine.length > 0 && <span className="entry-tags">{mine.map((id) => <Link key={id} to={to.tag(id)}>{tags.get(id)}</Link>)}</span>}
      </div>
      {cover && <Cover src={cover} />}
      <span className="entry-more">
        <Pop label={titleOf(post)} placement="bottom-end" button={(props) => <Button icon="more" label={t('More')} {...props} />}>
          {(close) => <Menu items={postMenu(world, post)} onDone={close} />}
        </Pop>
      </span>
    </li>
  );
}

/** What of each post is in the list, as whoever is here likes it: styles.css leaves the rest out. */
export const howListed = ({ dense, covers, openings, tags }: Prefs) => ({ 'data-dense': dense || undefined, 'data-no-covers': !covers || undefined, 'data-no-openings': !openings || undefined, 'data-no-tags': !tags || undefined });

/** Posts one under the other, by year once they are out. `steps`: only drafts, by how far along they are. `urgent`: only what waits for somebody here, the most pressing first. */
export function Entries({ posts, steps = false, urgent = false, named = false }: { posts: Post[]; steps?: boolean; urgent?: boolean; /** There is more than posts in it. */ named?: boolean }) {
  const tags = useTags();
  const glimpses = useGlimpses();
  const names = React.useMemo(() => new Map(tags.map((tag) => [tag.id, tag.name])), [tags]);
  const needs = useNeeds();
  const groups = urgent ? new Map(posts.length ? [[named ? t('Posts@site') : '', posts.toSorted(byNeed(needs))]] : []) : Map.groupBy(inOrder(posts), (post) => groupOf(post, steps));
  return (
    <>
      {[...groups].map(([name, list]) => (
        <section key={name}>
          {name && (urgent || groups.size > 1 || list[0]!.live) && <h2>{name}</h2>}
          <ul>{list.map((post) => <Entry key={post.id} post={post} tags={names} glimpse={glimpses[bodyId(post, post.lang)]} steps={steps} needs={needs.get(post.id) ?? []} />)}</ul>
        </section>
      ))}
    </>
  );
}

export function Posts({ space: at, shelf, sideOpen }: { space: string; shelf: Shelf; sideOpen: boolean }) {
  const world = useWorld();
  const prefs = usePrefs();
  const space = useSpaces().find(({ id }) => id === at);
  const all = usePosts();
  // What was shared one by one is one list, whatever each is for.
  const posts = all.filter((post) => post.space === at || (isLent(at) && isLent(post.space)));
  const needs = useNeeds();
  const wants = useWants(at);
  const today = useToday();
  const within = (id: Shelf) => (id === 'waiting' ? posts.filter((post) => needs.has(post.id)) : posts.filter((post) => inShelf(id, post, today)));
  const shown = within(shelf);
  const asked = shelf === 'waiting' ? wants : [];
  const notes = space?.kind === 'notes';
  const name = notes ? spaceName(space) : SHELF_NAMES.all;
  const writes = allows(world, 'write', at);
  const begin = () => newPost(world, { space: at });
  if (!space) return <><Head sideOpen={sideOpen}>{null}</Head>{world.sync.status !== 'starting' && <div className="blank"><p>{t('Nothing here yet')}</p></div>}</>;
  return (
    <>
      <Head sideOpen={sideOpen}>
        {/* The sidebar has these, as long as it is there. */}
        {sideOpen ? <h1 className="head-title">{shelf === 'all' ? name : SHELF_NAMES[shelf]}</h1> : (
          <div className="tabs" role="group" aria-label={spaceName(space)}>
            {(['all', ...shelvesOf(space.kind)] as Shelf[]).map((id) => {
              const count = within(id).length + (id === 'waiting' ? wants.length : 0);
              if (!count && id !== 'all' && id !== shelf) return null;
              return <button key={id} type="button" aria-pressed={shelf === id} onClick={() => go(to.shelf(id, at))}>{id === 'all' ? name : SHELF_NAMES[id]}<span className="tab-count">{count}</span></button>;
            })}
          </div>
        )}
        <span className="head-space" />
        {!sideOpen && writes && <Button icon="compose" kind="plain" shortcut={KEYS.create} className="head-new" onClick={begin}>{notes ? t('New note') : t('New post')}</Button>}
      </Head>
      <div className="scroll">
        {shown.length || asked.length ? <div className="entries" {...howListed(prefs)}><Wants wants={asked} /><Entries posts={shown} steps={shelf === 'drafts'} urgent={shelf === 'waiting'} named={asked.length > 0} /></div> : (
          <div className="blank blank-ink">
            <Ink />
            <h2>{notes ? t('No notes yet') : EMPTY[shelf] ?? t('Nothing here yet')}</h2>
            {writes && (shelf === 'all' || shelf === 'drafts') && <Button kind="main" onClick={begin}>{notes ? t('New note') : t('New post')}</Button>}
            {!notes && writes && !posts.length && <Link to={to.settings('data')}>{t('Import')}</Link>}
          </div>
        )}
      </div>
    </>
  );
}
