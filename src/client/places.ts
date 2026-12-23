// Where somebody last wrote in each text. It lies in this browser and no server
// hears of it.

/** `place` moves along with what others write. `pos` is for when the words around it are gone. */
export interface Last { place: string; pos: number }

const KEPT = 'places';
const MOST = 300;

type Row = [body: string, place: string, pos: number];
/** The one written in last comes last. */
function rows(): Row[] {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEPT) ?? '[]');
    return Array.isArray(kept) ? kept.filter((row): row is Row => Array.isArray(row) && typeof row[0] === 'string' && typeof row[1] === 'string' && Number.isInteger(row[2])) : [];
  } catch { return []; }
}
export function lastIn(body: string): Last | null {
  const row = rows().find(([of]) => of === body);
  return row ? { place: row[1], pos: row[2] } : null;
}
export function keepLast(body: string, { place, pos }: Last): void {
  // A browser that is full keeps the words, and forgets this.
  try { localStorage.setItem(KEPT, JSON.stringify([...rows().filter(([of]) => of !== body), [body, place, pos]].slice(-MOST))); } catch { /* as before */ }
}
/** Somebody else may come in here next. */
export const forgetPlaces = (): void => localStorage.removeItem(KEPT);
