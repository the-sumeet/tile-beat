# Tile Beat

Turn run photos into beat-synced mosaic Reels. Everything runs in the browser: images, audio and
exports never leave the device.

1. Add photos and fill the tile grid.
2. Duplicate the frame and change a few tiles.
3. Add a track, then use **Fill beats** or place frames by hand.
4. Export an MP4. It is 1080 × 1920 unless you type another size.

## Development

```sh
npm install
npm run dev
npm run check && npm run lint && npm test
npm run test:e2e   # needs Google Chrome, ffmpeg and `npx playwright install webkit`
```

Export and storage need a secure context, so to test on a phone, serve the site over HTTPS.

## Deploy to GitHub Pages

1. In the GitHub repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
2. Push to `main`, or run **Deploy to GitHub Pages** manually from the **Actions** tab.
3. Once deployment finishes, open <https://the-sumeet.github.io/tile-beat/>.

The workflow uses Node.js 24, checks types and lint, runs unit tests with coverage, and deploys
`build/`. Browser/export tests remain a separate local check (`npm run test:e2e`). No deployment
secrets or backend are required.

GitHub Actions builds use `/tile-beat` as the base path; local development keeps `/`. To preview
the Pages build locally:

```sh
GITHUB_ACTIONS=true npm run build
GITHUB_ACTIONS=true npm run preview
# Open http://localhost:4173/tile-beat/
```

If the repository is renamed or a custom domain is added, update `paths.base` in `vite.config.ts`.
Projects are stored in the browser, so projects created on localhost are not available on the
GitHub Pages origin. To roll back a release, revert the offending commit and push to `main`.
