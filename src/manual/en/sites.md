# Sites

Until a site is connected, posts appear at `/read`, on Inkstone itself. How to connect yours, step by step:

- [Next.js](nextjs.md)
- [Astro](astro.md)
- [Hugo](hugo.md)
- [Hexo](hexo.md)

Anything else made of Markdown files is connected as Hugo and Hexo are. A site of your own making reads the posts [from the API](api.md).

## A site you have already

Under **Settings, Sites**, press the + and give its address. Inkstone reads its name, its icon and its feed, and can bring the posts in from there. They keep their addresses, and count as published.

Many feeds only give the latest posts. To bring all of them, [import an export](transfer.md) of the old site. For a site made of files, give the address of its repository instead.

## What the rows are for

| Row | What it does |
| --- | --- |
| Post address | Where your site shows a post, with `{slug}` in the place of its name. Inkstone looks there to see whether a post is live. With the date in it: `{year}`, `{month}` and `{day}`. |
| Time zone | Only with the date in the address: where a day begins and ends. The same as on your site. |
| Translation address | The same for a translation, with `{lang}` as well. |
| Draft preview | A page of your site that shows drafts. Without one, the preview puts the draft into [a page you have published](#the-preview-in-your-own-design). |
| Share images | Draws the [picture for shared links](publish.md#the-picture-where-it-is-shared). |
| Repository | Where Inkstone writes the posts, for Hugo, Hexo and the like. |
| Deploy after publishing | Calls an address, the deploy hook, when a post goes out or comes back. It builds the site anew. |
| Access key | Lets your site read the posts. Not needed with a repository. |
| Drawn by the site | Blocks that your site has a look of its own for. |

## The preview in your own design

Once your site has a published post, the preview borrows its page and puts the draft in its place. There is nothing to install.

Parts of the page may still speak of the other post, such as its tags and its number of words. The colours in code may differ a little, and scripts of your theme do not run. A site with a **Draft preview** of its own shows drafts exactly.

## More than one site

The + opens another, with drafts, addresses and a key of its own. A key reads the posts of its own site only.
