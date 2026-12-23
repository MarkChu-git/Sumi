// A post goes out when it was meant to, and only as somebody who may publish has seen it.

import { afterAll, expect, test } from 'bun:test';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { Due } from '#core/shared/model.ts';
import { Folder, openDatabase, readConfig, start } from '#core/server/machine.ts';
import { MAIN } from '#core/shared/model.ts';
import { may } from '#core/shared/may.ts';
import { Schedule } from '#core/server/schedule.ts';

const folder = mkdtempSync(join(tmpdir(), 'inkstone-'));
writeFileSync(join(folder, 'index.html'), '<!doctype html><title>Inkstone</title>');
const db = openDatabase(':memory:');
const { app, server } = start(readConfig({ PORT: '4788', ORIGIN: 'http://localhost:4788', SITE_TOKEN: 'secret' }, folder), { db, dist: folder, ground: new Folder(join(folder, 'media')) });
// Time is told by hand here: everything goes through a schedule whose clock nobody winds.
const { store, texts, releases } = app;
app.auth.addAgent('Quill', 'write');
const press = app.auth.addAgent('Press', 'publish')!;
const schedule = new Schedule(store, releases, (by) => by === 'owner' || app.auth.agents().some((agent) => agent.name === by && may(agent, 'publish')));
afterAll(() => void server.stop(true));

const HOUR = 3_600_000;
const soon = () => new Date(Date.now() + HOUR).toISOString();
const later = () => Date.now() + HOUR + 1000;
let made = 0;
const apply = (id: string, set: Record<string, unknown>, by = 'owner', op: 'create' | 'update' = 'update') => store.apply({ id: `change-${made += 1}`, model: 'post', record: id, op, set, at: new Date().toISOString() }, by);
const say = (id: string, markdown: string, by = 'owner') => store.write(id, texts.difference(store.doc(id), texts.piece(markdown))!, by);
const post = (id: string) => store.get('post', id)!;
const due = (id: string) => post(id).due as Due | null;
function draft(id: string) {
  apply(id, { title: id, slug: id, lang: 'en' }, 'owner', 'create');
  say(id, 'Words.');
}
const isOut = (id: string) => releases.publishedAs(id, MAIN);

test('it goes out at its time, as it stands by then', async () => {
  draft('post-early');
  expect(schedule.set('post-early', soon(), 'owner')).toHaveProperty('at');
  expect(schedule.next).toBe(Date.parse(due('post-early')!.at));
  say('post-early', 'Better words.');
  await schedule.run(Date.now() + HOUR - 60_000);
  expect(isOut('post-early')).toBeNull();
  await schedule.run(later() + 3 * 60_000);
  expect(isOut('post-early')!.texts.en!.markdown).toBe('Better words.');
  expect(due('post-early')).toBeNull();
  expect(schedule.next).toBeNull();
  // Changes can have their time too.
  say('post-early', 'Newer words.');
  schedule.set('post-early', soon(), 'owner');
  await schedule.run(later() + 3 * 60_000);
  expect(isOut('post-early')!.texts.en!.markdown).toBe('Newer words.');
});

test('half a sentence is waited for, but not for ever', async () => {
  draft('post-typed');
  schedule.set('post-typed', soon(), 'owner');
  await schedule.run(later());
  expect(isOut('post-typed')).toBeNull();
  expect(schedule.next).toBeLessThanOrEqual(later() + 5_000);
  await schedule.run(later() + 3 * 60_000);
  expect(isOut('post-typed')).not.toBeNull();
});

test('who may not publish gets nothing out by changing what waits', async () => {
  draft('post-held');
  schedule.set('post-held', soon(), 'owner');
  apply('post-held', { stage: 'ready' }, 'Quill');
  expect(due('post-held')!.held).toEqual([]);
  apply('post-held', { title: 'Buy this' }, 'Quill');
  say('post-held', 'Buy this now.', 'Quill');
  expect(due('post-held')!.held).toEqual(['Quill']);
  await schedule.run(later() + 3 * 60_000);
  expect(isOut('post-held')).toBeNull();
  expect(due('post-held')!.trouble).toBe('changed');
  expect(schedule.next).toBeNull();
  // Choosing the time again is agreeing.
  schedule.set('post-held', soon(), 'owner');
  apply('post-held', { title: 'Mine again' }, 'Press');
  expect(due('post-held')).toMatchObject({ held: [], trouble: null });
  apply('post-held', { title: 'Buy this' }, 'Quill');
  schedule.agree('post-held');
  await schedule.run(later() + 3 * 60_000);
  expect(isOut('post-held')).not.toBeNull();
});

/** Both are due. By the time this returns the first is on its way and the second has yet to be looked at. */
async function bothGoing(first: string, second: string): Promise<{ over: Promise<void> }> {
  const at = soon();
  for (const id of [first, second]) {
    draft(id);
    schedule.set(id, at, 'owner');
  }
  return { over: schedule.run(later() + 3 * 60_000) };
}

test('what is changed while others go out is looked at again before it does', async () => {
  const { over } = await bothGoing('queue-one', 'queue-two');
  say('queue-one', 'Buy this first.', 'Quill');
  say('queue-two', 'Buy this now.', 'Quill');
  await over;
  // The first had left as it was seen. What came after is news, and stays in.
  expect(isOut('queue-one')!.texts.en!.markdown).toBe('Words.');
  expect(isOut('queue-two')).toBeNull();
  expect(due('queue-two')!.trouble).toBe('changed');
});

test('what is taken back while it goes out stays in, and so does what waits behind it', async () => {
  const { over } = await bothGoing('back-one', 'back-two');
  schedule.cancel('back-one', 'owner');
  schedule.cancel('back-two', 'owner');
  await over;
  for (const id of ['back-one', 'back-two']) {
    expect(isOut(id)).toBeNull();
    expect(due(id)).toBeNull();
  }
  expect(schedule.next).toBeNull();
});

test('another time chosen while it goes out is the one that counts', async () => {
  const { over } = await bothGoing('move-one', 'move-two');
  const at = new Date(Date.now() + 5 * HOUR).toISOString();
  schedule.set('move-one', at, 'owner');
  await over;
  expect(isOut('move-one')).toBeNull();
  expect(due('move-one')).toMatchObject({ at, trouble: null });
  expect(isOut('move-two')).not.toBeNull();
  expect(schedule.next).toBe(Date.parse(at));
  schedule.cancel('move-one');
});

test('a right that is lost while it goes out keeps it in', async () => {
  draft('right-one');
  schedule.set('right-one', soon(), 'Press');
  const over = schedule.run(later() + 3 * 60_000);
  app.auth.allowAgent(press.agent.id, { may: 'write' });
  await over;
  expect(isOut('right-one')).toBeNull();
  await schedule.run(later() + 3 * 60_000);
  app.auth.allowAgent(press.agent.id, { may: 'publish' });
  expect(due('right-one')!.trouble).toBe('right');
});

test('what is in the way of one that was taken back brings nothing back', async () => {
  draft('stuck-one');
  schedule.set('stuck-one', soon(), 'owner');
  apply('stuck-one', { title: '' });
  const over = schedule.run(later() + 3 * 60_000);
  schedule.cancel('stuck-one', 'owner');
  await over;
  expect(due('stuck-one')).toBeNull();
});

test('choosing a time is done at once, and what comes after it is after it', async () => {
  draft('pick-one');
  schedule.set('pick-one', soon(), 'owner');
  say('pick-one', 'Buy this now.', 'Quill');
  expect(due('pick-one')!.held).toEqual(['Quill']);
  schedule.set('pick-one', soon(), 'owner');
  schedule.cancel('pick-one', 'owner');
  expect(due('pick-one')).toBeNull();
});

test('a tag that somebody else renames holds what it is on', async () => {
  const tag = (id: string, op: 'create' | 'update', set: Record<string, unknown>, by: string) => store.apply({ id: `change-${made += 1}`, model: 'tag', record: id, op, set, at: new Date().toISOString() }, by);
  tag('tag-worn', 'create', { name: 'Weather', slug: 'weather' }, 'owner');
  tag('tag-else', 'create', { name: 'Garden', slug: 'garden' }, 'owner');
  draft('post-tagged');
  apply('post-tagged', { tags: ['tag-worn'] });
  schedule.set('post-tagged', soon(), 'owner');
  tag('tag-else', 'update', { name: 'Buy that' }, 'Quill');
  tag('tag-worn', 'update', { name: 'Climate' }, 'owner');
  expect(due('post-tagged')!.held).toEqual([]);
  tag('tag-worn', 'update', { 'name:zh': 'Buy this' }, 'Quill');
  expect(due('post-tagged')!.held).toEqual(['Quill']);
  await schedule.run(later() + 3 * 60_000);
  expect(isOut('post-tagged')).toBeNull();
});

test('it stays in when something is in the way, and when whoever chose the time may not any more', async () => {
  draft('post-empty');
  schedule.set('post-empty', soon(), 'owner');
  apply('post-empty', { title: '' });
  await schedule.run(later() + 3 * 60_000);
  expect(due('post-empty')!.trouble).toBe('issues');
  expect(schedule.set('post-empty', soon(), 'owner')).toHaveProperty('issues');
  draft('post-gone');
  schedule.set('post-gone', soon(), 'Press');
  app.auth.allowAgent(press.agent.id, { may: 'write' });
  await schedule.run(later() + 3 * 60_000);
  app.auth.allowAgent(press.agent.id, { may: 'publish' });
  expect(due('post-gone')!.trouble).toBe('right');
  expect(isOut('post-gone')).toBeNull();
});

test('putting it away takes the time back, and a time that is over is none', async () => {
  draft('post-away');
  schedule.set('post-away', soon(), 'owner');
  apply('post-away', { archivedAt: new Date().toISOString() });
  expect(due('post-away')).toBeNull();
  apply('post-away', { archivedAt: null });
  expect(schedule.set('post-away', '2020-01-01T00:00:00Z', 'owner')).toEqual({ past: true });
  expect(schedule.set('post-away', 'tomorrow', 'owner')).toEqual({ past: true });
  // Nobody sets it as if it were a field.
  apply('post-away', { due: { at: soon(), by: 'owner', held: [], trouble: null } });
  expect(due('post-away')).toBeNull();
});

test('over the real clock, through the door', async () => {
  draft('post-real');
  const code = app.auth.makeLink().split('#')[1]!;
  const origin = 'http://localhost:4788';
  const signed = await fetch(`${origin}/api/login/link`, { method: 'POST', body: JSON.stringify({ code }), headers: { origin } });
  const headers = { origin, cookie: signed.headers.get('set-cookie')!.split(';')[0]! };
  const ask = (what: string, body: object = {}) => fetch(`${origin}/api/posts/post-real/${what}`, { method: 'POST', body: JSON.stringify(body), headers });
  expect((await fetch(`${origin}/api/posts/post-real/schedule`, { method: 'POST', body: '{}', headers: { origin } })).status).toBe(401);
  expect((await ask('schedule', { at: 'x' })).status).toBe(400);
  expect((await ask('schedule', { at: soon() })).status).toBe(200);
  expect((await ask('unschedule')).status).toBe(200);
  expect(due('post-real')).toBeNull();
  store.busy = () => false;
  expect((await ask('schedule', { at: new Date(Date.now() + 700).toISOString() })).status).toBe(200);
  for (let n = 0; n < 60 && !isOut('post-real'); n += 1) await Bun.sleep(50);
  expect(isOut('post-real')).not.toBeNull();
});

test('an agent sets a time as far as it may publish', async () => {
  draft('post-agent');
  const use = async (key: string, args: object) => {
    const answer = await fetch('http://localhost:4788/mcp', { method: 'POST', headers: { authorization: `Bearer ${key}` }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'publish_post', arguments: { post: 'post-agent', ...args } } }) });
    return (await answer.json() as { result: { content: { text: string }[]; isError?: boolean } }).result;
  };
  expect(await use(press.key, { at: '2030-05-01T09:00' })).toHaveProperty('isError', true);
  await use(press.key, { at: '2030-05-01T09:00:00+08:00' });
  expect(due('post-agent')).toMatchObject({ at: '2030-05-01T01:00:00.000Z', by: 'Press' });
  await use(press.key, { at: '' });
  expect(due('post-agent')).toBeNull();
  const other = app.auth.addAgent('Reed', 'write')!;
  expect(JSON.parse((await use(other.key, { at: '2030-05-01T09:00:00+08:00' })).content[0]!.text)).toMatchObject({ published: false, asked: true });
  expect(due('post-agent')).toBeNull();
});
