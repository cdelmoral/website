# Editorial homepage preview

Run `bun run dev` and open `/style-guide/` to review the editorial styles. The theme buttons in the footer switch between light, dark, and system appearance. The style guide is served only by the development server.

`bun run lint` runs the editorial color check in CI. Put UI colors in `src/styles/tokens.css` and refer to the semantic variables or the Tailwind aliases. Artwork and data graphics may use literal colors when the colors are part of the image or carry data meaning. Keep those literals inside the asset under `public/artwork/` or document a focused exception in the lint script for inline artwork. The status indicator colors live alongside the palette and the text “Online” conveys the status. The existing Discovery badges retain their legacy colors pending the Procrastinate release.

The Mona Sans face and wireframe torus come from the [approved homepage prototype](https://github.com/cdelmoral/website/blob/344518f7440f72c28f70e28d6d583395108773ce/docs/redesign/homepage-site-status-prototype.html).

The static footer displays a dash when release evidence is missing. A release build can receive these variables for the same deployed revision.

| Variable | Evidence |
| --- | --- |
| `SITE_DEPLOYED_COMMIT` | Full 40-character SHA of the source revision serving the page |
| `SITE_DEPLOYED_DATE` | Date as YYYY-MM-DD from the successful deployment serving that revision |
| `SITE_HOME_TRANSFER_BYTES` | Compressed response body bytes for Home and its initial assets from a measured cold visit |

Preview builds leave these variables unset. Review the production-build layout before capturing baselines with a fixed Chromium version, viewport, and local fonts. The launch Specimen is tracked in issue #16.
