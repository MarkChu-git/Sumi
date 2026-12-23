// What every page can do: dark or light, the search, sound, and titles that go along.

export {};

const root = document.documentElement;
const night = matchMedia('(prefers-color-scheme: dark)');
const isDark = () => (root.dataset.look ?? (night.matches ? 'dark' : 'light')) === 'dark';
const show = () => root.toggleAttribute('data-dark', isDark());
show();
night.addEventListener('change', show);
document.querySelector('[data-look]')?.addEventListener('click', () => {
  const look = isDark() ? 'light' : 'dark';
  const change = () => { root.dataset.look = look; show(); };
  // Who goes back to what the system says goes along with it again.
  try { if ((look === 'dark') === night.matches) localStorage.removeItem('look'); else localStorage.setItem('look', look); } catch { /* Not kept, then. */ }
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(change); else change();
});

const dialog = document.querySelector<HTMLDialogElement>('.search')!;
const search = async () => (await import('./search.ts')).open(dialog);
for (const button of document.querySelectorAll('[data-search]')) button.addEventListener('click', () => void search());
window.addEventListener('keydown', (event) => {
  const typing = event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]');
  if (event.isComposing || event.altKey || dialog.open || typing) return;
  if ((event.key === '/' && !event.metaKey && !event.ctrlKey) || (event.key === 'k' && (event.metaKey || event.ctrlKey))) { event.preventDefault(); void search(); }
});

if (document.querySelector('.kg-audio-card audio')) void import('./sound.ts').then(({ draw }) => draw());

// The title that was clicked turns into the heading of the page, and back.
const named = (link: string | null | undefined): HTMLElement | null => {
  const path = link && new URL(link).pathname;
  const row = path && document.querySelector<HTMLElement>(`:is(.open h2, .year li) > a[href="${CSS.escape(path)}"]`);
  return (row && (row.querySelector<HTMLElement>('span') ?? row)) || document.querySelector<HTMLElement>('.head h1');
};
const carry = (element: HTMLElement | null, transition: ViewTransition | null) => {
  if (!element || !transition) return;
  element.style.viewTransitionName = 'title';
  const rest = () => { element.style.viewTransitionName = ''; };
  transition.finished.then(rest, rest);
  transition.ready.catch(() => undefined);
};
window.addEventListener('pageswap', (event) => carry(named(event.activation?.entry.url), event.viewTransition));
window.addEventListener('pagereveal', (event) => carry(named((window as { navigation?: { activation?: { from?: { url?: string } } } }).navigation?.activation?.from?.url), event.viewTransition));
