# Biriba QA12 | بريبا

This is the canonical QA12 source for review, kept under `qa12/` so the existing public game and Claude v10 branch are not replaced. It includes the web UI, authoritative online server and migrations, offline/PWA files, and the Capacitor Android/iOS projects. QA12 follows QA10’s visible reserve-pile receipt and QA11’s redesigned home and card animations. QA12 improves card-sound playback and adds **جرّب الصوت / Test sound** in Settings. No game-rule changes were made in the audio patch.

## Build and test locally

Run from this directory with Python 3 and Node.js 22+:

```sh
mkdir -p biriba-online-site/browser biriba-native/vendor
(cd biriba-online-site && python3 build.py ../biriba-mobile-site/src/game-base.html)
python3 biriba-online-site/frontend.py biriba-mobile-site/src/game-base.html biriba-mobile-site/dist/index.html --standalone
(cd biriba-online-site && node test-online.mjs && node test-card-audio.cjs && node test-packet-notice.cjs && node test-premium-release.cjs && node ../test-biriba-packet-choice.cjs browser/index.html)
cp biriba-online-site/browser/index.html biriba-native/vendor/index.html
(cd biriba-native && npm ci && npm run stage && npm run sync && npm run check)
```

The online build writes the bundled Worker module to `biriba-online-site/dist/server/index.js`. It expects a Cloudflare D1 binding named `DB`. The numbered SQL files in `biriba-online-site/drizzle/` are the existing schema history. Use a separate test DB for local/QA smoke tests. No production binding IDs, deployment configuration or secrets are included. Nothing in this pull request deploys a site or migrates a database.

For native requirements and instructions, see [Biriba native](biriba-native/README.md). This is source only, with no signing materials or installed dependencies. Android QA12 is `1.0-qa12` (version code `11`); only a build signed with the original QA certificate can update the team’s signed APK in place. Real-device audio and iOS installation still need testing.
