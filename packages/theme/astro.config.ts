import { satteri } from '@astrojs/markdown-satteri';
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';
import { createCssVariablesTheme } from 'shiki';

import { blog } from './src/blog.ts';

export default defineConfig({
  site: blog.site,
  trailingSlash: 'always',
  integrations: [sitemap()],
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  markdown: {
    // Quotes and dashes stay as they were written.
    processor: satteri({ features: { smartPunctuation: false } }),
    shikiConfig: { theme: createCssVariablesTheme({ name: 'ink', variablePrefix: '--code-', fontStyle: true }) },
  },
  // Only the letters of the face that was chosen go to readers.
  vite: { resolve: { alias: { '#face': fileURLToPath(new URL(`./src/styles/${blog.face}.css`, import.meta.url)) } } },
});
