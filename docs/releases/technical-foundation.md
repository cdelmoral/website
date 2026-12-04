# Technical Foundation and Cleanup

Baseline built from `42cd368e32495926b21f19968056e00d22fb72d6`, the starting revision of `redesign/launch` and `origin/master`.

## Route and content inventory

Compared the two Astro static builds by enumerating their HTML and generated feed and crawler files. For each HTML page, Chromium captured the rendered main text with normalized whitespace, ordered link destinations, and image paths and alternative text.

| Route | Content present before and after |
| --- | --- |
| `/` | Introduction, Science Exchange link, and GitHub, LinkedIn, and Flickr links |
| `/work/` | Google, Apple, Facebook, and McDonalds entries with dates, roles, and rendered bodies |
| `/projects/` | apexlogs and kbrd cards with titles, descriptions, and detail links |
| `/projects/apexlogs/` | Full article, publication date and reading time, index return link, repository and article links, and demo GIF |
| `/projects/kbrd/` | Full article, publication date and reading time, index return link, repository and article links, and keyboard layout image |
| `/procrastinate/` | Original introduction and all 11 Discoveries with authors, types, and destinations in their existing order |
| `/rss.xml` | Existing channel and both Project items, including their dates and descriptions |
| `/sitemap-index.xml` and `/sitemap-0.xml` | Index and all six HTML routes |
| `/robots.txt` | Existing crawler rules and sitemap index reference |

Main page text, link destinations, and images matched. Procrastinate gained one visually hidden page heading. The RSS, sitemap, and robots files matched after replacing the old origin with `https://cdelmoral.me`. Canonical and social URLs now use that origin, and the missing default social image was removed. The five removed static font files had no references. Inter and Lora remain loaded by their existing font stylesheets.

## Verification

- Baseline browser tests reproduced invisible content with JavaScript disabled, an incorrect canonical origin, and seven system-theme subscriptions after six client swaps. The fixed build exposes the content and uses one active subscription.
- Compared Chromium captures of the six HTML routes in both themes at 320, 768, and 1440 CSS px. The existing page layout, type, and content order were preserved, with accessibility adjustments to the light-mode text contrast, keyboard focus, and theme-control target sizes. The theme controls stay grouped on narrow screens.
- The PR workflow runs `bun run lint`, `bun run build` (Astro diagnostics and the static build), and the Playwright suite against the built site. Playwright covers document navigation without JavaScript, ordinary links, 320 px reflow, client navigation and history, theme modes, reduced motion, focus, metadata, and axe checks in both themes.
