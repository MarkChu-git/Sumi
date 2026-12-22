// Code on the built-in pages, in the colours the editor has for it. What a site
// gets stays bare: most colour code in their own way.

import { parseFragment } from 'parse5';

import { codeHtml } from '../shared/text/code.ts';

const CODE = /<pre>(<code(?: class="language-([^"]*)")?[^>]*>)([^<]*)<\/code><\/pre>/gu;
const wordsOf = (html: string) => {
  // On its own a first line that is empty would be taken for the way the source is laid out.
  const [node] = parseFragment(`<b>${html}</b>`).childNodes;
  const [text] = node && 'childNodes' in node ? node.childNodes : [];
  return text && 'value' in text ? text.value : '';
};

/** With the number of each line beside it, where there is more than one. */
export const coloured = (html: string): string => html.replace(CODE, (_, open: string, language: string | undefined, inner: string) => {
  const code = wordsOf(inner);
  const count = code.replace(/\n$/u, '').split('\n').length;
  const numbers = count > 1 ? `<span class="lines" aria-hidden="true">${Array.from({ length: count }, (_line, index) => index + 1).join('\n')}</span>` : '';
  return `<pre>${numbers}${open}${codeHtml(code, language)}</code></pre>`;
});
