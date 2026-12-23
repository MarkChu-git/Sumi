// How a text lies on paper. Everything has a usual way, and only what differs
// from that is kept with the text, so that one that was never set up follows
// what is usual later on.

import type { Font } from './model.ts';

export const PAPERS = { a4: [210, 297], a5: [148, 210], b5: [176, 250], letter: [215.9, 279.4] } as const;
export type PaperSize = keyof typeof PAPERS;
/** From the edge of the page to the words, in millimetres. */
export const MARGINS = { narrow: 15, usual: 22, wide: 32 } as const;
export const SIZES = [9, 10, 10.5, 11, 12, 14] as const;
export const SPACINGS = [1, 1.25, 1.5, 2] as const;

export interface PageSetup {
  paper?: PaperSize;
  margins?: keyof typeof MARGINS;
  /** The site's own when it is left out. */
  font?: Font;
  /** In points. */
  size?: (typeof SIZES)[number];
  spacing?: (typeof SPACINGS)[number];
  /** The first line of a paragraph begins further in, and there is no gap between paragraphs. */
  indent?: boolean;
  columns?: 1 | 2;
  /** Headings are 1, 1.1, 1.2. */
  numbered?: boolean;
  /** The title has a page of its own. */
  cover?: boolean;
  contents?: boolean;
  /** Words with the blanks below in them. `|` parts what is left, in the middle and right. */
  header?: string;
  footer?: string;
}
export const USUAL: Required<Omit<PageSetup, 'font'>> = { paper: 'a4', margins: 'usual', size: 10.5, spacing: 1.25, indent: false, columns: 1, numbered: false, cover: false, contents: false, header: '', footer: '{page}' };
export const BLANKS = ['title', 'author', 'date', 'page', 'pages'] as const;
export type Blank = (typeof BLANKS)[number];

const flag = (value: unknown) => typeof value === 'boolean';
const words = (value: unknown) => typeof value === 'string' && value.length <= 300;
const one = (all: readonly unknown[]) => (value: unknown) => all.includes(value);
const CHECKS: Record<keyof PageSetup, (value: unknown) => boolean> = {
  paper: one(Object.keys(PAPERS)), margins: one(Object.keys(MARGINS)), font: one(['sans', 'serif', 'kai', 'mono']), size: one(SIZES), spacing: one(SPACINGS),
  indent: flag, columns: one([1, 2]), numbered: flag, cover: flag, contents: flag, header: words, footer: words,
};
export const isSetup = (value: unknown): value is PageSetup | null => value === null
  || (typeof value === 'object' && !Array.isArray(value) && Object.entries(value).every(([key, one]) => Object.hasOwn(CHECKS, key) && CHECKS[key as keyof PageSetup](one)));

/** With `more`, and without what is as usual anyway. */
export function setUp(now: PageSetup | null, more: PageSetup): PageSetup | null {
  const left = Object.entries({ ...now, ...more }).filter(([key, value]) => value !== undefined && value !== USUAL[key as keyof typeof USUAL]);
  return left.length ? Object.fromEntries(left) : null;
}

/** What stands at the left, in the middle and at the right, each in the pieces it is made of. */
export function placesOf(line: string): (string | { blank: Blank })[][] {
  const parts = line.split('|').map((part) => part.trim());
  const [left = '', middle = '', right = ''] = parts.length === 1 ? ['', parts[0]] : parts.length === 2 ? [parts[0], '', parts[1]] : parts;
  return [left, middle, right].map((part) => part.split(/(\{\w+\})/u).filter(Boolean).map((piece) => {
    const blank = BLANKS.find((name) => piece === `{${name}}`);
    return blank ? { blank } : piece;
  }));
}
