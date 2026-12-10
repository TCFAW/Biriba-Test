# Biriba v11 = ChatGPT QA12 + Claude v10

v11 builds on the QA12 sources from PR #1 (`qa12/`), so everything QA10–QA12 added stays:
- the reserve-pile receipt
- the animated QA11 home
- the sound switch and "جرّب الصوت" in Settings
- native Android/iOS projects

On top of that it brings in the v10 work and new card sounds.

## What changed in the QA12 source

| File | Change |
|---|---|
| `qa12/biriba-mobile-site/src/game-base.html` | Engine: `r.seen`, the cards each player took from the pile (public knowledge), kept through meld, discard and undo. Computer players: the v10 AI (danger-aware discards, pile policy, late-round decline) and the new **محترف** level. `LVN`, the level picker (4 buttons) and `addBot` accept `pro`. Theme colour `#030b09`. |
| `qa12/biriba-online-site/card-audio.js` | New card sounds. Only the sound generation (`profiles`, `sample`) was replaced; playback, unlocking, mute and dedupe are QA12's, untouched. |
| `qa12/biriba-online-site/claude-theme.css` (new) | v10 card faces and back, table glass, and the card motion: `fanIn` (hand enters), `dealIn` (new cards), `meldIn` (new melds), `drop` (discard), `breathe` (your turn). |
| `qa12/biriba-online-site/premium-ui.js` / `.css` | Home: the QA11 five-card deck is replaced by the earlier hand of seven (7 8 9 Joker J Q K) that fans in card by card (`fanIn`). The QA11 layout, buttons and replay button stay. One soft card sound plays as the cards land. `test-premium-release.cjs` now expects seven cards. |
| `qa12/biriba-online-site/frontend.py` | Injects `claude-theme.css` **before** `royal.css` + `premium-ui.css`, so QA11's home and shell keep their own look. |
| `qa12/biriba-online-site/server.mjs` | Online bots play at `pro` and are added as `pro`. A `hard` bot from an old room still plays. |
| `qa12/biriba-online-site/test-online.mjs` | Expects `pro` bots. |
| `qa12/biriba-native/scripts/native-bridge.js` + `native.test.mjs` | The Android/iOS app now talks to the owner's own Cloudflare Worker, `https://biriba-online-beta.typical-weaver.workers.dev`, instead of `biriba-online.artisticfly.chatgpt.site`. Switch to a custom domain before store release by changing `origin` here. |
| `qa12/biriba-mobile-site/dist/manifest.webmanifest` | Colours `#030b09`. |

## The new sounds

QA12 mixed sine tones into each click, so cards sounded like electronic beeps. v11 uses filtered noise only:
- **snap**: band-passed noise, 1 ms attack, fast decay. The edge of a card slapping down.
- **slide**: noise whose filter sweeps upward over its length. A card dragged across the cloth.
- **thud**: low-passed noise under a snap. The soft body of a card landing on felt.

Each clip is saturated just enough to sit at peak ≈ 5× RMS, which is loud on phone speakers without clipping.

| Clip | What it is |
|---|---|
| `draw` | slide + snap |
| `discard` | snap + strong thud |
| `meld` | 3 snaps |
| `packet` | slide + 2 snaps |
| `deal` | a riffle of 7 snaps |

Listen to both sets: `docs/sounds/qa12-old/*.wav` and `docs/sounds/v11-new/*.wav`.

## Built files in the repo root

These come from the v11 build:
- `index.html` and `biriba-offline-sw.js`: offline PWA.
- `online/index.html`
- `deploy/cloudflare/worker/index.mjs`: the online Worker.

`sw.js` stays so phones that installed the old version keep working.

## Build and test

```sh
cd qa12
(cd biriba-online-site && python3 build.py ../biriba-mobile-site/src/game-base.html)
python3 biriba-online-site/frontend.py biriba-mobile-site/src/game-base.html biriba-mobile-site/dist/index.html --standalone
(cd biriba-online-site && node test-online.mjs && node test-card-audio.cjs && node test-packet-notice.cjs && node test-premium-release.cjs && node ../test-biriba-packet-choice.cjs browser/index.html)
BIRIBA_HTML=qa12/biriba-mobile-site/dist/index.html node ../tools/ai-sim.js pro hard 200
```

All five QA12 test files pass.
- In simulation, **محترف** beats **صعب** by +79 points/round (200 rounds, 119–79).
- **صعب** beats **متوسط** by +299.

`test-biriba-table-layout.py` expects a Chrome at `/tmp/biriba-chrome` and was not run. Screenshots were checked instead.
