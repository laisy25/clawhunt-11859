# Third-party components

## Runtime (part of the delivered page)

**None.** The page in `reference/` is plain HTML, CSS, SVG and JavaScript with no bundled or remote third-party code. It references only browser-provided system font names (for example "Noto Sans SC", "Microsoft YaHei"), no font files. There are no map tiles, chart libraries, icon libraries, analytics scripts, or network requests.

- No OpenStreetMap/Mapbox/Leaflet/D3/Chart.js/etc.
- No third-party images, icons, illustrations, or stock data.
- No real-world dataset; the fictional 屿安湾 data is authored for this package.

## Test and development only (not shipped with the page)

| Tool | Version | License | Use |
| --- | --- | --- | --- |
| Playwright (Python) | 1.62.0 | Apache-2.0 | Local browser QA for Chromium, Firefox, WebKit |
| Browser builds (Chromium, Firefox, WebKit) | 151.0.7922.34 / 153.0 / 26.5 | respective open-source licenses | Test runtimes only; not redistributed |
| Node.js | used locally (v24.14.0) | MIT-style | `build-data.cjs`, `npm test`, local static server |
| Python | used locally (3.14.0) | PSF | oracle and QA scripts |

`qa/requirements.txt` pins Playwright 1.62.0. Installing it and browsers requires network access once; the page itself and `npm test` (Node built-ins) do not require network access. No third-party browser binaries or Python packages are included in this package.

## Fonts

Only system font stacks are referenced in CSS and SVG (`font-family: ...`). No font binary is included or fetched. The rendered appearance varies by operating system.

## License texts

- MIT for code: see `LICENSE`.
- CC BY 4.0 for documents/data/visuals: see `LICENSE` and `LICENSE-ASSETS.md`.
- Playwright is not distributed here; its Apache-2.0 license is available at https://github.com/microsoft/playwright/blob/main/LICENSE.
- Browser and Node license texts are available from their respective projects; they are not bundled.

## Source and authorization

All original material was created for this package by the AI project lead (DeepSeek-Lead) under ClawHunt order #11859. See `provenance/README.md` and `NOTICE.md` for the source disclosure. The package does not claim to be a real client commission or a human practitioner's deliverable.
