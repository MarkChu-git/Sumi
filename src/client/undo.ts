// Taking something away, with a moment to think again. It is off every list at
// once; the server hears of it when the notice is gone, and not before.

import { t } from '../shared/words.ts';
import type { Sync } from './sync/sync.ts';
import { say } from './ui/ui.tsx';

/** `along`: what goes with it. `last`: what else is to change once it is certain. `back`: after it was brought back. */
export function remove(sync: Sync, model: 'post' | 'tag' | 'remark' | 'space' | 'block', id: string, { along = [], last, back, said = t('Deleted') }: { along?: string[]; last?: () => void; back?: () => void; said?: string } = {}): void {
  let shut = () => {};
  const held = sync.hold(model, [id, ...along], () => {
    last?.();
    sync.remove(model, id);
    shut();
  });
  shut = say(said, { icon: 'trash', action: { label: t('Undo'), run: () => { if (held.back()) back?.(); } }, onGone: held.done });
}
