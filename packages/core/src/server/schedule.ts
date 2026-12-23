// Posts that go out by themselves at a time somebody chose. What goes out is the
// post as it stands then, so whoever may not publish must not get words out by
// changing one that is waiting: after them it stays until somebody has agreed.

import { isPerson, outward, postOfBody, type Post } from '../shared/model.ts';
import type { Issue } from '../shared/checks.ts';
import type { Releases } from './release.ts';
import type { Store } from './store.ts';

/** How long half a sentence is waited for. */
const PATIENCE_MS = 2 * 60_000;
const SOON_MS = 5_000;
const LATER_MS = 60_000;

export class Schedule {
  /** When there is something to do, if ever. Whoever keeps the time looks here. */
  next: number | null = null;
  private running = false;

  /** `lets`: whether somebody may publish what is in this space, as things are now. */
  constructor(private store: Store, private releases: Releases, private lets: (by: string, space: string) => boolean) {
    store.onActions((actions) => {
      const mine = actions.filter(({ model, op, set }) => model === 'post' && (op === 'delete' || Object.keys(set).length));
      for (const { record, set, by } of mine) {
        const post = store.get('post', record);
        if (!post?.due || 'due' in set) continue;
        if (post.archivedAt || store.kindOf(post) !== 'site') this.cancel(record);
        else if (Object.keys(set).some((field) => field in outward(post))) this.touched(post, by);
      }
      // Its tags go out with a post, by the names they have then.
      for (const { model, record, by } of actions) {
        if (model === 'tag') for (const post of this.waiting()) if (post.tags.includes(record)) this.touched(post, by);
      }
      if (mine.some(({ op, set }) => op === 'delete' || 'due' in set)) this.count();
    });
    store.onBody(({ body, by }) => {
      const post = store.get('post', postOfBody(body));
      if (post?.due) this.touched(post, by);
    });
    this.count();
  }

  private waiting(): (Post & { due: NonNullable<Post['due']> })[] {
    return this.store.list('post').filter((post): post is Post & { due: NonNullable<Post['due']> } => Boolean(post.due && !post.due.trouble));
  }
  private count(soonest = 0): void {
    const all = this.waiting().map(({ due }) => Date.parse(due.at));
    this.next = all.length ? Math.max(soonest, Math.min(...all)) : null;
  }

  private touched(post: Post, by: string): void {
    const { due, id, space } = post;
    if (!due || by === 'server' || due.held.includes(by) || this.lets(by, space)) return;
    this.store.set('post', id, { due: { ...due, held: [...due.held, by] } });
  }

  /** Null for what never goes out. It waits for nothing, or whoever changed it meanwhile would count as agreed with. */
  set(id: string, at: string, by: string): { at: string } | { issues: Issue[] } | { past: true } | null {
    const post = this.store.get('post', id);
    const time = Date.parse(at);
    if (!post) return null;
    if (!(time > Date.now()) || time > Date.UTC(9999, 0)) return { past: true };
    if (post.archivedAt || this.store.kindOf(post) !== 'site') return null;
    const issues = this.releases.check(post).filter(({ level }) => level === 'stop');
    if (issues.length) return { issues };
    const due = { at: new Date(time).toISOString(), by, held: [], trouble: null };
    this.store.set('post', id, { due, asked: null, deferred: '' }, by);
    return { at: due.at };
  }

  cancel(id: string, by = 'server'): void {
    if (this.store.get('post', id)?.due) this.store.set('post', id, { due: null }, by);
  }

  /** Somebody who may publish has looked at what agents did to it, or at what one of them did. */
  agree(id: string, by?: string): void {
    const due = this.store.get('post', id)?.due;
    if (due?.held.length) this.store.set('post', id, { due: { ...due, held: due.held.filter((one) => (by === undefined ? isPerson(one) : one !== by)) } });
  }

  /** Costs nothing while it is nobody's time. */
  async run(now = Date.now()): Promise<void> {
    if (this.running || this.next === null || now < this.next) return;
    this.running = true;
    let soonest = 0;
    try {
      const due = this.waiting().filter((post) => Date.parse(post.due.at) <= now).sort((a, b) => a.due.at.localeCompare(b.due.at));
      for (const { id } of due) {
        const wait = await this.send(id, now);
        if (wait) soonest = now + wait;
      }
    } finally {
      this.running = false;
      this.count(soonest);
    }
  }

  /**
   * How long until it should be tried again, or 0. Everybody goes on writing while
   * others are asked, so what was read before a wait is read again after it.
   */
  private async send(id: string, now: number): Promise<number> {
    const post = this.store.get('post', id);
    const due = post?.due;
    if (!due || due.trouble || Date.parse(due.at) > now) return 0;
    const fail = (trouble: 'changed' | 'issues' | 'right') => { this.store.set('post', id, { due: { ...this.store.get('post', id)!.due!, trouble } }); return 0; };
    if (!this.lets(due.by, post.space)) return fail('right');
    if (due.held.length) return fail('changed');
    if (this.store.busy(id, '') && now - Date.parse(due.at) < PATIENCE_MS) return SOON_MS;
    const isMeant = () => {
      const then = this.store.get('post', id);
      return then?.due?.at === due.at && then.due.by === due.by && then.space === post.space && this.lets(due.by, post.space);
    };
    try {
      const went = await this.releases.publish(id, due.by, {}, isMeant);
      if (went && 'release' in went) return 0;
      // Whoever took it back, or chose another time, has the last word.
      if (!isMeant()) return 0;
      if (went) return fail('issues');
      this.cancel(id);
      return 0;
    } catch (error) {
      console.error('schedule', id, error);
      return LATER_MS;
    }
  }
}
