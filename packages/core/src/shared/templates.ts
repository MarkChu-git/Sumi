// What a post can begin as, and what is put into one again and again. Both are
// texts like any other, kept apart by `keptAs`: a post begun as a template has
// a copy of all it holds, and nothing leads back from there.

import type { JSONContent } from '@tiptap/core';

import { authorsOf, BY_LANGUAGE, isField, NEW_POST, type Post, type PostFields, type SettingsFields } from './model.ts';
import type { PageSetup } from './sheet.ts';

/** What is written in where it is used: `{date}` and `{author}`. */
export interface Blanks { date: string; author: string }
const BLANK = /\{(date|author)\}/gu;

export const blanksFor = (post: Pick<Post, 'authors'>, settings: Pick<SettingsFields, 'authors'>, lang: string, zone?: string, now = new Date()): Blanks => ({
  date: new Intl.DateTimeFormat(lang, { dateStyle: 'long', ...(zone ? { timeZone: zone } : {}) }).format(now),
  author: authorsOf(post, settings)[0]?.name ?? '',
});

export const fill = (text: string, blanks: Blanks): string => text.replace(BLANK, (_, name: keyof Blanks) => blanks[name]);

/** A text with its blanks written in. What is code stays as it is, since braces mean something there. */
export function filled(node: JSONContent, blanks: Blanks): JSONContent {
  if (node.type === 'codeBlock') return node;
  if (node.type === 'text') return node.marks?.some(({ type }) => type === 'code') ? node : { ...node, text: fill(node.text ?? '', blanks) };
  // One that held nothing but an empty blank would be a piece of text without any.
  return node.content ? { ...node, content: node.content.map((one) => filled(one, blanks)).filter((one) => one.type !== 'text' || one.text) } : node;
}

/** What makes one post that one and no other, or says who had a hand in it. */
const ITS_OWN = new Set(['authors', 'credits', 'canonical', 'space', 'under', 'order', 'slug', 'status', 'stage', 'deferred', 'publishedAt', 'archivedAt', 'keptAs', 'lang', 'langs']);

/**
 * What a post begun as this one has from it, besides its text: every field that
 * says something. `there`: it is kept in the same space, whose own fields it can
 * answer. `say`: what becomes of a line in a language. As it is, when left out.
 */
export function begunAs(template: Post, there: boolean, say: (text: string, lang: string) => string = (text) => text): Partial<PostFields> {
  const was: Record<string, unknown> = { ...NEW_POST };
  return Object.fromEntries(Object.entries(template).flatMap(([key, value]) => {
    const [name, lang] = key.split(':', 2) as [string, string | undefined];
    if (ITS_OWN.has(name) || !isField('post', key) || (name === 'own' && !there) || value === null || JSON.stringify(value) === JSON.stringify(was[name] ?? '')) return [];
    return [[key, (BY_LANGUAGE as readonly string[]).includes(name) ? say(String(value), lang ?? template.lang) : value]];
  }));
}

// --- Those that are there from the start ----------------------------------------

export interface BuiltIn { id: string; icon: string; title: string; content: JSONContent[]; sheet?: PageSetup }

const words = (said: string): JSONContent[] => said.split('\n').flatMap((line, at) => [...(at ? [{ type: 'hardBreak' }] : []), ...(line ? [{ type: 'text', text: line }] : [])]);
const p = (said = ''): JSONContent => ({ type: 'paragraph', ...(said ? { content: words(said) } : {}) });
const h = (said: string): JSONContent => ({ type: 'heading', attrs: { level: 2 }, content: words(said) });
const bullets = (): JSONContent => ({ type: 'bulletList', content: [{ type: 'listItem', content: [p()] }] });
const tasks = (): JSONContent => ({ type: 'taskList', content: [{ type: 'taskItem', attrs: { checked: false }, content: [p()] }] });
const sections = (...named: string[]): JSONContent[] => named.flatMap((name) => [h(name), p()]);

/** As work that is handed in is mostly asked for. */
const HANDED_IN: PageSetup = { size: 12, spacing: 1.5, header: '{author} | {title}' };

/** Few, and each to be written over: an example of what one can hold as much as a help. */
export function builtIns(lang: string): BuiltIn[] {
  const zh = /^zh\b/iu.test(lang);
  return [
    {
      id: 'homework', icon: 'book', title: zh ? '作业' : 'Homework', sheet: HANDED_IN,
      content: zh
        ? [p('课程：\n姓名：{author}\n学号：\n日期：{date}'), ...sections('第一题', '第二题', '第三题')]
        : [p('Course: \nName: {author}\nStudent number: \nDate: {date}'), ...sections('Question 1', 'Question 2', 'Question 3')],
    },
    {
      id: 'report', icon: 'chart', title: zh ? '实验报告' : 'Lab report', sheet: { ...HANDED_IN, numbered: true },
      content: [p('{author}\n{date}'), ...(zh ? sections('目的', '方法', '结果', '讨论', '结论') : sections('Aim', 'Method', 'Results', 'Discussion', 'Conclusion'))],
    },
    {
      id: 'meeting', icon: 'people', title: zh ? '会议记录' : 'Meeting notes',
      content: zh
        ? [p('时间：{date}\n出席：'), h('议程'), bullets(), h('决定'), bullets(), h('待办'), tasks()]
        : [p('Date: {date}\nPresent: '), h('Agenda'), bullets(), h('Decisions'), bullets(), h('To do'), tasks()],
    },
  ];
}
