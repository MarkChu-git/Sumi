/**
 * The room a keyboard on the screen leaves.
 *
 * Other browsers make the page smaller for it, as `theme.js` asks them to.
 * Safari on a phone lays the keyboard over the page, and pushes the page up
 * until the caret shows. Asked for a smaller page (27.3 and later) it does
 * both, and leaves a strip as high as its own bars empty. So there the app is
 * fitted into what is seen: `--high` is how far the page was pushed, `--tall`
 * what is seen of it and `--low` what is hidden below.
 *
 * Where the whole page scrolls (scroll.ts) Safari may push as it likes: the text
 * is as long as before, and only what stands at an edge of it follows.
 *
 * `data-keys` is on the page for as long as there is a keyboard, in any browser.
 */

import { scrollerOf } from './scroll.ts';

/** Lower than any keyboard. The row of keys that a real one brings along is not one. */
const LEAST_PX = 100;
/** For so long after a field was tapped a keyboard is taken to be on its way. */
const COMES_MS = 1000;
/** Some keyboards say late how high they are, and some without an event: looked at every frame, and then now and then. */
const CLOSELY_MS = 300;
const WATCH_MS = 3000;
const WATCH_EVERY_MS = 100;
/** Safari says a while after a keyboard has gone that it has. */
const GONE_MS = 600;
/** Between what is written in and the edge of what is seen. */
const APART_PX = 12;
const TAP_MOST_MS = 500;
const TAP_MOST_PX = 10;
const NO_LETTERS = new Set(['button', 'checkbox', 'color', 'file', 'hidden', 'image', 'radio', 'range', 'reset', 'submit']);

/** Told right before the room changes, for whatever moves with it. */
export const ROOM = 'room';

const page = document.documentElement;
const now = () => performance.now();

/** It lies in what scrolls with the whole page. */
const flows = (field: Element) => scrollerOf(field) === page && field.closest('.sheet, .guest') !== null && !field.closest('dialog, .under, .dock, .hang');

export const takesLetters = (node: EventTarget | null): node is HTMLElement =>
  node instanceof HTMLInputElement ? !NO_LETTERS.has(node.type) && !node.readOnly : node instanceof HTMLTextAreaElement || (node instanceof HTMLElement && node.isContentEditable);

const scrolls = (node: Element) => node.scrollHeight > node.clientHeight + 1 && /auto|scroll/u.test(getComputedStyle(node).overflowY);
function scrollersOf(node: Element | null): Element[] {
  const all = [];
  for (let at = node; at && at !== document.body; at = at.parentElement) if (scrolls(at)) all.push(at);
  return all;
}

/** Where the caret is, and with it what belongs to it: the field's label over it and the form's button under it. */
function wanted(field: HTMLElement): { top: number; bottom: number; on: number } {
  if (field.isContentEditable) {
    const range = window.getSelection()?.rangeCount ? window.getSelection()!.getRangeAt(0) : null;
    const around = range && (range.startContainer instanceof Element ? range.startContainer.childNodes[range.startOffset] ?? range.startContainer : range.startContainer);
    const { top, bottom } = range?.getClientRects()[0] ?? (around instanceof Element ? around : around?.parentElement ?? field).getBoundingClientRect();
    return { top, bottom, on: bottom };
  }
  const { top, bottom } = field.getBoundingClientRect();
  const label = (field as HTMLInputElement).labels?.[0]?.getBoundingClientRect().top ?? top;
  return { top: Math.min(top, label), bottom, on: field.closest('form')?.querySelector('[type=submit]')?.getBoundingClientRect().bottom ?? bottom };
}

/** Scrolls what is written in to where it is seen, with the form's button if there is room for both. */
function bring(field: HTMLElement, from: number, to: number): void {
  const [box] = scrollersOf(field);
  if (!box) return;
  const seen = box.getBoundingClientRect();
  const { top, bottom, on } = wanted(field);
  const spare = Math.min(seen.bottom, to) - Math.max(seen.top, from) - (Math.max(bottom, on) - top);
  const apart = spare < 0 ? APART_PX : Math.min(APART_PX, spare / 2);
  const [first, last] = [Math.max(seen.top, from) + apart, Math.min(seen.bottom, to) - apart];
  const end = spare < 0 ? Math.min(bottom, top + last - first) : Math.max(bottom, on);
  if (end > last) box.scrollTop += end - last;
  else if (top < first) box.scrollTop -= first - top;
}

export function watchKeyboard(): void {
  const seen = window.visualViewport;
  if (!seen || !navigator.maxTouchPoints) return;
  /** What is seen of the page while nobody writes. */
  let rest = seen.height;
  let wide = window.innerWidth;
  let comes = 0;
  let had = { keys: false, high: 0, tall: 0, low: 0, seen: 0 };
  let frame = 0;
  let flow = false;
  let gone = 0;

  const look = () => {
    // Drawn larger with two fingers: it is seen in part because somebody wants to.
    if (seen.scale > 1.01) return;
    const at = document.activeElement;
    const field = takesLetters(at) ? at : null;
    if (field) flow = flows(field);
    if (window.innerWidth !== wide) { wide = window.innerWidth; rest = had.keys ? Infinity : seen.height; }
    const hidden = window.innerHeight - seen.height;
    const there = Math.max(hidden, rest - seen.height) > LEAST_PX;
    // Whoever leaves a field for a button must still find it where it was, so nothing moves before the keyboard has gone.
    const keys = there ? had.keys || field !== null || at instanceof HTMLIFrameElement : field !== null && now() < comes;
    const over = hidden > LEAST_PX || (keys && hidden > 1);
    const high = over ? Math.max(0, seen.offsetTop) : 0;
    const fits = over && !flow;
    const next = { keys, high, tall: fits ? seen.height : 0, low: over ? Math.max(0, hidden - high) : 0, seen: seen.height };
    if (next.keys === had.keys && next.high === had.high && next.low === had.low && next.tall === had.tall && next.seen === had.seen) return;
    const [before, room] = [had, next.keys !== had.keys || (keys && next.seen !== had.seen)];
    had = next;
    if (room) window.dispatchEvent(new Event(ROOM));
    page.toggleAttribute('data-keys', keys);
    for (const [name, value] of [['--high', high], ['--low', next.low]] as const) {
      if (over) page.style.setProperty(name, `${value}px`); else page.style.removeProperty(name);
    }
    if (fits) page.style.setProperty('--tall', `${next.tall}px`); else page.style.removeProperty('--tall');
    if (fits !== (before.tall > 0)) for (const kind of ['touchstart', 'touchmove'] as const) {
      if (fits) document.addEventListener(kind, hold, { passive: kind === 'touchstart', capture: true }); else document.removeEventListener(kind, hold, { capture: true });
    }
    if (!field || !keys || flow) return;
    // The page was pushed up for the caret. It is scrolled there instead, so that what is over it stays.
    if (high > before.high) scrollersOf(field)[0]?.scrollBy({ top: high - before.high, behavior: 'instant' });
    // In a text the caret is only put where the finger was once the field is chosen.
    if (room && (there || !field.isContentEditable)) show(field);
  };
  const show = (field: HTMLElement, next = false) => {
    // Out of sight for as long as Safari looks, see `calmly`.
    if (flow) return;
    if (field.style.transform) return void requestAnimationFrame(() => show(field, next));
    if (next) window.dispatchEvent(new Event(ROOM));
    bring(field, had.high, had.high + seen.height);
  };
  // Something is said under a field, and its button moves down.
  const grown = new ResizeObserver(() => { const field = document.activeElement; if (had.keys && takesLetters(field) && !field.isContentEditable) show(field); });
  const soon = () => { frame ||= requestAnimationFrame(() => { frame = 0; look(); }); };
  const rested = () => {
    window.clearTimeout(gone);
    gone = window.setTimeout(() => { if (!takesLetters(document.activeElement) && seen.scale <= 1.01) rest = seen.height; look(); }, GONE_MS);
  };

  // A finger that moves what cannot scroll would push the page about under the keyboard.
  let from = { x: 0, y: 0, may: [] as Element[] };
  const hold = (event: TouchEvent) => {
    const { clientX: x, clientY: y } = event.touches[0]!;
    if (event.type === 'touchstart') { from = { x, y, may: scrollersOf(event.target instanceof Element ? event.target : null) }; return; }
    const down = y - from.y;
    if (!event.cancelable || event.touches.length > 1 || seen.scale > 1.01 || Math.abs(x - from.x) > Math.abs(down) || window.getSelection()?.isCollapsed === false) return;
    if (!from.may.some((box) => (down > 0 ? box.scrollTop > 0 : box.scrollTop + box.clientHeight < box.scrollHeight - 1))) event.preventDefault();
  };

  seen.addEventListener('resize', () => { soon(); rested(); });
  seen.addEventListener('scroll', soon);
  document.addEventListener('focusin', (event) => {
    if (!takesLetters(event.target)) return queueMicrotask(look);
    const field = event.target;
    const began = now();
    const form = field.closest('form');
    grown.disconnect();
    if (form) grown.observe(form);
    if (!had.keys) comes = began + COMES_MS;
    else if (!field.isContentEditable) show(field, true);
    // Before the next frame, and once: from one field to the next both a leaving and a coming are told.
    queueMicrotask(look);
    const watch = () => {
      const past = now() - began;
      if (past > WATCH_MS || document.activeElement !== field) return;
      look();
      if (past < CLOSELY_MS) requestAnimationFrame(watch); else window.setTimeout(watch, WATCH_EVERY_MS);
    };
    requestAnimationFrame(watch);
  });
  document.addEventListener('focusout', () => { queueMicrotask(look); rested(); });
}

/** Where a field was touched, to tell a tap from the beginning of a scroll. */
let touched = { x: 0, y: 0, at: 0 };
/**
 * For the fields of a page that makes room by itself. Safari pushes the page up
 * for a field it is about to cover, and does not take that back when the field
 * has moved. Out of sight for the moment it is chosen, there is nothing to push for.
 */
export const calmly = {
  onTouchStart: (event: React.TouchEvent) => { const { clientX: x, clientY: y } = event.touches[0]!; touched = { x, y, at: now() }; },
  onTouchEnd: (event: React.TouchEvent<HTMLInputElement>) => {
    const [field, finger] = [event.currentTarget, event.changedTouches[0]!];
    if (field === document.activeElement || !CSS.supports('-webkit-touch-callout', 'none') || (window.visualViewport?.scale ?? 1) > 1.01) return;
    if (event.touches.length || now() - touched.at > TAP_MOST_MS || Math.hypot(finger.clientX - touched.x, finger.clientY - touched.y) > TAP_MOST_PX) return;
    event.preventDefault();
    field.style.transform = 'translateY(-8000px)';
    field.focus({ preventScroll: true });
    window.setTimeout(() => { field.style.transform = ''; });
  },
};
