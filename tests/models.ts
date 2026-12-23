// Runs what is in tests/model, and then shows that each can fail: a mistake is made
// in a copy, and has to be found. `*.tla.ts` goes to tla-ts, which visits every state
// of a model. `*.tear.ts` goes to Tear, which takes the code itself on many journeys
// and shortens the ones that fail.
//
//     bun run test:models            all of them
//     bun run test:models schedule   those with this in their name

import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const RUNS = '100';

/** What is there, once, and what is put in its place. */
interface Mistake { model: string; file: string; right: string; wrong: string }

const SCHEDULE = 'packages/core/src/server/schedule.ts';
const MISTAKES: Mistake[] = [
  { model: 'schedule.tla.ts', file: 'tests/model/schedule.tla.ts', right: '!mayPublish || isHeld)', wrong: '!mayPublish)' },
  { model: 'schedule.tla.ts', file: 'tests/model/schedule.tla.ts', right: "if (due !== 'now' || !mayPublish) return;", wrong: '' },
  // Not a mistake: proof that there is a way to the end at all.
  { model: 'schedule.tla.ts', file: 'tests/model/schedule.tla.ts', right: 'export const nothingUnseenGoesOut', wrong: "export const nothingGoesOut = () => phase !== 'out';\nexport const nothingUnseenGoesOut" },
  // As it was: what a run read when it began was held to be so until its end.
  { model: 'schedule.tear.ts', file: SCHEDULE, right: "if (due.held.length) return fail('changed');", wrong: '' },
  { model: 'schedule.tear.ts', file: SCHEDULE, right: 'due.by, {}, isMeant)', wrong: 'due.by)' },
  { model: 'schedule.tear.ts', file: SCHEDULE, right: 'if (!isMeant()) return 0;', wrong: '' },
  { model: 'schedule.tear.ts', file: SCHEDULE, right: 'await this.send(id, now)', wrong: '0' },
];

/** Something that was found, and not a tool that broke. */
const FOUND = /Invariant \w+ is violated|failed: assert:/u;
/** tla-ts passes over what it cannot check, and still succeeds. */
const SKIPPED = /^tla-ts calls no .*$/mu;

async function run(model: string, root: string) {
  const file = join('tests/model', model);
  const [tool, ...args] = model.endsWith('.tla.ts') ? ['tla', file, '-noGenerateSpecTE'] : ['tear', 'test', file, '--runs', RUNS];
  const child = Bun.spawn([join(ROOT, 'node_modules/.bin', tool!), ...args], { cwd: root, stdout: 'pipe', stderr: 'pipe' });
  const [out, errors, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited]);
  return { code, said: out + errors };
}

/** What is wrong, or null. */
async function check(model: string): Promise<string | null> {
  const { code, said } = await run(model, ROOT);
  return SKIPPED.exec(said)?.[0] ?? (code === 0 ? null : said);
}

async function plant({ model, file, right, wrong }: Mistake): Promise<string | null> {
  const copy = mkdtempSync(join(tmpdir(), 'models-'));
  try {
    for (const part of ['packages/core', 'src', 'tests/model', 'package.json', 'tsconfig.json']) {
      cpSync(join(ROOT, part), join(copy, part), { recursive: true, filter: (from) => !from.includes('node_modules') });
    }
    symlinkSync(join(ROOT, 'node_modules'), join(copy, 'node_modules'));
    const code = readFileSync(join(copy, file), 'utf8');
    if (code.split(right).length !== 2) return `${file} does not have this once: ${right}`;
    writeFileSync(join(copy, file), code.replace(right, wrong));
    const { said } = await run(model, copy);
    return FOUND.test(said) ? null : `nobody noticed\n${said}`;
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
}

const only = process.argv[2] ?? '';
const models = readdirSync(join(ROOT, 'tests/model')).filter((file) => /\.(?:tla|tear)\.ts$/u.test(file) && file.includes(only)).sort();
const jobs = [
  ...models.map((model) => ({ name: model, start: () => check(model) })),
  ...MISTAKES.filter(({ model }) => models.includes(model)).map((mistake) => ({ name: `${mistake.model} without: ${mistake.right}`, start: () => plant(mistake) })),
];
const answers = await Promise.all(jobs.map(async ({ name, start }) => {
  const problem = await start();
  console.log(problem === null ? `ok    ${name}` : `FAIL  ${name}\n${problem}`);
  return problem === null;
}));
process.exitCode = answers.length > 0 && answers.every(Boolean) ? 0 : 1;
