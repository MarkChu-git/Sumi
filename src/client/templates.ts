// Beginning a post as a template, and keeping one to begin others as. A template
// is a post like any other but for `keptAs`: it is written in the same editor,
// and what begins as it has a copy.

import type { Editor, JSONContent } from '@tiptap/core';
import { Node as ProseMirrorNode } from '@tiptap/pm/model';

import { bodyId, inLang, langsOf, MAIN, newLangs, NEW_POST, type KeptAs, type Post, type PostFields } from '#core/shared/model.ts';
import { begunAs, blanksFor, builtIns, fill, filled, type BuiltIn } from '#core/shared/templates.ts';
import { t } from '#core/shared/words.ts';
import { newPost, toName } from './actions.ts';
import { allows, postsOf, roomOf, type World } from './library.tsx';
import { write } from './outside/text.ts';
import { go, to } from './route.ts';
import { openTo } from './spaces.tsx';
import { say } from './ui/ui.tsx';

/** One of somebody's own, or one that is there from the start. */
export type Template = Post | BuiltIn;
const isOwn = (template: Template): template is Post => 'keptAs' in template;

/** All there are to begin as, one's own first. Of two that go by the same name, one's own took the other's place. */
export function templatesOf({ sync }: Pick<World, 'sync'>): Template[] {
  const own = postsOf(sync.posts, 'template').filter(({ title }) => title.trim());
  const named = new Set(own.map(({ title }) => title.trim().toLowerCase()));
  return [...own, ...builtIns(sync.settings.languages[0]!).filter(({ title }) => !named.has(title.toLowerCase()))];
}
export const titleIn = (template: Template): string => template.title.trim() || t('Untitled');
export const iconOf = (template: Template) => (isOwn(template) ? 'template' : template.icon as 'book');

/** Where something is kept that belongs to what is in this space: there, or wherever they may write. */
export const keepsIn = (world: World, space: string): string | null => (allows(world, 'write', space) ? space : openTo(world)[0]?.id ?? null);

const blanksIn = ({ sync, library }: World, post: Pick<Post, 'authors'>, lang: string) => {
  const blanks = blanksFor(post, sync.settings, lang);
  // Where no authors are listed, whoever writes it is the one.
  return { ...blanks, author: blanks.author || library.person?.name || '' };
};

/** A text as it is kept, for a language. Null where there is none in it. */
async function textIn({ sync, read }: World, template: Template, lang: string, main: boolean): Promise<JSONContent | null> {
  if (!isOwn(template)) return main ? { type: 'doc', content: template.content } : null;
  if (!main && !langsOf(template).includes(lang)) return null;
  return sync.glance(bodyId(template, langsOf(template).includes(lang) ? lang : template.lang), (doc) => read(doc).toJSON() as JSONContent);
}

async function put({ sync, schema }: World, body: string, text: JSONContent): Promise<void> {
  const held = sync.open(body);
  await held.ready;
  write(held.doc, ProseMirrorNode.fromJSON(schema, text));
  held.release();
}

/**
 * Gives a post that is still blank all a template has. What somebody has set or
 * called it already stays. `editor`: where its text is open, so that one step
 * back takes it out again.
 */
export async function beginAs(world: World, post: Post, template: Template, editor?: Editor | null): Promise<void> {
  const { sync } = world;
  const line = (text: string, lang: string) => fill(text, blanksIn(world, post, lang));
  const same = !isOwn(template) || template.lang === post.lang;
  const fields: Partial<PostFields> = isOwn(template) ? begunAs(template, template.space === post.space, line) : {};
  if (isOwn(template) && !same) {
    for (const key of Object.keys(fields)) if (key.includes(':') && !key.startsWith('own:')) delete fields[key as 'title:en'];
    fields.title = line(inLang(template, 'title', post.lang) || template.title, post.lang);
  } else if (!isOwn(template)) Object.assign(fields, { title: line(template.title, post.lang), sheet: template.sheet ?? null });
  const isSet = (key: string) => { const now = post[key as 'title']; return Boolean(now) && JSON.stringify(now) !== JSON.stringify(NEW_POST[key as 'title']); };
  const set = Object.fromEntries(Object.entries(fields).filter(([key]) => !isSet(key))) as Partial<PostFields>;
  // A note comes in the one language it is written in.
  const langs = isOwn(template) && same && roomOf(world, post).kind === 'site' ? [...new Set([...post.langs, ...template.langs])] : post.langs;
  sync.update('post', post.id, { ...set, ...(langs.length > post.langs.length ? { langs } : {}) });
  for (const lang of [post.lang, ...langs]) {
    const main = lang === post.lang;
    const text = await textIn(world, template, lang, main);
    if (!text) continue;
    const said = filled(text, blanksIn(world, post, lang));
    if (main && editor) editor.commands.setContent(said, { emitUpdate: true });
    else await put(world, bodyId(post, lang), said);
  }
}

/** A new post as a template has it, with its title to be written over. */
export async function newAs(world: World, template: Template, space?: string): Promise<void> {
  const where = keepsIn(world, space ?? (isOwn(template) ? template.space : MAIN));
  const { sync } = world;
  const site = sync.spaces.find(({ id }) => id === where)?.kind === 'site';
  const id = where && newPost(world, { space: where, ...(isOwn(template) ? { ...newLangs(sync.settings, template.lang), ...(site ? {} : { langs: [] }) } : {}) });
  if (!id) return;
  toName(id);
  const post = sync.posts.find((one) => one.id === id)!;
  await beginAs(world, post, template);
}

/** Begins something to be used again, and opens it. `like`: with what one that is there from the start holds. */
export async function newKept(world: World, keptAs: KeptAs, like?: BuiltIn): Promise<void> {
  const space = keepsIn(world, MAIN);
  if (!space) return;
  const id = world.sync.createPost({ keptAs, space, lang: world.sync.settings.languages[0]!, langs: [], title: like?.title ?? '', sheet: like?.sheet ?? null });
  if (like) await put(world, id, { type: 'doc', content: like.content });
  go(to.post(id));
}

/** Keeps a copy of a post to begin others as. The post itself stays what it is. */
export async function keepAsTemplate(world: World, post: Post): Promise<void> {
  const { sync } = world;
  const space = keepsIn(world, post.space);
  if (!space) return;
  const texts = await Promise.all(langsOf(post).map(async (lang) => [lang, (await textIn(world, post, lang, lang === post.lang))!] as const));
  if (waits(texts.map(([, text]) => text))) return;
  const { lang, langs } = post;
  const id = sync.createPost({ ...begunAs(post, space === post.space), keptAs: 'template', space, lang, langs });
  const kept = { id, lang };
  await Promise.all(texts.map(([code, text]) => put(world, bodyId(kept, code), text)));
  say(t('Template saved'), { action: { label: t('Open'), run: () => go(to.post(id)) } });
}

/** A file that is still on its way has no name yet that another text could show it by. Says so. */
function waits(content: unknown): boolean {
  const does = JSON.stringify(content).includes('"local:');
  if (does) say(t('A file is still uploading'), { bad: true });
  return does;
}

// --- Snippets --------------------------------------------------------------------

/** One by this name, whoever keeps it. */
export const snippetCalled = ({ sync }: World, name: string): Post | undefined => {
  const said = name.trim().toLowerCase();
  return postsOf(sync.posts, 'snippet').find(({ title }) => title.trim().toLowerCase() === said);
};

/** Keeps these blocks under a name. One that goes by it already holds them from then on. */
export async function keepSnippet(world: World, name: string, from: Post | undefined, content: JSONContent[]): Promise<void> {
  const { sync } = world;
  if (waits(content)) return;
  const there = snippetCalled(world, name);
  const space = keepsIn(world, from?.space ?? MAIN);
  const id = there?.id ?? (space && sync.createPost({ keptAs: 'snippet', space, lang: from?.lang ?? sync.settings.languages[0]!, langs: [], title: name.trim() }));
  if (!id) return;
  await put(world, id, { type: 'doc', content });
  say(there ? t('Snippet replaced') : t('Snippet saved'), { action: { label: t('Open'), run: () => go(to.post(id)) } });
}

/** What a snippet holds, with its blanks written in for the text it goes into. */
export async function snippetFor(world: World, snippet: Post, into: Post | undefined, lang: string): Promise<JSONContent[]> {
  const text = await textIn(world, snippet, snippet.lang, true);
  // One that goes into another of its kind keeps its blanks: they are for whoever uses that.
  return (into?.keptAs ? text! : filled(text!, blanksIn(world, into ?? { authors: [] }, lang))).content ?? [];
}
