// Whatever wants pages asks here. Typst is a program of its own, started when
// it is first needed and let go some time after the last.

import type { Typst } from '#core/server/sheets/typst.ts';
import type { Answer, Asked, Laid } from './worker.ts';

const IDLE_MS = 3 * 60_000;
let worker: Worker | null = null;
let idle = 0;
let count = 0;
const waiting = new Map<number, { then: (answer: Answer) => void; fail: (error: Error) => void }>();

function stop(why?: string): void {
  worker?.terminate();
  worker = null;
  for (const { fail } of waiting.values()) fail(new Error(why ?? 'stopped'));
  waiting.clear();
}

type Without<T> = T extends unknown ? Omit<T, 'id'> : never;
function ask(what: Without<Asked>): Promise<Answer> {
  if (!worker) {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    worker.addEventListener('message', ({ data }: MessageEvent<Answer>) => {
      const one = waiting.get(data.id);
      waiting.delete(data.id);
      if ('failed' in data) one?.fail(new Error(data.failed)); else one?.then(data);
    });
    worker.addEventListener('error', (event) => stop(event.message));
  }
  window.clearTimeout(idle);
  idle = window.setTimeout(() => { if (!waiting.size) stop(); }, IDLE_MS);
  const id = ++count;
  return new Promise((then, fail) => { waiting.set(id, { then, fail }); worker!.postMessage({ id, ...what }); });
}

/** The source of a post, as the server has it now. */
async function sourceOf(post: string, lang: string): Promise<Typst> {
  const answer = await fetch(`/api/pages/${encodeURIComponent(post)}?lang=${encodeURIComponent(lang)}`);
  if (!answer.ok) throw new Error(String(answer.status));
  return answer.json() as Promise<Typst>;
}

export async function layOut(post: string, lang: string): Promise<Laid> {
  const said = await ask({ ask: 'lay', text: await sourceOf(post, lang) });
  return (said as { laid: Laid }).laid;
}
export const drawPage = async (page: number, scale: number): Promise<ImageBitmap | null> => (await ask({ ask: 'draw', page, scale }) as { drawn: ImageBitmap | null }).drawn;
export async function makePdf(post: string, lang: string): Promise<{ pdf: Uint8Array<ArrayBuffer>; lacks: string }> {
  return await ask({ ask: 'pdf', text: await sourceOf(post, lang) }) as unknown as { pdf: Uint8Array<ArrayBuffer>; lacks: string };
}
