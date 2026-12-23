// The HTML of a post on its way to the page.

const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu;
const NOTES = /<section[^>]*data-footnotes[\s\S]*?<\/section>/u;
const RELEASE = /<div>\s*<div hidden data-inkstone-release[^>]*><\/div>\s*<\/div>|<div hidden data-inkstone-release[^>]*><\/div>/u;

export const plainOf = (html: string): string => html
  .replace(NOTES, '').replace(/<sup>\s*<a [^>]*fn-[\s\S]*?<\/sup>/gu, '').replace(/<(style|script|svg|math|figcaption|iframe)[\s\S]*?<\/\1>/gu, ' ')
  .replace(/<\/?(?:p|div|li|h\d|br|tr|td|th|figure|blockquote|pre)[^>]*>/gu, ' ').replace(/<[^>]+>/gu, '')
  .replace(/&lt;/gu, '<').replace(/&gt;/gu, '>').replace(/&quot;/gu, '"').replace(/&#(?:39|x27);/gu, "'").replace(/&nbsp;/gu, ' ').replace(/&amp;/gu, '&')
  .replace(/\s+/gu, ' ').trim();

const lengthOf = (html: string) => {
  const text = plainOf(html);
  const signs = text.match(CJK)?.length ?? 0;
  return { signs, words: text.replace(CJK, ' ').match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu)?.length ?? 0 };
};
export const minutesOf = (html: string): number => { const { signs, words } = lengthOf(html); return Math.max(1, Math.round(signs / 350 + words / 220)); };

/** Whether it can be read where it stands in a list. */
export const isShort = (html: string, most: number): boolean => {
  if (/<(?:h[1-6]|pre|table|iframe|details|video|section|svg|math)[\s>]|class="[^"]*\bink-block\b/u.test(html)) return false;
  const { signs, words } = lengthOf(html);
  return signs + words <= most;
};

/** A short one, as it stands in a list: without what only its own page needs. */
export const bodyOf = (html: string): string => html.replace(RELEASE, '').trim();

/** Wide tables get a frame to be pushed about in, and a picture that is narrower than the text is told apart. */
export const dressed = (html: string): string => tight(html)
  .replace(/<table[\s>][\s\S]*?<\/table>/gu, '<div class="table" tabindex="0">$&</div>')
  .replace(/<figure class="([^"]*\bkg-image-card\b[^"]*)">((?:<a [^>]*>)?<img [^>]*>)/gu, (whole, names: string, picture: string) => {
    const [width, height] = ['width', 'height'].map((side) => Number(new RegExp(` ${side}="(\\d+)"`, 'u').exec(picture)?.[1]));
    return width && height && !/kg-width-/u.test(names) && (width < 612 || height > width * 1.15) ? `<figure class="${names} narrow">${picture}` : whole;
  });
/** Markdown wants a space after some notes; Chinese does not. */
const tight = (html: string): string => html.replace(/(<\/sup>) (?=[\p{Script=Han}《「“])/gu, '$1');

/** The first words of a long one. */
export function openingOf(html: string): string[] {
  const top = tight(html).split(/<h[1-6][\s>]/u, 1)[0]!;
  const paragraphs = [...top.replace(/<(blockquote|ul|ol|figure|details|table|div)[\s>][\s\S]*?<\/\1>/gu, '').matchAll(/<p>([\s\S]*?)<\/p>/gu)].map(([, words]) => words!.replace(/<sup>[\s\S]*?<\/sup>/gu, '').replace(/<\/?a(?:\s[^>]*)?>/gu, '').trim()).filter((words) => words && !words.startsWith('<img'));
  const taken: string[] = [];
  for (const paragraph of paragraphs) {
    taken.push(paragraph);
    const { signs, words } = lengthOf(taken.join(' '));
    if (taken.length === 3 || (taken.length > 1 && signs + words * 1.7 > 150)) break;
  }
  return taken;
}

export const contentsOf = (html: string) => [...html.matchAll(/<h2[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/h2>/gu)]
  .filter(([, id]) => id !== 'footnote-label').map(([, id, words]) => ({ id: id!, words: words!.replace(/<sup>[\s\S]*?<\/sup>/gu, '').replace(/<(?!\/?(?:em|code)\b)[^>]+>/gu, '') }));

/**
 * Notes stand twice: beside the line they belong to, where there is room, and
 * at the end. Which of the two is seen is up to the styles.
 */
export function withNotes(html: string, words: { notes: string; note: string; back: string }): string {
  const section = NOTES.exec(html)?.[0];
  if (!section) return html;
  const notes = [...section.matchAll(/<li id="(?:user-content-)?fn-([^"]+)">([\s\S]*?)<\/li>(?=\s*(?:<li id="(?:user-content-)?fn-|<\/ol>\s*<\/section>))/gu)]
    .map(([, label, note]) => ({ label: label!, note: note!.replace(/\s*<a [^>]*data-footnote-backref[\s\S]*?<\/a>/gu, '').trim() }));
  const seen = new Set<string>();
  // What does not fit into a line stays at the end alone.
  const inline = (note: string) => (/<(?:ul|ol|pre|table|figure|blockquote|div)[\s>]/u.test(note) ? null : note.replace(/^<p>|<\/p>$/gu, '').replace(/<\/p>\s*<p>/gu, '<br>'));
  const text = html.replace(section, '').replace(/<sup><a href="#(?:user-content-)?fn-([^"]+)" id="[^"]*"[^>]*>(\d+)<\/a><\/sup>([,.;:!?，。、；：！？」』”）]*)/gu, (whole, label: string, number: string, stop: string) => {
    const note = notes.find((one) => one.label === label);
    if (!note) return whole;
    const first = !seen.has(label);
    seen.add(label);
    const beside = first ? inline(note.note) : null;
    return `<sup class="ref"><a href="#note-${number}"${first ? ` id="ref-${number}"` : ''} aria-label="${words.note} ${number}">${number}</a></sup>${stop}${beside === null ? '' : `<small class="beside"><b>${number}</b>${beside}</small>`}`;
  });
  const alone = notes.some(({ note }) => inline(note) === null);
  const list = notes.map(({ note }, index) => {
    const back = `<a class="back" href="#ref-${index + 1}">${words.back}</a>`;
    return `<li id="note-${index + 1}">${note.endsWith('</p>') ? `${note.slice(0, -4)} ${back}</p>` : `${note} ${back}`}</li>`;
  }).join('');
  return `${text}<section class="notes"${alone ? ' data-alone' : ''} aria-label="${words.notes}"><ol>${list}</ol></section>`;
}

/** Smaller sizes of a picture that Inkstone keeps. */
export const sizesOf = (address: string): string | undefined => (/\/media\/[a-f0-9]{32}\.(?:webp|png|jpg)$/u.test(address)
  ? [480, 800, 1320].map((width) => `${address}?w=${width} ${width}w`).join(', ') : undefined);
