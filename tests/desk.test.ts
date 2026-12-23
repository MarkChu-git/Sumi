import { expect, test } from 'bun:test';
import { join } from 'node:path';

test('a page of the manual opens to be written in without the app, and again with what was written', async () => {
  const run = Bun.spawn(['bun', join(import.meta.dir, 'desk.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const [said, trouble] = await Promise.all([new Response(run.stdout).text(), new Response(run.stderr).text()]);
  expect(said.trim().split('\n').at(-1), trouble).toBe(JSON.stringify(['It falls.', 'Look: It falls.']));
}, 20_000);
