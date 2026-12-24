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
