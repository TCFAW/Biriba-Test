# Biriba QA13: Claude v11 review and Cloudflare cutover candidate

Based on Claude's v11 commit. Keeps its seven-card home, royal-table styling,
filtered card sounds and Professional bot with memory of public pile pickups.
Holds early Ace–Joker–3 on Professional unless closing, the round is urgent,
or reaching an opening value warrants it. Declines an unhelpful short pile.
Table animations run only on changed objects; the portrait table geometry is unchanged.
Settings shows QA13 and whether this is web online, web offline or native.

Android (version code 12/version 1.0-qa13) and iOS point at the owner's existing
Cloudflare Worker, biriba-online-beta. Pre-cutover ChatGPT tables and guest
profiles remain on the old server; they are not automatically moved.
The APK includes offline play. No D1 migration is required for this patch.

Follow qa12/README.md to build. Deploy qa12/biriba-online-site/dist/server/index.js
as the main ES module on the existing Worker with its existing DB binding.
Never run deployment commands against another account or replace the database.
Check the visible QA13 badge and create/join a new test table before turning off
legacy hosting. Do not treat the draft or APK as proof of a live Worker deployment.

Portable portrait check (requires Python Playwright with Chromium or WebKit):
    python qa12/test-biriba-table-layout.py qa12/biriba-online-site/browser/index.html qa12/biriba-mobile-site/dist/index.html
For native: include staged qa12/biriba-native/www/index.html as a third path.
