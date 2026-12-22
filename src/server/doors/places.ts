// Where things go: the sites that are written for, and the place the files are kept.

import { Hono, type MiddlewareHandler } from 'hono';

import type { House } from '../app.ts';
import type { OutletInput } from '../outlets.ts';
import type { BucketInput } from '../s3.ts';
import { json, no, runs, sent, type Env } from './door.ts';

export const places = ({ sites, outlets, files, notices }: House) => {
  const links = (id: string) => ({ ...sites.links(id), notices: notices.all(id) });
  const known: MiddlewareHandler<Env, '/:id'> = async (c, next) => (sites.get(c.req.param('id')) ? next() : no(404));

  return new Hono<Env>()
    .get('/sites', runs, () => json({ sites: sites.all().map(({ space }) => links(space)) }))
    .patch('/sites/:id', runs, known, async (c) => {
      const id = c.req.param('id');
      const { hook } = await sent<{ hook: string }>(c);
      return sites.setHook(id, String(hook ?? '').trim()) ? json(links(id)) : no(400, 'hook');
    })
    // Whoever is told when something is out.
    .post('/sites/:id/notices', runs, known, async (c) => {
      const made = notices.add(c.req.param('id'), String((await sent<{ url: string }>(c)).url ?? '').trim());
      return made ? json(made, 201) : no(400, 'url');
    })
    .post('/sites/:id/notices/:listener/test', runs, known, async ({ req }) => {
      const trouble = await notices.test(req.param('id'), req.param('listener'));
      return trouble === undefined ? no(404) : json({ trouble });
    })
    .delete('/sites/:id/notices/:listener', runs, known, ({ req }) => (notices.remove(req.param('id'), req.param('listener')) ? json(links(req.param('id'))) : no(404)))
    .post('/sites/:id/key', runs, known, ({ req }) => json({ key: sites.newKey(req.param('id')) }, 201))
    .delete('/sites/:id/key', runs, known, ({ req }) => {
      const id = req.param('id');
      sites.dropKey(id);
      return json(links(id));
    })
    // All that is out, for a site that was just connected.
    .post('/sites/:id/outlet', runs, known, async ({ req }) => json(await outlets.sendAll(req.param('id'))))
    .put('/sites/:id/outlet', runs, known, async (c) => {
      const id = c.req.param('id');
      const refused = await outlets.connect(id, await sent(c) as OutletInput);
      return refused ? json(refused, 400) : json(links(id));
    })
    .delete('/sites/:id/outlet', runs, known, ({ req }) => {
      const id = req.param('id');
      outlets.leave(id);
      return json(links(id));
    })

    .get('/storage', runs, () => json(files.storage()))
    .put('/storage', runs, async (c) => {
      const refused = await files.connect(await sent(c) as BucketInput);
      return refused ? json(refused, 400) : json(files.storage());
    })
    .delete('/storage', runs, () => { files.leave(); return json(files.storage()); })
    .post('/storage/move', runs, () => { files.move(); return json(files.storage()); });
};
