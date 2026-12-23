// A page of the manual can be written in, with no app around it.

import { afterAll, beforeAll, expect, test } from 'bun:test';
import { JSDOM } from 'jsdom';

const { window } = new JSDOM('<main></main>', { url: 'https://ink.example/docs/write', pretendToBeVisual: true });
// Nothing has a size here.
const sizes = class { observe() { /* none */ } unobserve() { /* none */ } disconnect() { /* none */ } };
Object.assign(window, { ResizeObserver: sizes, IntersectionObserver: sizes, matchMedia: () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }) });
// Everything a browser has and Bun does not, and what both have but the page needs of its own.
const own = ['window', 'navigator', 'addEventListener', 'removeEventListener', 'dispatchEvent', 'Event', 'CustomEvent', 'EventTarget'];
const names = [...new Set([...Object.getOwnPropertyNames(window), ...own])].filter((name) => own.includes(name) || !(name in globalThis));
const before = new Map(names.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
beforeAll(() => { for (const name of names) Object.defineProperty(globalThis, name, { configurable: true, writable: true, value: (window as unknown as Record<string, unknown>)[name] }); });
afterAll(() => {
  for (const [name, was] of before) if (was) Object.defineProperty(globalThis, name, was); else delete (globalThis as Record<string, unknown>)[name];
});

test('a page opens to be written in, and again with what was written', async () => {
  const { createElement } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { Desk } = await import('../src/client/Desk.tsx');
  const { copyOf } = await import('../src/client/copies.ts');
  const main = window.document.querySelector('main')!;
  const original = { title: 'Rain', html: '<h1>Rain</h1><p>It falls.</p>', parts: [] };
  /** What went wrong while it was drawn, or null once the text is there with its menus. */
  const open = async (begun: boolean) => {
    let wrong: unknown = null;
    const root = createRoot(main, { onUncaughtError: (error) => { wrong = error; } });
    root.render(createElement(Desk, { id: 'write', original, begun, scroller: null }));
    for (let tries = 0; tries < 100 && !wrong && !main.querySelector('.ed-rest'); tries += 1) await Bun.sleep(10);
    // The menus come one step after the text.
    await Bun.sleep(50);
    return { wrong, text: main.querySelector('.ProseMirror')?.textContent, close: async () => { root.unmount(); await Bun.sleep(5); } };
  };
  const first = await open(true);
  expect([first.wrong, first.text]).toEqual([null, 'It falls.']);
  const { editor } = main.querySelector('.ProseMirror') as unknown as { editor: import('@tiptap/core').Editor };
  editor.commands.insertContentAt(1, 'Look: ');
  await first.close();
  expect(copyOf('write')?.title).toBe('Rain');
  const again = await open(false);
  expect([again.wrong, again.text]).toEqual([null, 'Look: It falls.']);
  await again.close();
});
