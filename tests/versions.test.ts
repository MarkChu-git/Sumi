import { expect, test } from 'bun:test';
import * as Y from 'yjs';

import { openDatabase } from '../src/server/machine.ts';
import { Store } from '../src/server/store.ts';
import { MAIN } from '../src/shared/model.ts';

const MINUTE = 60_000;

/** A text somebody writes a letter in every ten seconds, by a clock of its own. */
function begin() {
  let clock = Date.parse('2026-03-01T08:00:00Z');
  const from = clock;
  const store = new Store(openDatabase(':memory:'), () => new Date(clock));
  store.add('post', 'post-often', { title: 'Often', space: MAIN } as never);
  const doc = new Y.Doc();
  const text = new Y.XmlText();
  const line = new Y.XmlElement('paragraph');
  line.insert(0, [text]);
  let news: Uint8Array[] = [];
  doc.on('update', (update: Uint8Array) => news.push(update));
  doc.getXmlFragment('default').insert(0, [line]);
  const put = (letter: string, by = 'owner') => { text.insert(text.length, letter); for (const update of news) store.write('post-often', update, by); news = []; };
  const write = (minutes: number, by = 'owner') => { for (const end = clock + minutes * MINUTE; clock < end; clock += 10_000) put('a', by); };
  const wait = (minutes: number) => { clock += minutes * MINUTE; };
  /** When each was put by, in minutes from the start. */
  const kept = () => store.versions('post-often').map(({ at }) => Math.floor((Date.parse(at) - from) / MINUTE)).reverse();
  return { store, write, wait, put, kept, text };
}

test('somebody who goes on writing has a version every two minutes', () => {
  const { write, kept, wait } = begin();
  write(10);
  const all = kept();
  expect(all).toHaveLength(5);
  expect(all.slice(1).every((at, index) => at - all[index]! <= 2)).toBe(true);
  // What was there when the pen was laid down is there after a short break.
  wait(3);
  write(1);
  expect(kept().at(-1)).toBe(13);
});

test('after a day one in ten minutes is left, but every one where another took over', () => {
  const { store, write, wait, put, kept } = begin();
  write(30);
  write(1, 'Agent');
  write(1);
  const before = kept();
  const turns = store.versions('post-often').filter(({ before }) => before === 'Agent').map(({ id }) => id);
  const own = store.putBy('post-often', 'owner')!;
  wait(23 * 60);
  put('b');
  expect(kept().length).toBe(before.length + 2);
  wait(2 * 60);
  put('c');
  const left = store.versions('post-often');
  expect(kept().filter((at) => at < 30)).toHaveLength(3);
  // Not those with a reason of their own.
  for (const id of [...turns, own]) expect(left.map((version) => version.id)).toContain(id);
});
