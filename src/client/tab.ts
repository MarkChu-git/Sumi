// The browser's tab: what it is called, and the mark on it. The mark says what
// is going on while another tab is looked at.

/** `Drafts - My site`: where this is, and what it belongs to. Empty parts are left out. */
export const titleFrom = (...parts: (string | undefined)[]): string => parts.filter(Boolean).join(' - ');
/** What the page came with. A search engine that runs it should find the same title afterwards. */
const FIRST = document.title;
export function callTab(...parts: (string | undefined)[]): void { document.title = titleFrom(...parts) || FIRST; }

const system = matchMedia('(prefers-color-scheme: dark)');
export const ICON = 64;
/** The colours of styles.css, for what is drawn by hand. */
export const INK = {
  light: { mark: '#262523', calls: '#d9a21b', trouble: '#c4432f' },
  dark: { mark: '#eeeeec', calls: '#e3b64c', trouble: '#e8806d' },
};
/** A picture on a square, or the empty square. */
export const drawn = async (src: string | null): Promise<CanvasRenderingContext2D> => {
  const pen = Object.assign(document.createElement('canvas'), { width: ICON, height: ICON }).getContext('2d', { willReadFrequently: true })!;
  if (!src) return pen;
  const image = new Image();
  image.src = src;
  await image.decode();
  const { naturalWidth: w, naturalHeight: h } = image;
  const fit = ICON / Math.max(w, h, 1);
  pen.drawImage(image, (ICON - w * fit) / 2, (ICON - h * fit) / 2, w * fit, h * fit);
  return pen;
};

/** What the tab has to say, the most pressing first. Nothing most of the time. */
export type Sign = 'trouble' | 'offline' | 'going' | 'calls';

interface Look { logo: string; logoInk: boolean }
let look: Look = { logo: '', logoInk: false };
let sign: Sign | null = null;
let turn = 0;

/** Inkstone's own mark, on 32: the ring, and the well in it. The same as in public/icon.svg. */
const RING = 'M16 2a14 14 0 1 0 0 28 14 14 0 0 0 0-28Zm1.2 1.9a9.6 9.6 0 1 1 0 19.2 9.6 9.6 0 0 1 0-19.2Z';
const WELL = { x: 17.2, y: 13.5, ink: 6.8 };
const SPOT = { x: 25, y: 25, r: 6, gap: 2.5 };

async function marked({ logo, logoInk }: Look, sign: Sign | null): Promise<string> {
  const ink = INK[system.matches ? 'dark' : 'light'];
  const pen = await drawn(logo || null);
  const on = ICON / 32;
  const disc = ({ x, y }: { x: number; y: number }, r: number) => { pen.beginPath(); pen.arc(x * on, y * on, r * on, 0, 2 * Math.PI); pen.fill(); };
  pen.fillStyle = ink.mark;
  if (!logo) {
    pen.save();
    pen.scale(on, on);
    pen.fill(new Path2D(RING), 'evenodd');
    pen.restore();
    // Under way: ink in the well.
    if (sign === 'going') disc(WELL, WELL.ink);
  } else if (logoInk) {
    pen.globalCompositeOperation = 'source-in';
    pen.fillRect(0, 0, ICON, ICON);
    pen.globalCompositeOperation = 'source-over';
  }
  if (sign === 'offline') {
    pen.globalCompositeOperation = 'destination-in';
    pen.globalAlpha = 0.4;
    pen.fillRect(0, 0, ICON, ICON);
  } else if (sign && (sign !== 'going' || logo)) {
    pen.globalCompositeOperation = 'destination-out';
    disc(SPOT, SPOT.r + SPOT.gap);
    pen.globalCompositeOperation = 'source-over';
    pen.fillStyle = sign === 'trouble' ? ink.trouble : sign === 'calls' ? ink.calls : ink.mark;
    disc(SPOT, SPOT.r);
  }
  return pen.canvas.toDataURL();
}

async function draw(): Promise<void> {
  const mine = turn += 1;
  const plain = look.logo || '/icon.svg';
  // As it is where that will do: a drawing keeps its edges at any size.
  const next = sign || (look.logo && look.logoInk) ? await marked(look, sign).catch(() => plain) : plain;
  const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!icon || mine !== turn || icon.getAttribute('href') === next) return;
  icon.type = next === '/icon.svg' ? 'image/svg+xml' : '';
  icon.href = next;
}
// The tab goes by the system's theme, whatever is chosen here.
system.addEventListener('change', () => void draw());

export function markTab({ logo, logoInk }: Look): void { look = { logo, logoInk }; void draw(); }
export function signTab(next: Sign | null): void { if (next !== sign) { sign = next; void draw(); } }
