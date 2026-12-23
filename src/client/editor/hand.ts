// How somebody likes to write: all but this sentence stepped back, the line
// they are on kept at one height, and the marks a book has for those that were
// typed. Each is theirs to turn on, see shared/prefs.ts.

import { Extension, InputRule } from '@tiptap/core';
import type { Node as ProseMirrorNode, ResolvedPos } from '@tiptap/pm/model';
import { Plugin, PluginKey, type EditorState } from '@tiptap/pm/state';
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view';

import { smart } from '#core/shared/text/quotes.ts';
import { prefs } from '../prefs.ts';
import { frameOf, scrollerOf } from '../scroll.ts';

// --- What is being written now ------------------------------------------------------------

const NOW = { class: 'now' };

/** The sentence around a place in a line of text. */
function sentenceAt($at: ResolvedPos, sentences: Intl.Segmenter): Decoration | null {
  const { parent, parentOffset } = $at;
  const text = parent.textBetween(0, parent.content.size, undefined, '\ufffc');
  if (!text) return null;
  const all = [...sentences.segment(text)];
  // At the end of one it is still that one, until there is more.
  const { index, segment } = all.findLast(({ index: from }) => from < parentOffset) ?? all[0]!;
  return Decoration.inline($at.start() + index, $at.start() + index + segment.length, NOW);
}

function nowIn(state: EditorState, mode: 'sentence' | 'paragraph', sentences: Intl.Segmenter): DecorationSet {
  const { doc, selection: { $from, $to, $head, empty } } = state;
  if (mode === 'sentence' && empty && $head.parent.isTextblock) {
    const sentence = sentenceAt($head, sentences);
    return sentence ? DecorationSet.create(doc, [sentence]) : DecorationSet.empty;
  }
  const blocks: Decoration[] = [];
  const last = $to.depth ? $to.index(0) : Math.max($from.index(0), $to.index(0) - 1);
  doc.forEach((node, pos, index) => { if (index >= $from.index(0) && index <= last) blocks.push(Decoration.node(pos, pos + node.nodeSize, NOW)); });
  return DecorationSet.create(doc, blocks);
}

/** By what the rest of the text steps back, if it does. */
const stepsBack = () => { const { focus: by } = prefs(); return by === 'sentence' || by === 'paragraph' ? by : null; };

const focus = (lang: string): Plugin => {
  const sentences = new Intl.Segmenter(lang, { granularity: 'sentence' });
  let last: { doc: ProseMirrorNode; from: number; to: number; mode: string; set: DecorationSet } | null = null;
  return new Plugin({
    key: new PluginKey('focus'),
    props: {
      attributes: (): Record<string, string> => (stepsBack() ? { 'data-now': '' } : {}),
      decorations(state) {
        const mode = stepsBack();
        if (!mode) return null;
        const { doc, selection: { from, to } } = state;
        if (last?.doc !== doc || last.from !== from || last.to !== to || last.mode !== mode) last = { doc, from, to, mode, set: nowIn(state, mode, sentences) };
        return last.set;
      },
    },
  });
};

// --- One height for the line that is written ------------------------------------------------

/** How far down the window that line stays. */
const HEIGHT = 0.45;
/** So long after a key a change is by that key. */
const BY_KEY_MS = 600;

/** How long it takes to come most of the way there. */
const GLIDE_MS = 60;

const typewriter = (): Plugin => {
  let pressed = -Infinity;
  let frame = 0;
  const by = () => prefs().focus !== 'off' && performance.now() - pressed < BY_KEY_MS;
  const press = () => { pressed = performance.now(); return false; };
  const leave = () => { pressed = -Infinity; cancelAnimationFrame(frame); return false; };
  /** Step by step and not with a smooth scroll of the browser's: that one ends as soon as Chromium looks for the caret, or a picture further up arrives. */
  const glide = (view: EditorView, then: number) => (now: number) => {
    const { top, bottom } = view.coordsAtPos(view.state.selection.head);
    const box = frameOf(view.dom);
    const off = (top + bottom) / 2 - (box.top + box.height * HEIGHT);
    if (Math.abs(off) < 1) return;
    const scroller = scrollerOf(view.dom);
    const was = scroller.scrollTop;
    const atOnce = Math.abs(off) > box.height || matchMedia('(prefers-reduced-motion: reduce)').matches;
    // The last bit in whole pixels: less than one of them moves nothing.
    scroller.scrollTop += atOnce ? off : Math.sign(off) * Math.min(Math.abs(off), Math.max(1, Math.abs(off) * (1 - Math.exp((then - now) / GLIDE_MS))));
    if (scroller.scrollTop !== was) frame = requestAnimationFrame(glide(view, now));
  };
  return new Plugin({
    key: new PluginKey('typewriter'),
    props: {
      handleScrollToSelection: by,
      handleDOMEvents: { keydown: press, beforeinput: press, compositionupdate: press, pointerdown: leave, wheel: leave },
    },
    view: () => ({
      update(view, { doc, selection }) {
        if ((doc.eq(view.state.doc) && selection.eq(view.state.selection)) || !by()) return;
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(glide(view, performance.now()));
      },
      destroy: () => cancelAnimationFrame(frame),
    }),
  });
};

// --- The marks of a book -----------------------------------------------------------------------

export const Hand = Extension.create<{ lang: string }>({
  name: 'hand',

  addOptions() {
    return { lang: 'en' };
  },

  addInputRules() {
    return [new InputRule({
      // With what was typed at its end. Code is never asked about.
      find: (text) => {
        const made = prefs().quotes ? smart(text) : null;
        return made && { index: text.length - made.goes.length, text: made.goes, data: { comes: made.comes } };
      },
      handler: ({ state, range, match }) => { state.tr.insertText((match.data as { comes: string }).comes, range.from, range.to); },
    })];
  },

  addProseMirrorPlugins() {
    return [focus(this.options.lang), typewriter()];
  },
});
