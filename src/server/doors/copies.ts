// Copies of the whole database. There is everything in one, the keys to the rest
// too, so they are the owner's alone.

import { Hono, type MiddlewareHandler } from 'hono';

import type { House } from '../app.ts';
import type { Plan } from '../backup.ts';
import { json, no, owner, sent, type Env } from './door.ts';

export const copies = ({ backups }: House) => {
  // At the edge the platform keeps its own.
  const kept: MiddlewareHandler<Env> = async (_, next) => (backups ? next() : no(404));
  const now = () => json({ ...backups!.plan, copies: backups!.list() });

  return new Hono<Env>()
    .get('/backups', owner, kept, now)
    .patch('/backups', owner, kept, async (c) => (backups!.set(await sent<Plan>(c)) ? now() : no(400, 'plan')))
    .get('/backups/:name', owner, kept, ({ req }) => {
      const name = req.param('name');
      const copy = backups!.open(name);
      return copy ? new Response(copy, { headers: { 'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename="inkstone-${name}"`, 'Cache-Control': 'no-store' } }) : no(404);
    });
};
