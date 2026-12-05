# Editorial homepage and Specimen

Run `bun run dev` and open `/style-guide/` to review the editorial styles. The theme buttons in the footer switch between light, dark, and system appearance. The style guide is served only by the development server.

`bun run lint` runs the editorial color check in CI. Put UI colors in `src/styles/tokens.css` and refer to the semantic variables or the Tailwind aliases. Artwork and data graphics may use literal colors when the colors are part of the image or carry data meaning. Keep those literals inside the asset under `public/artwork/` or document a focused exception in the lint script for inline artwork. The status indicator colors live alongside the palette and the text “Online” conveys the status.

The Mona Sans face comes from the [approved homepage prototype](https://github.com/cdelmoral/website/blob/344518f7440f72c28f70e28d6d583395108773ce/docs/redesign/homepage-site-status-prototype.html).

The static footer displays a dash when release evidence is missing. A release build can receive these variables for the same deployed revision.

| Variable | Evidence |
| --- | --- |
| `SITE_DEPLOYED_COMMIT` | Full 40-character SHA of the source revision serving the page |
| `SITE_DEPLOYED_AT` | UTC timestamp as YYYY-MM-DDTHH:mm:ssZ when the Pages workflow prepares the release |
| `SITE_HOME_TRANSFER_BYTES` | Compressed response body bytes for Home and its initial assets from a measured cold visit |

The Pages workflow injects the source SHA and UTC release-preparation timestamp into the artifact. The Deployed field shows that timestamp to the minute with a UTC label. On Home, JavaScript fills in Home transfer after the page and fonts load when the build did not supply a measurement. The browser adds the encoded response body sizes of the navigation and its same-origin resources. When entering Home from another page on the site, it counts resources requested since that navigation began. The number excludes headers and can include cached resources. If a measurement is unavailable, the footer shows a dash.

## Specimen verification

The depth-2 Menger sponge retains 400 cubes and has 1,056 exposed square faces. The orthographic projection produces 528 visible SVG paths. Their coordinates, shading classes, and draw order match the [approved prototype](https://github.com/cdelmoral/website/blob/b8f2e19/docs/redesign/fractal-specimen-prototype.html). The production-build Playwright checks cover the accessible figure, caption, aspect ratio, and layout at 320, 390, 641, 768, and 1440 CSS px in light and dark themes with JavaScript and WebGL disabled.

The built `<figure>…</figure>` fragment, including its caption and excluding shared CSS, is **40,518 bytes raw and 7,858 bytes gzipped**. Measured from `dist/index.html` with Node 24.20.0 `zlib.gzipSync` at its default level. The approved prototype measured 7,818 bytes gzip.

A cold Home navigation against the local Astro preview recorded **73,620 encoded response-body bytes**. Chromium 159.0.8154.6 used a fresh browser context at 1440 × 900 with JavaScript enabled and waited for network idle. The total sums `encodedBodySize` from Navigation Timing and Resource Timing: 11,012 bytes of gzipped HTML, 7,839 of gzipped CSS, 5,405 of gzipped JavaScript, and 49,364 of WOFF2 fonts. This measurement excludes response headers and browser requests outside those timing entries.

Review baselines used Playwright 1.65.2 Chromium 159.0.8154.6 on Ubuntu 26.04, at the five widths above with a 900 CSS px viewport height and device scale factor 1. Full-page captures waited for fonts and used reduced motion with animations disabled. They used the site's Mona Sans and Inter files with the local system fonts; the monospaced labels resolved to DejaVu Sans Mono. Each capture was byte-identical after reload in the same environment.
