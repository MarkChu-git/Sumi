// The schedule itself, with two posts that are due, while an agent that may not
// publish writes in them and the owner takes them back or chooses another time.

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { assert, choice, host, test, type Choice } from '@anomaly/tear/mbt';

import { Folder, openDatabase, readConfig, start } from '#core/server/machine.ts';
import { Schedule } from '#core/server/schedule.ts';
import { may } from '#core/shared/may.ts';
import { MAIN } from '#core/shared/model.ts';

type Act = { op: 'write' | 'cancel' | 'postpone'; id: string } | { op: 'run' };
interface Seen { out: Record<string, string | null>; due: Record<string, string | null>; takenBack: Record<string, string | null>; written: string[]; ran: boolean }

const IDS = ['post-one', 'post-two'];
const HOUR = 3_600_000;
const UNSEEN = 'Buy this now.';

async function open() {
  const folder = mkdtempSync(join(tmpdir(), 'schedule-'));
  writeFileSync(join(folder, 'index.html'), '<!doctype html><title>Sumi</title>');
  const { app, server } = start(readConfig({ PORT: '0', ORIGIN: 'http://localhost:4790', SITE_TOKEN: 'secret' }, folder), { db: openDatabase(':memory:'), dist: folder, ground: new Folder(join(folder, 'media')) });
  const { store, texts, releases } = app;
  app.auth.addAgent('Quill', 'write');
  const schedule = new Schedule(store, releases, (by) => by === 'owner' || app.auth.agents().some((agent) => agent.name === by && may(agent, 'publish')));
  const say = (id: string, markdown: string, by: string) => {
    const change = texts.difference(store.doc(id), texts.piece(markdown));
    if (change) store.write(id, change, by);
  };
  const at = new Date(Date.now() + HOUR).toISOString();
  for (const id of IDS) {
    store.apply({ id: `change-${id}`, model: 'post', record: id, op: 'create', set: { title: id, slug: id, lang: 'en' }, at: new Date().toISOString() }, 'owner');
    say(id, 'Words.', 'owner');
    const set = schedule.set(id, at, 'owner');
    // A journey from anywhere else would find nothing, and look like a good one.
    if (!set || !('at' in set)) throw new Error(`not set: ${JSON.stringify(set)}`);
  }
  return { folder, server, store, releases, schedule, say, takenBack: new Map<string, string | null>(), written: new Set<string>(), ran: false };
}
type World = Awaited<ReturnType<typeof open>>;

const isIn = (world: World, id: string) => !world.releases.publishedAs(id, MAIN) && Boolean(world.store.get('post', id)?.due);

const desk = host<World, Act, null, Seen>({
  open,
  act: async (world, act) => {
    if (act.op === 'run') {
      await world.schedule.run(Date.now() + HOUR + 4 * 60_000);
      world.ran = true;
    } else if (act.op === 'write') {
      world.written.add(act.id);
      world.say(act.id, UNSEEN, 'Quill');
    } else if (isIn(world, act.id)) {
      const at = act.op === 'cancel' ? null : new Date(Date.now() + 5 * HOUR).toISOString();
      if (at) world.schedule.set(act.id, at, 'owner');
      else world.schedule.cancel(act.id, 'owner');
      world.takenBack.set(act.id, at);
    }
    return null;
  },
  observe: async (world) => ({
    out: Object.fromEntries(IDS.map((id) => [id, world.releases.publishedAs(id, MAIN)?.texts.en?.markdown ?? null])),
    due: Object.fromEntries(IDS.map((id) => [id, world.store.get('post', id)?.due?.at ?? null])),
    takenBack: Object.fromEntries(world.takenBack),
    written: [...world.written],
    ran: world.ran,
  }),
  close: async (world) => {
    await world.server.stop(true);
    rmSync(world.folder, { recursive: true, force: true });
  },
});

export default test<Act, Record<string, never>, { desk: typeof desk }>({
  id: 'schedule',
  maxSteps: 5,
  concurrency: 3,
  hosts: { desk },
  state: () => ({}),
  choices: (): Choice<Act>[] => [choice<Act>({ op: 'run' }, 2), ...IDS.flatMap((id) => (['write', 'cancel', 'postpone'] as const).map((op) => choice<Act>({ op, id })))],
  act: (world, act) => { world.hosts.desk.send(act); },
  check: (world) => {
    const { out, due, takenBack, written, ran } = world.snapshots.desk;
    for (const id of IDS) assert(!out[id]?.includes(UNSEEN), 'nothing-unseen-goes-out', `${id}: ${out[id]}`);
    for (const [id, at] of Object.entries(takenBack)) {
      assert(out[id] === null, 'taken-back-stays-in', id);
      assert(due[id] === at, 'last-word-counts', `${id}: ${due[id]}`);
    }
    for (const id of IDS) if (ran && !(id in takenBack) && !written.includes(id)) assert(out[id] === 'Words.', 'what-is-due-goes-out', id);
  },
});
