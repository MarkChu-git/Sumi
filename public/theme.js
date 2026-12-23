// Before the first paint, so a chosen theme never flashes the other one.
try {
  const theme = localStorage.getItem('theme');
  if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
  const scale = localStorage.getItem('scale');
  if (scale === 'small' || scale === 'large') document.documentElement.dataset.scale = scale;
} catch { /* the system's will do */ }

// A page of the manual comes with its text before its code. Who presses Edit in between is not made to press again: `ready` in Docs.tsx looks for it.
document.addEventListener('click', ({ target }) => {
  if (target instanceof Element) target.closest('[data-early]')?.setAttribute('aria-busy', 'true');
});
