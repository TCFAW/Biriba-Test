# بريبا v10 — كل التعديلات بالكود

الملف ده فيه **كل** تعديل اتعمل في v10، سطر بسطر، من غير ما حاجة تتساب.
نقطة البداية: الصفحة اللي موقع الأونلاين بيقدمها (`biriba-online-beta.typical-weaver.workers.dev`) زي ما هي، وده ناتج `frontend.py` من نسخة v9 (QA9).
كل الفروق اللي تحت محسوبة **بالظبط** بين الصفحة دي والنسخة الجديدة؛ مفيش أي تغيير تاني غير اللي مكتوب هنا.

## الفهرس

| # | التعديل | الملف | نوعه |
|---|---|---|---|
| ١ | المحرك بيسجّل الكروت اللي كل لاعب خدها من الأرض (معلومة عامة) | الصفحة: سكريبت المحرك `B` | ٦ أماكن |
| ٢ | الكمبيوتر: مستوى «صعب» اتقوّى ومستوى «محترف» جديد | الصفحة: سكريبت `AI` | الموديول كله |
| ٣ | اختيار المستوى فيه «محترف» | الصفحة: الواجهة + المحرك | ٣ سطور |
| ٤ | الشكل الجديد | الصفحة: `<style>` جديد قبل `#toast` | ٢٣٠ سطر CSS |
| ٥ | لون شريط الموبايل | الصفحة: `<meta name="theme-color">` | سطر |
| ٦ | نسخة الأوفلاين | `index.html` | ٦ مفاتيح زي `frontend.py --standalone` |
| ٧ | السيرفر: كمبيوتر الأونلاين بيلعب «محترف» | `server.mjs` جوه `deploy/cloudflare/worker/index.mjs` | ٣ سطور |
| ٨ | ملف السيرفر الجديد بيتبني إزاي | `deploy/cloudflare/worker/index.mjs` | سكريبت البناء |
| ٩ | الاختبارات | `tests/` | مسارات + «محترف» |
| ١٠ | ملفات الريبو التانية | `sw.js`، `manifest.webmanifest`، `README.txt`، `tools/ai-sim.js`، `deploy/` | |
| ١١ | الأرقام: الكمبيوتر اتقاس إزاي | `tools/ai-sim.js` + أداة الاختبار | |
| ملحق | الأدوات اللي اتعملت بيها النسخة (استخراج الكود من الـPDF، البناء، القياس) | — | للرجوع |

ملفات الـdiff الكاملة موجودة كمان جنب الملف ده في `docs/patches/`.

---

## ١) المحرك: الكروت اللي اتاخدت من الأرض

لما حد بياخد الأرض، كل اللاعيبة شافوا الكروت دي — يعني معلومة عامة، أي لاعب محترف بيفتكرها.
المحرك بقى يسجلها في `r.seen[seat]`، ويشيل منها اللي اتنزّل في فتحة أو اترمى. الـ«رجوع» (undo) بيرجّعها كمان.
الحالات القديمة المحفوظة اللي مفيهاش `seen` شغالة عادي (كل الأماكن متأمنة بـ `r.seen ||` / `if (r.seen)`).
الكمبيوتر بس هو اللي بيقرا الحقل ده — والواجهة مبتعرضوش.


```diff
--- engine
+++ engine
@@ -99,7 +99,7 @@
     G.dealer = (G.dealer + 1) % 4; G.rn++;
     G.r = {
       n: G.rn, trump: isJ(up) ? -1 : suit(up), stock: deck, pile: [up], hands, packets,
-      pk: [false, false], pkHolder: [-1, -1], pkPlayed: [false, false], packetChoice: null,
+      seen: [[], [], [], []], pk: [false, false], pkHolder: [-1, -1], pkPlayed: [false, false], packetChoice: null,
       melds: [[], []], mid: 1, turn: (G.dealer + 1) % 4, phase: 'draw', tn: 1,
       need: G.extra ? [90, 90] : G.scores.map(needFor), startMelds: 0, last: false, undo: null, log: [], res: null,
     };
@@ -236,7 +236,7 @@
       if (G.status !== 'lobby') no('اللعب بدأ خلاص');
       const i = a.seat != null ? a.seat : G.seats.findIndex(x => !x);
       if (i < 0 || i > 3 || G.seats[i]) no('مفيش مكان فاضي');
-      const lv = ['easy', 'medium', 'hard'].includes(a.level) ? a.level : 'medium';
+      const lv = ['easy', 'medium', 'hard', 'pro'].includes(a.level) ? a.level : 'medium';
       G.seats[i] = { id: 'bot' + i, name: 'كمبيوتر ' + '١٢٣٤'[i], bot: lv };
     },
     kick(G, seat, a) {
@@ -265,7 +265,9 @@
       if (a.src === 'pile') {
         if (r.last && !canGoOut(r, team(seat))) no('الكومة خلصت — اقفل الجولة');
         if (!r.pile.length) no('الأرض فاضية');
-        const n = r.pile.length; h.push(...r.pile); r.pile = [];
+        const n = r.pile.length; h.push(...r.pile);
+        // everyone saw these cards go into this hand: public knowledge until they are played
+        r.seen = r.seen || [[], [], [], []]; r.seen[seat].push(...r.pile); r.pile = [];
         log(G, seat, `خد الأرض (${n})`);
       } else {
         if (r.last) no('الكومة خلصت — خد الأرض أو اقفل الجولة');
@@ -274,7 +276,7 @@
       }
       markPlayed(r, seat);
       r.phase = 'play'; r.startMelds = r.melds[team(seat)].length;
-      r.undo = JSON.stringify({ hands: r.hands, packets: r.packets, pk: r.pk, pkHolder: r.pkHolder, pkPlayed: r.pkPlayed, melds: r.melds, mid: r.mid, log: r.log });
+      r.undo = JSON.stringify({ seen: r.seen || null, hands: r.hands, packets: r.packets, pk: r.pk, pkHolder: r.pkHolder, pkPlayed: r.pkPlayed, melds: r.melds, mid: r.mid, log: r.log });
     },
     meld(G, seat, a) {
       needTurn(G, seat, 'play');
@@ -303,6 +305,7 @@
         log(G, seat, 'نزّل فتحة');
       }
       r.hands[seat] = removeAll(r.hands[seat], cards);
+      if (r.seen) r.seen[seat] = removeAll(r.seen[seat], cards);
       afterEmpty(G, seat);
     },
     flip(G, seat, a) {
@@ -324,6 +327,7 @@
       checkNeed(G, seat);
       markPlayed(r, seat);
       r.hands[seat] = removeAll(r.hands[seat], [a.card]);
+      if (r.seen) r.seen[seat] = removeAll(r.seen[seat], [a.card]);
       r.pile.push(a.card);
       log(G, seat, 'رمى ' + label(a.card));
       if (!r.hands[seat].length) {
@@ -336,7 +340,8 @@
     undo(G, seat) {
       needTurn(G, seat, 'play');
       if (!G.r.undo) no('مفيش حاجة ترجع');
-      Object.assign(G.r, JSON.parse(G.r.undo));
+      const u = JSON.parse(G.r.undo); if (u.seen == null) delete u.seen;
+      Object.assign(G.r, u);
     },
     choosePacket(G, seat, a) {
       needTurn(G, seat, 'packet');
```


## ٢) الكمبيوتر (AI)

### إيه اللي اتغيّر في التفكير

| | «صعب» القديم | «صعب» الجديد | «محترف» (جديد) |
|---|---|---|---|
| ياخد الأرض | لما الأرض تفيده حسب حسبة متحفظة | لما يكون فيها كارتين أو أكتر، أو كارت واحد مفيد | زي «صعب» |
| آخر الجولة | — | لو الكومة فيها ١٢ كارت أو أقل (أو الخصم على وشك يقفل) ميخدش أرض مش هتفيده | من ١٨ كارت |
| الرمي | يتجنب يرمي حاجة تركب على فتحات الخصم | + بيحسب قيمة الأرض للّاعب اللي بعده بالكروت اللي يعرف إنها معاه (`r.seen`) ويرمي اللي يفيده أقل | زي «صعب» |
| الجوكر | بيحتفظ بيه لحد آخر الجولة | بيستعمله على طول | + بيبني فتحات من كارتين + جوكر من الأول |

«سهل» و«متوسط» **زي ما هم بالظبط** (اتأكدت إن نتايجهم متطابقة ١٠٠٪ مع القديم في ٨٠٠ جولة).

### الفرق بالكود (قبل ← بعد)

```diff
--- AI (قبل)
+++ AI (بعد)
@@ -16,6 +16,7 @@
   const okWild = (c, su, ctx) => ctx.trump == null || ctx.trump < 0 || su !== ctx.trump || ctx.forced || (!B.isJ(c) && B.suit(c) === su);
   function forcedWild(G, t, P, needNow, wantOut) {
     const r = G.r, hand = r.hands[G.r.turn];
+    if (P && P.forceW) return true; // hard/pro: a wild in hand is worth more on the table
     return !!needNow || r.stock.length <= 4 || (!r.melds[t].some(B.isBiriba) && r.stock.length <= 12) || (wantOut && hand.length <= 3);
   }
   const setsOK = (r, t, seat) => r.pk[t] && (r.pkPlayed[t] || r.pkHolder[t] === seat);
@@ -27,7 +28,14 @@
     // hard: also keeps jokers for clean/late biribas and avoids discarding next to what is on the pile
     hard: { pile: 'eval', pileBar: 0, pileCost: 0.05, hard: true, wildBir: 'always', wildPairs: 'bigHand', wildAddAny: false, guard: true, near: 60, ptsW: 0.6, noise: 0, addSkip: 0, smartOut: true, serW: 32 },
   };
-  const NAMES = { easy: 'سهل', medium: 'متوسط', hard: 'صعب' };
+  /* Levels tuned by thousands of computer-vs-computer rounds:
+     hard: takes the pile once it has 2 cards (or 1 useful card), but late in the round leaves a pile it
+           cannot use (it would only be penalty points in hand); reads the cards the next player took from
+           the pile and does not feed them; uses its wilds instead of sitting on them.
+     pro:  all of that, plus it builds melds with a wild early and stops taking useless piles sooner. */
+  LV.hard = { ...LV.hard, pro: true, danger: 1, pileBar: -1e9, minPile: 2, late: 12, lateG: 0, forceW: 1, wp: 0 };
+  LV.pro = { ...LV.hard, late: 18, wp: 1 };
+  const NAMES = { easy: 'سهل', medium: 'متوسط', hard: 'صعب', pro: 'محترف' };
 
   function rng(seed) {
     let a = seed >>> 0;
@@ -128,7 +136,9 @@
     const gainNow = handValue(hand.concat(pile), own, allow, 0, r.trump) - handValue(hand, own, allow, 0, r.trump);
     // future (sertina) value only counts while there is time left to use it, and never alone for a small pile
     const gain = P.serW && r.stock.length > 8 ? handValue(hand.concat(pile), own, allow, P.serW, r.trump) - handValue(hand, own, allow, P.serW, r.trump) : gainNow;
-    if (gainNow <= 0 && pile.length < 3 && !pile.some(isW)) return false;
+    if (gainNow <= 0 && pile.length < (P.minPile || 3) && !pile.some(isW)) return false;
+    // late in the round a pile we cannot use is just penalty points in hand when someone goes out
+    if (P.late && gainNow <= 0 && !pile.some(isW) && (r.stock.length <= P.late || (B.canGoOut(r, 1 - t) && [1, 3].map(d => r.hands[(seat + d) % 4].length).some(n => n <= 3)))) return false;
     const wilds = pile.filter(isW).length;
     const toBiriba = pile.some(c => !isW(c) && own.some(m => m.c.length === 6 && fits(m, c))) || pile.some(c => isW(c) && own.some(m => m.c.length === 6 && m.w < 0 && fits(m, c) && okWild(c, m.s, { trump: r.trump })));
     const score = gain + wilds * 25 + (toBiriba ? 120 : 0) - P.pileCost * B.sum(pile);
@@ -186,6 +196,11 @@
     const oppSets = r.pk[1 - t] && r.pkPlayed[1 - t];
     const pileNat = r.pile.filter(c => !isW(c));
     const sc = new Map();
+    // what the next opponent gains from the pile if this card goes on top (they know their own cards; we know the ones they took)
+    const o = (seat + 1) % 4, ko = (r.seen && r.seen[o]) || [], oAllow = setsOK(r, 1 - t, o);
+    const pileV = X => handValue(ko.concat(X), opp, oAllow, 0, r.trump) - handValue(ko, opp, oAllow, 0, r.trump);
+    const base = P.pro ? pileV(r.pile) : 0;
+    const danger = c => Math.max(0, pileV(r.pile.concat(c)) - base);
     for (const c of hand) {
       if (isW(c)) { sc.set(c, B.isJ(c) ? 1e6 : 5e5); continue; }
       let k = 0;
@@ -209,6 +224,7 @@
           || (oppSets && pileNat.some(d => B.rank(d) === B.rank(c)));
         if (near) k += P.near;
       }
+      if (P.pro) k += P.danger * danger(c);
       sc.set(c, k - B.pts(c) * P.ptsW + rnd() * P.noise);
     }
     return hand.slice().sort((a, b) => sc.get(a) - sc.get(b));
@@ -224,8 +240,9 @@
     return put - left > -B.sum(r.hands[seat]);
   }
 
+
   // Plays one whole turn. Returns every intermediate state (for animation); the last one is the result.
-  function turn(G0, seat, level, rnd = Math.random, onAction) {
+  function turn(G0, seat, level, rnd = Math.random, onAction, force) {
     const P = LV[level] || LV.medium, t = seat % 2;
     let G = G0;
     const steps = [];
@@ -254,7 +271,7 @@
           trump: r.trump, forced,
           allowSet: allow,
           wBir: P.wildBir === 'always' || r.stock.length < 30,
-          wPairs: P.pile === 'easy' || closing || urgent,
+          wPairs: P.pile === 'easy' || closing || urgent || P.wp === 1,
           preferWild: P.pile !== 'easy',
         };
         if (own.length && !needNow && rnd() >= P.addSkip) {
@@ -292,14 +309,15 @@
         if (live() && !tryA({ k: 'endLast' })) { tryA({ k: 'undo' }); tryA({ k: 'endLast' }); }
         return steps;
       }
-      const pile = choosePile(G, seat, P, rnd);
+      const pile = force && force.src ? force.src === 'pile' : choosePile(G, seat, P, rnd);
       if (!tryA({ k: 'draw', src: pile ? 'pile' : 'stock' })) tryA({ k: 'draw', src: pile ? 'stock' : 'pile' });
     }
     if (!live()) return steps;
     play();
     if (!live()) return steps;
     if (G.r.last) { if (!tryA({ k: 'endLast' })) { tryA({ k: 'undo' }); tryA({ k: 'endLast' }); } return steps; }
-    for (const c of discardOrder(G, seat, P, rnd)) if (tryA({ k: 'discard', card: c })) { choosePacket(); return steps; }
+    const order = discardOrder(G, seat, P, rnd);
+    for (const c of order) if (tryA({ k: 'discard', card: c })) { choosePacket(); return steps; }
     if (tryA({ k: 'undo' })) for (const c of discardOrder(G, seat, P, rnd)) if (tryA({ k: 'discard', card: c })) { choosePacket(); return steps; }
     return steps;
   }
```


### موديول الكمبيوتر الجديد كامل


```js
/* Computer players for Biriba. They see only what a real player sees: their own hand,
   the melds on the table, the pile, card counts, scores and the stock size. */
const AI = (() => {
  const isW = c => B.isJ(c) || B.rank(c) === 2;
  const posOf = c => (B.rank(c) === 1 ? [1, 14] : [B.rank(c)]);
  const fits = (m, c) => (m.t === 'r' ? m.c.length < 13 && !!B.solveRun([...m.c, c], 'hi') : !!B.solveSet([...m.c, c]));
  // a 2 is best used in its own suit, then a joker, then a 2 of another suit
  const wildFor = (ws, suit) => ws.slice().sort((a, b) => rankW(a, suit) - rankW(b, suit));
  const rankW = (c, suit) => (!B.isJ(c) && B.suit(c) === suit ? 0 : B.isJ(c) ? 1 : 2);
  // open runs of a team (not yet a closed sertina) and whether a card could still go into one of them
  const openRuns = own => own.filter(m => m.t === 'r' && m.c.length < 13);
  const runSuit = m => { const n = m.filter(c => !isW(c)); return n.length && n.every(c => B.suit(c) === B.suit(n[0])) && B.solveRun(m, 'hi') ? B.suit(n[0]) : -1; };
  const gapTo = (m, c) => Math.min(...m.c.filter(d => !isW(d)).flatMap(d => posOf(d).flatMap(p => posOf(c).map(q => Math.abs(p - q)))));
  const material = (m, c) => !isW(c) && B.suit(c) === m.s && !m.c.some(d => !B.isJ(d) && B.rank(d) === B.rank(c));
  // the trump run stays clean: only its own-suit 2 may stand in it as a wild, unless the bot has no other way
  const okWild = (c, su, ctx) => ctx.trump == null || ctx.trump < 0 || su !== ctx.trump || ctx.forced || (!B.isJ(c) && B.suit(c) === su);
  function forcedWild(G, t, P, needNow, wantOut) {
    const r = G.r, hand = r.hands[G.r.turn];
    if (P && P.forceW) return true; // hard/pro: a wild in hand is worth more on the table
    return !!needNow || r.stock.length <= 4 || (!r.melds[t].some(B.isBiriba) && r.stock.length <= 12) || (wantOut && hand.length <= 3);
  }
  const setsOK = (r, t, seat) => r.pk[t] && (r.pkPlayed[t] || r.pkHolder[t] === seat);
  const LV = {
    // easy: mostly draws blind, wastes jokers, misses additions, throws almost at random
    easy: { pile: 'easy', wildBir: 'always', wildPairs: 'always', wildAddAny: true, guard: false, near: 0, ptsW: 0, noise: 60, addSkip: 0.4, smartOut: false, serW: 0 },
    // medium: takes a useful pile, extends melds first, never feeds the other team's melds
    medium: { pile: 'eval', pileBar: 4, pileCost: 0.1, wildBir: 'always', wildPairs: 'bigHand', wildAddAny: false, guard: true, near: 30, ptsW: 0.4, noise: 6, addSkip: 0, smartOut: true, serW: 22 },
    // hard: also keeps jokers for clean/late biribas and avoids discarding next to what is on the pile
    hard: { pile: 'eval', pileBar: 0, pileCost: 0.05, hard: true, wildBir: 'always', wildPairs: 'bigHand', wildAddAny: false, guard: true, near: 60, ptsW: 0.6, noise: 0, addSkip: 0, smartOut: true, serW: 32 },
  };
  /* Levels tuned by thousands of computer-vs-computer rounds:
     hard: takes the pile once it has 2 cards (or 1 useful card), but late in the round leaves a pile it
           cannot use (it would only be penalty points in hand); reads the cards the next player took from
           the pile and does not feed them; uses its wilds instead of sitting on them.
     pro:  all of that, plus it builds melds with a wild early and stops taking useless piles sooner. */
  LV.hard = { ...LV.hard, pro: true, danger: 1, pileBar: -1e9, minPile: 2, late: 12, lateG: 0, forceW: 1, wp: 0 };
  LV.pro = { ...LV.hard, late: 18, wp: 1 };
  const NAMES = { easy: 'سهل', medium: 'متوسط', hard: 'صعب', pro: 'محترف' };

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  function planRuns(nat, used) {
    const out = [];
    for (let s = 0; s < 4; s++) for (;;) {
      const pos = new Map();
      for (const c of nat) if (!used.has(c) && B.suit(c) === s) for (const p of posOf(c)) if (!pos.has(p)) pos.set(p, c);
      let best = null, cur = [];
      for (let p = 1; p <= 15; p++) {
        const c = p <= 14 ? pos.get(p) : undefined;
        if (c !== undefined && !cur.includes(c)) cur.push(c);
        else { if (cur.length >= 3 && (!best || cur.length > best.length)) best = cur; cur = c !== undefined ? [c] : []; }
      }
      if (!best) break;
      best.forEach(c => used.add(c)); out.push(best);
    }
    return out;
  }

  // New melds a hand can put down. ctx: {allowSet, wBir, wPairs}
  function planMelds(hand, ctx) {
    const wild = hand.filter(isW), nat = hand.filter(c => !isW(c)), used = new Set();
    const melds = planRuns(hand.filter(c => !B.isJ(c)), used);
    if (ctx.allowSet) {
      const by = {};
      nat.forEach(c => { if (!used.has(c)) (by[B.rank(c)] = by[B.rank(c)] || []).push(c); });
      for (const k in by) if (by[k].length >= 3) { melds.push(by[k]); by[k].forEach(c => used.add(c)); }
    }
    let w = wild.filter(c => !used.has(c));
    if (ctx.wBir) for (const m of melds) if (w.length && m.length === 6 && B.solveRun(m, 'hi')) { const c = wildFor(w, B.suit(m[0]))[0]; if (okWild(c, B.suit(m[0]), ctx) && B.solveRun([...m, c], 'hi')) { m.push(c); w = w.filter(x => x !== c); } }
    if (ctx.wPairs) {
      while (w.length) {
        const free = nat.filter(c => !used.has(c));
        let found = null;
        let best = -Infinity;
        for (let i = 0; i < free.length && (ctx.preferWild || !found); i++) for (let j = i + 1; j < free.length; j++) {
          const a = free[i], b = free[j], su = B.suit(a);
          const dist = su === B.suit(b) ? Math.min(...posOf(a).flatMap(p => posOf(b).map(q => Math.abs(p - q)))) : Infinity;
          const canRun = dist > 0 && dist <= 2, canSet = ctx.allowSet && B.rank(a) === B.rank(b);
          if (!canRun && !canSet) continue;
          const wc = wildFor(w, su)[0], tr = [a, b, wc];
          const run = canRun && B.solveRun(tr, 'hi'), set = canSet && B.solveSet(tr);
          if (!(run && okWild(wc, su, ctx)) && !set) continue;
          if (!ctx.preferWild) { found = tr; break; }
          const edge = run && (run.w === 0 || run.w === 2);
          const weakAce = run && run.lo === 1 && run.w === 1 && B.isJ(wc);
          const score = (set ? 40 : edge ? 25 : 10) + B.pts(a) + B.pts(b) - (B.isJ(wc) ? 12 : 0) - (weakAce ? 25 : 0);
          if (score > best) { best = score; found = tr; }
        }
        if (!found) break;
        used.add(found[0]); used.add(found[1]); w = w.filter(x => x !== found[2]); melds.push(found);
      }
    }
    return melds.filter(m => B.solveRun(m, 'hi') || (ctx.allowSet && B.solveSet(m))).sort((a, b) => b.length - a.length);
  }

  // Rough worth of a hand: what it can put on the table now
  function handValue(hand, own, allowSet, serW = 0, trump = null) {
    const plan = planMelds(hand, { allowSet, wBir: true, wPairs: false, trump });
    const inPlan = new Set(plan.flat());
    const runs = openRuns(own);
    let v = 0;
    for (const m of plan) {
      const su = runSuit(m);
      if (serW && runs.some(x => x.s === su && m.some(c => material(x, c)))) { v += m.length * 6; continue; }
      v += B.sum(m) + (m.length >= 7 ? 80 : m.length >= 5 ? 15 : 0);
    }
    for (const c of hand) if (!inPlan.has(c) && !isW(c)) {
      if (own.some(m => fits(m, c))) v += B.pts(c) + 4;
      else if (serW && runs.some(m => material(m, c) && gapTo(m, c) <= 3)) v += 5;
    }
    return v;
  }

  // biriba first: only go out once the team has one (or the stock is nearly gone)
  function desireOut(G, t, P) {
    if (!P.smartOut) return true;
    const r = G.r;
    if (!r.melds[t].some(B.isBiriba)) return r.stock.length <= 4;
    const close = openRuns(r.melds[t]).some(m => m.c.length >= 10);
    return !close || r.stock.length <= 12;
  }

  function choosePile(G, seat, P, rnd) {
    const r = G.r, t = seat % 2, hand = r.hands[seat], pile = r.pile, own = r.melds[t], allow = setsOK(r, t, seat);
    if (!pile.length) return false;
    if (!r.stock.length) return true;
    const top = pile[pile.length - 1];
    if (P.pile === 'easy') {
      const helps = own.some(m => fits(m, top)) || planMelds(hand.concat(top), { allowSet: allow }).flat().includes(top);
      return helps && rnd() < 0.6;
    }
    // a pile card that grows one of our melds, or makes a new meld with the hand, is worth taking
    const gainNow = handValue(hand.concat(pile), own, allow, 0, r.trump) - handValue(hand, own, allow, 0, r.trump);
    // future (sertina) value only counts while there is time left to use it, and never alone for a small pile
    const gain = P.serW && r.stock.length > 8 ? handValue(hand.concat(pile), own, allow, P.serW, r.trump) - handValue(hand, own, allow, P.serW, r.trump) : gainNow;
    if (gainNow <= 0 && pile.length < (P.minPile || 3) && !pile.some(isW)) return false;
    // late in the round a pile we cannot use is just penalty points in hand when someone goes out
    if (P.late && gainNow <= 0 && !pile.some(isW) && (r.stock.length <= P.late || (B.canGoOut(r, 1 - t) && [1, 3].map(d => r.hands[(seat + d) % 4].length).some(n => n <= 3)))) return false;
    const wilds = pile.filter(isW).length;
    const toBiriba = pile.some(c => !isW(c) && own.some(m => m.c.length === 6 && fits(m, c))) || pile.some(c => isW(c) && own.some(m => m.c.length === 6 && m.w < 0 && fits(m, c) && okWild(c, m.s, { trump: r.trump })));
    const score = gain + wilds * 25 + (toBiriba ? 120 : 0) - P.pileCost * B.sum(pile);
    return score > P.pileBar;
  }

  function findAdd(G, seat, P, keepMin, wantOut, forced = false) {
    const r = G.r, t = seat % 2, hand = r.hands[seat], tctx = { trump: r.trump, forced };
    if (hand.length - 1 < keepMin) return null;
    const own = r.melds[t].slice().sort((a, b) => b.c.length - a.c.length);
    let best = null, high = -Infinity;
    for (const c of hand) if (!B.isJ(c)) for (const m of own) {
      if (m.t === 'r' && m.c.length >= 13) continue;
      if (m.t === 'r' && !isW(c) && !material(m, c)) continue;
      if (m.t === 's' && (isW(c) || m.r !== B.rank(c))) continue;
      const all = [...m.c, c], s = m.t === 'r' ? B.solveRun(all, m.w === 0 ? 'lo' : 'hi') : B.solveSet(all);
      if (!s || (isW(c) && s.c[s.w] === c)) continue;
      if (P.pile === 'easy') return { c, id: m.id };
      const delta = (B.bonus(s, r.trump)?.v || 0) - (B.bonus(m, r.trump)?.v || 0);
      const score = delta + 5 * m.c.length + B.pts(c) + (s.w < 0 ? 12 : 0);
      if (score > high) { high = score; best = { c, id: m.id }; }
    }
    if (best) return best;
    const birOK = P.wildBir === 'always' || r.stock.length < 30;
    for (const m of own) for (const c of wildFor(hand.filter(isW), m.t === 'r' ? m.s : -1)) {
      if (m.w >= 0) continue;
      const ok = P.wildAddAny || (m.t === 'r' && m.c.length === 6 && birOK) || (hand.length <= 2 && wantOut);
      if (ok && (m.t !== 'r' || okWild(c, m.s, tctx)) && fits(m, c)) return { c, id: m.id };
    }
    return null;
  }

  function bridgeAdd(G, seat, P, keepMin, wantOut, forced = false) {
    const r = G.r, t = seat % 2, hand = r.hands[seat], ws = hand.filter(isW), tctx = { trump: r.trump, forced };
    if (!ws.length) return null;
    const late = r.stock.length < 20;
    for (const m of openRuns(r.melds[t]).sort((a, b) => b.c.length - a.c.length)) {
      if (m.w >= 0) continue;
      const nat = hand.filter(c => material(m, c)).sort((a, b) => gapTo(m, a) - gapTo(m, b));
      for (const w of wildFor(ws, m.s)) {
        if (!okWild(w, m.s, tctx)) continue;
        const add = [w];
        for (const c of nat) if (!add.some(d => !isW(d) && B.rank(d) === B.rank(c)) && B.solveRun([...m.c, ...add, c], 'hi') && m.c.length + add.length < 13) add.push(c);
        const n = add.length - 1, len = m.c.length + add.length;
        if (!n || hand.length - add.length < keepMin) continue;
        const ok = P.wildAddAny || (len >= 7 && m.c.length < 7) || (late && n >= 2) || (wantOut && hand.length - add.length <= 1);
        if (ok) return { cards: add, id: m.id };
      }
    }
    return null;
  }

  function discardOrder(G, seat, P, rnd) {
    const r = G.r, t = seat % 2, hand = r.hands[seat], opp = r.melds[1 - t], own = r.melds[t];
    const oppSets = r.pk[1 - t] && r.pkPlayed[1 - t];
    const pileNat = r.pile.filter(c => !isW(c));
    const sc = new Map();
    // what the next opponent gains from the pile if this card goes on top (they know their own cards; we know the ones they took)
    const o = (seat + 1) % 4, ko = (r.seen && r.seen[o]) || [], oAllow = setsOK(r, 1 - t, o);
    const pileV = X => handValue(ko.concat(X), opp, oAllow, 0, r.trump) - handValue(ko, opp, oAllow, 0, r.trump);
    const base = P.pro ? pileV(r.pile) : 0;
    const danger = c => Math.max(0, pileV(r.pile.concat(c)) - base);
    for (const c of hand) {
      if (isW(c)) { sc.set(c, B.isJ(c) ? 1e6 : 5e5); continue; }
      let k = 0;
      for (const d of hand) if (d !== c && !isW(d)) {
        if (B.suit(d) === B.suit(c)) {
          const dist = Math.min(...posOf(c).flatMap(p => posOf(d).map(q => Math.abs(p - q))));
          k += dist === 0 ? 2 : dist === 1 ? 12 : dist === 2 ? 6 : 0;
        }
        if (B.rank(d) === B.rank(c)) k += r.pk[t] ? 8 : 3;
      }
      if (own.some(m => fits(m, c))) k += 40;
      // sertina material: a card our own run can still use (more if it is close to the run, and for the trump suit)
      for (const m of openRuns(own)) if (material(m, c)) { k += P.serW * (gapTo(m, c) <= 3 ? 1.5 : 1) * (m.s === r.trump ? 1.3 : 1); break; }
      if (P.guard) {
        // plays straight onto their melds: avoid, and never hand them a sertina
        const hit = opp.filter(m => fits(m, c));
        if (hit.some(m => m.t === 'r' && m.c.length === 12)) k += 2e6;
        else if (hit.length) k += 2e5;
        // sits next to a card already on the pile (helps whoever takes it)
        const near = pileNat.some(d => B.suit(d) === B.suit(c) && Math.min(...posOf(c).flatMap(p => posOf(d).map(q => Math.abs(p - q)))) <= 2)
          || (oppSets && pileNat.some(d => B.rank(d) === B.rank(c)));
        if (near) k += P.near;
      }
      if (P.pro) k += P.danger * danger(c);
      sc.set(c, k - B.pts(c) * P.ptsW + rnd() * P.noise);
    }
    return hand.slice().sort((a, b) => sc.get(a) - sc.get(b));
  }

  function lastTake(G, seat, P, rnd) {
    if (P.pile === 'easy') return rnd() < 0.5;
    const r = G.r, t = seat % 2, hand = r.hands[seat].concat(r.pile);
    const plan = planMelds(hand, { allowSet: true, wBir: true, wPairs: true });
    const melded = new Set(plan.flat());
    for (const c of hand) if (!melded.has(c) && r.melds[t].some(m => fits(m, c))) melded.add(c);
    const put = B.sum([...melded]), left = B.sum(hand) - put;
    return put - left > -B.sum(r.hands[seat]);
  }


  // Plays one whole turn. Returns every intermediate state (for animation); the last one is the result.
  function turn(G0, seat, level, rnd = Math.random, onAction, force) {
    const P = LV[level] || LV.medium, t = seat % 2;
    let G = G0;
    const steps = [];
    const tryA = a => { const x = B.apply(G, seat, a); if (x.err) return false; G = x.G; steps.push(G); onAction?.(a); return true; };
    const live = () => G.status === 'playing' && G.r.turn === seat;
    const choosePacket = () => {
      if (!live() || G.r.phase !== 'packet') return false;
      const choices = B.availablePackets(G.r);
      if (!choices.length) return false;
      return tryA({ k: 'choosePacket', packet: choices[Math.min(choices.length - 1, Math.floor(rnd() * choices.length))] });
    };

    function play() {
      for (let g = 0; g < 60 && live(); g++) {
        if (G.r.phase === 'packet' && choosePacket()) continue;
        if (G.r.phase !== 'play') break;
        const r = G.r, hand = r.hands[seat], own = r.melds[t], allow = setsOK(r, t, seat);
        const wantOut = desireOut(G, t, P);
        const keepMin = r.pk[t] && !wantOut ? 2 : 0;
        const needNow = r.need[t] && r.startMelds === 0 && !own.length ? r.need[t] : 0;
        const forced = forcedWild(G, t, P, needNow, wantOut);
        const closing = hand.length <= 4 && (!r.pk[t] || (wantOut && B.canGoOut(r, t)));
        const threatened = B.canGoOut(r, 1 - t) && [1 - t, 3 - t].some(s => r.hands[s].length <= 2);
        const urgent = r.last || r.stock.length <= (P.hard ? 7 : 10) || threatened;
        const ctx = {
          trump: r.trump, forced,
          allowSet: allow,
          wBir: P.wildBir === 'always' || r.stock.length < 30,
          wPairs: P.pile === 'easy' || closing || urgent || P.wp === 1,
          preferWild: P.pile !== 'easy',
        };
        if (own.length && !needNow && rnd() >= P.addSkip) {
          const add = findAdd(G, seat, P, keepMin, wantOut, forced);
          if (add && tryA({ k: 'meld', cards: [add.c], to: add.id })) continue;
          const br = add ? null : bridgeAdd(G, seat, P, keepMin, wantOut, forced);
          if (br && tryA({ k: 'meld', cards: br.cards, to: br.id })) continue;
        }
        let plan = planMelds(hand, ctx);
        if (needNow && plan.reduce((a, m) => a + B.sum(m), 0) < needNow) plan = planMelds(hand, { ...ctx, wBir: true, wPairs: true });
        let chosen = [], left = hand.length;
        const runs = openRuns(own).slice(), dump = r.stock.length <= 4;
        for (const m of plan) {
          const su = runSuit(m);
          // a second run of the same suit splits the cards the sertina needs: hold it in hand instead
          // (a run of second-deck duplicates of cards already in our run is fine — the run cannot use them)
          const splits = su >= 0 && runs.some(x => x.s === su && m.some(c => material(x, c)));
          if (splits && !needNow && !dump && !(wantOut && left - m.length <= 1)) continue;
          if (left - m.length >= keepMin) { chosen.push(m); left -= m.length; if (su >= 0) runs.push({ s: su, c: m }); }
        }
        if (needNow && chosen.reduce((a, m) => a + B.sum(m), 0) < needNow) chosen = [];
        if (P.pile === 'easy') chosen = chosen.slice(0, 1);
        let did = false;
        for (const m of chosen) if (live() && G.r.phase === 'play' && G.r.hands[seat].length - m.length >= keepMin && m.every(c => G.r.hands[seat].includes(c)) && tryA({ k: 'meld', cards: m })) did = true;
        if (did) continue;
        break;
      }
    }

    choosePacket();
    if (!live()) return steps;
    if (G.r.phase === 'draw') {
      if (G.r.last) {
        if (G.r.pile.length && lastTake(G, seat, P, rnd)) { tryA({ k: 'draw', src: 'pile' }); play(); }
        if (live() && !tryA({ k: 'endLast' })) { tryA({ k: 'undo' }); tryA({ k: 'endLast' }); }
        return steps;
      }
      const pile = force && force.src ? force.src === 'pile' : choosePile(G, seat, P, rnd);
      if (!tryA({ k: 'draw', src: pile ? 'pile' : 'stock' })) tryA({ k: 'draw', src: pile ? 'stock' : 'pile' });
    }
    if (!live()) return steps;
    play();
    if (!live()) return steps;
    if (G.r.last) { if (!tryA({ k: 'endLast' })) { tryA({ k: 'undo' }); tryA({ k: 'endLast' }); } return steps; }
    const order = discardOrder(G, seat, P, rnd);
    for (const c of order) if (tryA({ k: 'discard', card: c })) { choosePacket(); return steps; }
    if (tryA({ k: 'undo' })) for (const c of discardOrder(G, seat, P, rnd)) if (tryA({ k: 'discard', card: c })) { choosePacket(); return steps; }
    return steps;
  }

  // cards in the order a careful player would throw them (used when a player's time runs out)
  const throwOrder = (G, seat) => discardOrder(G, seat, LV.medium, () => 0.5);
  return { turn, rng, NAMES, LEVELS: Object.keys(LV), planMelds, throwOrder };
})();
if (typeof module !== 'undefined') module.exports = AI;
```


## ٣) «محترف» في اختيار المستوى

نفس الفرق اللي في الـdiff الكامل تحت؛ متجمّع هنا:


```diff
-const LVN = { easy: 'سهل', medium: 'متوسط', hard: 'صعب' };
+const LVN = { easy: 'سهل', medium: 'متوسط', hard: 'صعب', pro: 'محترف' };

-const levelPicker = () => `<div class="seg" role="group" aria-label="درجة الصعوبة">${['easy', 'medium', 'hard'].map(l => ...
+const levelPicker = () => `<div class="seg lv4" role="group" aria-label="درجة الصعوبة">${['easy', 'medium', 'hard', 'pro'].map(l => ...

 (في المحرك، H.addBot)
-      const lv = ['easy', 'medium', 'hard'].includes(a.level) ? a.level : 'medium';
+      const lv = ['easy', 'medium', 'hard', 'pro'].includes(a.level) ? a.level : 'medium';
```


- الكلاس `lv4` بيخلي الأزرار ٤ جنب بعض (معرّف في CSS الشكل الجديد).
- الترجمة الإنجليزي جاهزة: كلمة «محترف» موجودة أصلاً في `EN_TEXT` كـ "Expert".

## ٤) الشكل الجديد

ستايل واحد جديد بيتحط **آخر حاجة** قبل `<div id="toast">`، يعني بعد كل الستايلات القديمة (بما فيها `royal.css`) فبيغطّي عليها من غير ما نمسح أي حاجة قديمة.
جزئين: الأول للعبة والشاشات، والتاني للـshell بتاع الأونلاين (الشريط اللي فوق، الشريط اللي تحت، المتجر، الباكيهات).

ملاحظات:
- الخطوط `Readex Pro` و`Inter` مكتوبة بالاسم بس ومش بتتحمّل من برّه (الـCSP بتاع السيرفر بيمنع ده)، فالموبايل بيستعمل خطوط النظام — زي النسخة القديمة.
- ضهر الكروت والترابيزات اللي بتتشترى من المتجر لسه شغالة: قواعدها (`:root[data-back=...]` و`--felt`) أقوى من القواعد الجديدة، والإضاءة بقت بتاخد لونها من `--felt`.

### الجزء الأول (theme.css)

```css
/* ===== 2026 look: a modern night-table card game =====
   Deep emerald table under a soft spotlight, glass HUD panels, crisp white cards with big indices,
   gold for team 1, sky blue for team 2, smooth motion. Everything below overrides the older styles. */
:root{
  --bg0:#030b09;--bg1:#071a15;--felt:#0f4d3d;--felt2:#06241c;
  --ink:#f4f7f5;--dim:#9fb8ae;--mute:#6f8a80;
  --gold:#f7c64a;--gold2:#e19b1c;--rose:#6cc9ff;--sky:#6cc9ff;--sky2:#2b8fe0;
  --card:#ffffff;--cink:#15171c;--red:#e0253a;
  --line:rgba(255,255,255,.09);--line2:rgba(255,255,255,.16);
  --panel:rgba(255,255,255,.055);--glass:rgba(10,30,24,.55);
  --bad:#ff6b5e;--pk:#b892ff;--fresh:#5df2a0;
  --r-lg:22px;--r-md:16px;--r-sm:12px;
  --shadow:0 10px 30px rgba(0,0,0,.45);
  --font:"Readex Pro","Cairo",system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;
  --num:"Inter","SF Pro Display",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
}
html{background:var(--bg0)}
body{
  font-family:var(--font);font-size:15.5px;letter-spacing:0;color:var(--ink);
  background:
    radial-gradient(120% 60% at 50% 38%,rgba(32,140,108,.34),transparent 62%),
    radial-gradient(90% 50% at 50% 100%,rgba(247,198,74,.06),transparent 70%),
    linear-gradient(180deg,var(--bg1),var(--bg0)) fixed;
}
body::before{content:"";position:fixed;inset:0;pointer-events:none;z-index:0;opacity:.35;mix-blend-mode:overlay;
  background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .5 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")}
#app{position:relative;z-index:1}
h1,h2,h3{font-family:var(--font);font-weight:800;letter-spacing:-.01em}

/* ---------- controls ---------- */
.btn{min-height:50px;border-radius:999px;border:1px solid var(--line2);background:var(--panel);font-weight:700;font-size:15.5px;
  transition:transform .12s ease,background .2s,border-color .2s,box-shadow .2s;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
.btn:hover{background:rgba(255,255,255,.09)}
.btn:active,.pill:active,.ib:active,.seg button:active{transform:scale(.97)}
.btn.pri{background:linear-gradient(135deg,#ffd768,#f0a91e);color:#241600;border:0;
  box-shadow:0 8px 24px rgba(240,169,30,.35),inset 0 1px 0 rgba(255,255,255,.5)}
.btn.pri:hover{filter:brightness(1.05)}
.btn.ghost{border-color:transparent;background:none;color:var(--dim)}
input{min-height:50px;border-radius:var(--r-sm);border:1px solid var(--line2);background:rgba(0,0,0,.28);font-family:var(--font);transition:border-color .2s,box-shadow .2s}
input:focus{outline:none;border-color:var(--gold);box-shadow:0 0 0 4px rgba(247,198,74,.18)}
input::placeholder{color:var(--mute)}
.seg{gap:4px;padding:4px;border-radius:999px;background:rgba(0,0,0,.3);border:1px solid var(--line)}
.seg button{min-height:42px;border-radius:999px;border:0;background:none;color:var(--dim);font-weight:700;transition:background .2s,color .2s,box-shadow .2s}
.seg button[aria-pressed=true]{background:linear-gradient(135deg,#ffd768,#f0a91e);color:#241600;box-shadow:0 4px 14px rgba(240,169,30,.3)}
.seg.lv4{grid-template-columns:repeat(4,minmax(0,1fr))}
.note{color:var(--dim)}
.or{color:var(--mute)}

/* ---------- cards ---------- */
.cd{border-radius:calc(var(--w)*.13);border:0;padding:calc(var(--w)*.07) calc(var(--w)*.09);
  background:linear-gradient(160deg,#ffffff 0%,#f7f7f9 60%,#eceef2 100%);color:var(--cink);
  box-shadow:0 0 0 1px rgba(0,0,0,.08),0 2px 3px rgba(0,0,0,.18),0 8px 18px rgba(0,0,0,.28)}
.cd b{font:800 calc(var(--w)*.36)/1 var(--num);letter-spacing:-.04em}
.cd i{font-size:calc(var(--w)*.3);line-height:1.05;margin-top:1px}
.cd .big{bottom:9%;inset-inline:auto;right:8%;font-size:calc(var(--w)*.58);opacity:1;line-height:1}
.cd.rd{color:var(--red)}
.cd b.t{letter-spacing:-.1em;transform:scaleX(.86)}
.cd.back{background:
    radial-gradient(circle at 50% 50%,rgba(247,198,74,.9) 0 9%,transparent 10%),
    repeating-conic-gradient(from 45deg at 50% 50%,#1f3a8a 0 25%,#16296a 0 50%) 0 0/12px 12px;
  border:3px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.2),0 8px 18px rgba(0,0,0,.35)}
.cd.back::after{content:"";position:absolute;inset:3px;border-radius:calc(var(--w)*.08);border:1.5px solid rgba(247,198,74,.65)}
.cd.w{outline:2px dashed #8b5cf6;outline-offset:-4px}
.cd.jk{background:linear-gradient(160deg,#fffdf6,#f5efe0)}

/* ---------- home ---------- */
.hero{padding-top:calc(18px + env(safe-area-inset-top))}
.fan{height:176px}
.fan .cd{transition:transform .5s cubic-bezier(.2,.8,.2,1);animation:fanIn .8s cubic-bezier(.2,.8,.2,1) both}
.fan .cd:nth-child(2){animation-delay:.04s}.fan .cd:nth-child(3){animation-delay:.08s}.fan .cd:nth-child(4){animation-delay:.12s}
.fan .cd:nth-child(5){animation-delay:.16s}.fan .cd:nth-child(6){animation-delay:.2s}.fan .cd:nth-child(7){animation-delay:.24s}
@keyframes fanIn{from{opacity:0;translate:0 40px}}
.hero h1{font-size:clamp(52px,14vw,72px);font-weight:900;margin-top:6px;letter-spacing:-.02em;
  background:linear-gradient(180deg,#fff1c2,#f7c64a 55%,#d48a10);-webkit-background-clip:text;background-clip:text;color:transparent;
  text-shadow:none;filter:drop-shadow(0 6px 18px rgba(247,198,74,.25))}
.hero small{display:inline-block;margin-top:2px;padding:2px 10px;border-radius:999px;background:var(--panel);border:1px solid var(--line);color:var(--dim);font-size:11.5px;letter-spacing:.04em}
.hero p{color:var(--dim);font-size:15px;max-width:30ch;margin-inline:auto}
.start{gap:14px;margin-top:20px;padding:20px;border-radius:28px;background:linear-gradient(180deg,rgba(255,255,255,.07),rgba(255,255,255,.03));
  border:1px solid var(--line2);box-shadow:var(--shadow),inset 0 1px 0 rgba(255,255,255,.06);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
.start label,.player-setup label,.team-setup legend{color:var(--dim);font-weight:600;font-size:13px}
.team-setup{border-color:var(--line);border-radius:var(--r-md)}

/* ---------- top bars and sheets ---------- */
.top{background:rgba(3,11,9,.7);border-bottom:1px solid var(--line);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
.x{border-radius:999px;border-color:var(--line2)}
.ov{background:rgba(2,8,6,.66);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);animation:fade .2s ease-out}
.sheet{border-radius:28px;border:1px solid var(--line2);background:linear-gradient(180deg,rgba(22,52,43,.96),rgba(8,24,19,.97));
  box-shadow:0 30px 80px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,255,255,.08);animation:pop .28s cubic-bezier(.2,.9,.3,1.2)}
.sheet h2{font-size:26px;color:var(--ink)}
@keyframes fade{from{opacity:0}}
@keyframes pop{from{opacity:0;transform:translateY(16px) scale(.96)}}
.res .tm{border-radius:var(--r-md);background:rgba(255,255,255,.04);border:1px solid var(--line)}
.res .t0{box-shadow:inset 0 3px 0 var(--gold)}.res .t1{box-shadow:inset 0 3px 0 var(--sky)}
.res .t0 h3{color:var(--gold)}.res .t1 h3{color:var(--sky)}
.res li{border-color:var(--line)}
.res .tot{font-family:var(--font)}
.num{font-family:var(--num);font-feature-settings:"tnum"}
.toast{border-radius:999px;background:rgba(60,14,10,.92);border:1px solid rgba(255,107,94,.6);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);
  box-shadow:0 12px 30px rgba(0,0,0,.5);animation:pop .25s ease-out;font-size:14px}
.toast.ok{background:rgba(14,48,36,.92);border-color:rgba(93,242,160,.55)}
.htab td,.htab th{border-color:var(--line)}
.htab th.t0{color:var(--gold)}.htab th.t1{color:var(--sky)}
.menu .btn{width:100%}
.help h3{color:var(--gold)}

/* ---------- lobby ---------- */
.code{font-family:var(--num);font-weight:900;color:var(--gold);text-shadow:0 0 30px rgba(247,198,74,.35)}
.tbl .oval{background:radial-gradient(circle at 50% 40%,#1a7a5f,#0a3328);border:5px solid rgba(247,198,74,.7);font-family:var(--font);font-weight:800}
.seat{border-radius:var(--r-md);background:rgba(6,26,20,.9);border:1.5px solid var(--line2);box-shadow:var(--shadow)}
.seat.t0{border-color:var(--gold)}.seat.t1{border-color:var(--sky)}
.seat.me{background:rgba(247,198,74,.14)}
.hostbots{border-radius:var(--r-lg);background:var(--panel)}

/* ---------- game table ---------- */
.g{gap:7px}
.gbar{gap:6px;padding-top:8px}
.ib{min-width:42px;min-height:42px;border-radius:14px;border:1px solid var(--line2);background:var(--glass);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);font-size:17px;transition:transform .12s}
.ib.gold{background:linear-gradient(135deg,#ffd768,#f0a91e);color:#241600}
.sp{min-height:42px;align-items:center;gap:7px;padding:4px 12px 4px 6px;border-radius:14px;background:var(--glass);border:1px solid var(--line2);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);font-size:12px;color:var(--dim)!important}
.sp::before{content:"";flex:none;width:8px;height:24px;border-radius:4px;background:var(--gold)}
.sp.t1::before{background:var(--sky)}
.sp b{font:800 17px/1 var(--num);color:var(--ink);font-feature-settings:"tnum"}
.sp.t0 b{color:var(--gold)}.sp.t1 b{color:var(--sky)}
.trc{width:42px;height:42px;border-radius:14px;font-size:22px;box-shadow:0 0 0 2px rgba(247,198,74,.85),0 6px 16px rgba(0,0,0,.35);background:linear-gradient(160deg,#fff,#eef0f3)}
.players{gap:6px}
.pc{min-height:46px;border-radius:16px;background:var(--glass);border:1px solid var(--line);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);transition:box-shadow .3s,border-color .3s}
.pc .av{width:36px;height:36px;border-radius:12px;border:0;font-weight:800;color:#241600;background:linear-gradient(135deg,#ffd768,#e7a21f);box-shadow:inset 0 1px 0 rgba(255,255,255,.5)}
.pc.t1 .av{color:#04223a;background:linear-gradient(135deg,#9adcff,#3a9be6)}
.pc.t0,.pc.t1{border-color:var(--line)}
.pc.turn{border-color:transparent;box-shadow:0 0 0 2px var(--gold),0 0 24px rgba(247,198,74,.45);animation:turn2 1.6s ease-in-out infinite}
.pc.t1.turn{box-shadow:0 0 0 2px var(--sky),0 0 24px rgba(108,201,255,.45);animation-name:turn3}
@keyframes turn2{50%{box-shadow:0 0 0 2px var(--gold),0 0 8px rgba(247,198,74,.2)}}
@keyframes turn3{50%{box-shadow:0 0 0 2px var(--sky),0 0 8px rgba(108,201,255,.2)}}
.pc.pk .av{box-shadow:0 0 0 2px #0b1f19,0 0 0 4px var(--pk),0 0 16px rgba(184,146,255,.6)}
.pc b{font-size:13px;font-weight:700}
.pc .pn span{color:var(--mute);font-size:11px}
.pc .n{font:800 12px/22px var(--num);min-width:24px;border-radius:8px;background:rgba(255,255,255,.92)}
.pc .tmr.cl{font-family:var(--num);border-radius:8px}
.think{color:var(--gold)!important}

.zone{border-radius:var(--r-lg);background:linear-gradient(180deg,rgba(255,255,255,.045),rgba(255,255,255,.015));border:1px solid var(--line);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.04);padding:6px 8px}
.zone.t0{box-shadow:inset 0 2px 0 rgba(247,198,74,.55)}
.zone.t1{box-shadow:inset 0 2px 0 rgba(108,201,255,.55)}
.zone.t0,.zone.t1{border-color:var(--line)}
.zl{top:-11px;inset-inline-start:14px;line-height:20px;padding:0 10px;border-radius:999px;background:#0a211a;border:1px solid var(--line2);box-shadow:0 4px 10px rgba(0,0,0,.35)}
.zl b{font:700 12px var(--font)}
.zone.t1 .zl b{color:var(--sky)}
.zl .pts{font-family:var(--num);font-size:12.5px}
.bg{border-radius:6px;background:rgba(255,255,255,.1);font-family:var(--font)}
.bg.warn{background:rgba(255,107,94,.18);color:#ffb3ab}
.melds .empty{color:var(--mute)}
.ml{border-radius:12px;transition:background .2s,border-color .2s;animation:meldIn .35s cubic-bezier(.2,.9,.3,1.2) both}
@keyframes meldIn{from{opacity:0;transform:translateY(10px) scale(.92)}}
.ml.bir{border-color:rgba(247,198,74,.65);background:linear-gradient(180deg,rgba(247,198,74,.18),rgba(247,198,74,.05));box-shadow:0 0 18px rgba(247,198,74,.18)}
.ml.tgt{border:2px dashed var(--gold);background:rgba(247,198,74,.1)}
.ml .bd{font-family:var(--font);border-radius:6px;background:#0a211a;border-color:var(--line2)}
.ml .bd.gold{background:linear-gradient(135deg,#ffd768,#f0a91e)}
.ml .fl{border-radius:10px;background:#0a211a}
.cd.m{border-radius:calc(var(--w)*.12);box-shadow:0 0 0 1px rgba(0,0,0,.1),0 -2px 5px rgba(0,0,0,.18)}
.cd.m b{font-family:var(--num)}

.stk2{color:var(--dim);font-family:var(--num);font-weight:700}
.stk2.can .cd{box-shadow:0 0 0 3px var(--gold),0 0 22px rgba(247,198,74,.55)}
.stk2.can .cd{animation:breathe 1.8s ease-in-out infinite}
@keyframes breathe{50%{transform:translateY(-3px)}}
.pile2{border-radius:var(--r-lg);border:1.5px dashed rgba(255,255,255,.14);background:rgba(0,0,0,.18);min-height:70px;transition:border-color .2s,box-shadow .2s,background .2s}
.pile2.can{border:1.5px solid var(--gold);box-shadow:0 0 0 4px rgba(247,198,74,.12),0 0 24px rgba(247,198,74,.25)}
.pile2.tgt{border:2px dashed var(--gold);background:rgba(247,198,74,.1)}
.pile2 .empty{color:var(--mute)}
.phint,.zhint{font-family:var(--font);background:linear-gradient(135deg,#ffd768,#f0a91e);box-shadow:0 4px 12px rgba(0,0,0,.35)}
.cd.p:last-child{animation:drop .35s cubic-bezier(.2,.9,.3,1.25)}
@keyframes drop{from{transform:translateY(-26px) rotate(-8deg) scale(1.15);opacity:0}}
.yt{border-radius:999px;font-family:var(--font);font-size:12.5px;padding:4px 12px;background:linear-gradient(135deg,#ffd768,#f0a91e);box-shadow:0 4px 14px rgba(240,169,30,.35)}
.yt b{font-family:var(--num)}
.pill{min-height:42px;border-radius:999px;border:1px solid var(--line2);background:var(--glass);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);font-family:var(--font)}
.pill.pri{background:linear-gradient(135deg,#ffd768,#f0a91e);box-shadow:0 6px 18px rgba(240,169,30,.4);animation:breathe 1.8s ease-in-out infinite}

.handbar{background:linear-gradient(180deg,transparent,rgba(0,0,0,.35))}
.handbar.mine{background:linear-gradient(180deg,rgba(247,198,74,.0),rgba(247,198,74,.10) 30%,rgba(0,0,0,.35))}
.handbar.mine::before{content:"";position:absolute;top:0;left:12%;right:12%;height:2px;border-radius:2px;background:linear-gradient(90deg,transparent,var(--gold),transparent);opacity:.8}
.handbar.pk{box-shadow:none}
.handbar.pk::after{content:"";position:absolute;top:0;left:30%;right:30%;height:2px;background:linear-gradient(90deg,transparent,var(--pk),transparent)}
.cd.h{transition:transform .18s cubic-bezier(.2,.9,.3,1.3),box-shadow .18s;box-shadow:-4px 0 10px rgba(0,0,0,.35),0 0 0 1px rgba(0,0,0,.08)}
.cd.h.sel{transform:translateY(-16px);box-shadow:0 0 0 3px var(--gold),0 10px 22px rgba(0,0,0,.45),0 0 22px rgba(247,198,74,.35)}
.cd.h.new{box-shadow:0 0 0 3px var(--fresh),0 0 18px rgba(93,242,160,.5);animation:dealIn .45s cubic-bezier(.2,.9,.3,1.2) both}
@keyframes dealIn{from{transform:translateY(-40px) scale(.85);opacity:0}}
.cd.h.sel.new{box-shadow:0 0 0 3px var(--gold),0 0 18px rgba(93,242,160,.5)}
.drag-ghost{filter:drop-shadow(0 14px 24px rgba(0,0,0,.55))}
/* only the top card of the pile and the last card of each hand row show the big suit */
.cd.p:last-child .big{display:block;font-size:calc(var(--w)*.5)}
.cd.h .big{display:none}.cd.h:last-child .big{display:block}
.pc{gap:5px;padding:4px;padding-inline-end:6px}
.pc .av{width:30px;height:30px;border-radius:10px;font-size:14px}
.pc .pn{flex:1}
.pc b{font-size:12px}
.pc .n{min-width:22px;padding:0 5px}
@media (orientation:landscape){.sp{max-width:none;padding-inline-end:12px}.sp .team-caption{display:none}}
```


### الجزء التاني (theme-live.css)

```css
/* v10 look over the app shell (top bar, tab dock, flow screens, packets) */
.app-shell{background:transparent}
.shell-top{background:rgba(3,11,9,.72);border-bottom:1px solid var(--line);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
.shell-brand{color:var(--gold);font-weight:800}
.shell-dock{background:rgba(3,11,9,.78);border-top:1px solid var(--line);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px)}
.dock-key{border-radius:14px;color:var(--mute);transition:color .2s,background .2s}
.dock-key[aria-current=page]{color:var(--gold);background:rgba(247,198,74,.1);border-color:rgba(247,198,74,.3)}
.dock-key svg,.shell-user .nav-icon,.cos-avatar{border-radius:12px;border-color:var(--line2);color:var(--ink);background:rgba(255,255,255,.07);box-shadow:none}
.dock-key[aria-current=page] svg{color:#241600;border-color:transparent;background:linear-gradient(135deg,#ffd768,#f0a91e);box-shadow:0 4px 14px rgba(240,169,30,.35)}
.home-rules>.nav-back,.cos-page>.nav-back{background:rgba(3,11,9,.8);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}
.flow-head{background:none!important}
.shell-page[data-screen=settings] .shell-panel{background:rgba(14,36,29,.96);border-color:var(--line2);border-radius:24px}
.room-danger{border-color:rgba(255,107,94,.6)!important;color:#ffd9d4!important;background:rgba(255,107,94,.16)!important}
/* the score pills share the bar with avatar and chat: the colour stripe names the team, the number stays readable */
.gbar .sp .team-caption{display:none}
.gbar .sp{padding-inline-end:12px}
/* packets look like the new card back */
.packet-back,.g .mid2 .packet-back{border:2px solid #fff;border-radius:6px;color:var(--gold);box-shadow:0 0 0 1px rgba(0,0,0,.2),0 4px 10px rgba(0,0,0,.35);
  background:repeating-conic-gradient(from 45deg at 50% 50%,#1f3a8a 0 25%,#16296a 0 50%) 0 0/10px 10px}
.g .mid2 .packet-slot{background:rgba(255,255,255,.04);border:1px solid var(--line);border-radius:10px}
.packet-slot:not([disabled]){border-color:var(--gold);background:rgba(247,198,74,.12);box-shadow:0 0 16px rgba(247,198,74,.4)}
.bot-note{color:var(--gold)}
/* bought tables tint the spotlight (they set --felt/--felt2); the default back matches the new look */
body{background:
    radial-gradient(120% 60% at 50% 38%,color-mix(in srgb,var(--felt) 75%,transparent),transparent 64%),
    radial-gradient(90% 50% at 50% 100%,rgba(247,198,74,.06),transparent 70%),
    linear-gradient(180deg,color-mix(in srgb,var(--felt2) 70%,#000),#030b09) fixed}
.cos-preview[data-back="back-default"] .cd.back{background:
    radial-gradient(circle at 50% 50%,rgba(247,198,74,.9) 0 9%,transparent 10%),
    repeating-conic-gradient(from 45deg at 50% 50%,#1f3a8a 0 25%,#16296a 0 50%) 0 0/12px 12px;border-color:#fff}
.cos-preview{background:radial-gradient(circle at 50% 30%,var(--felt),var(--felt2));border-radius:20px}
```


## ٥) لون شريط الموبايل

```diff
-<meta name="theme-color" content="#0a3d2f">
+<meta name="theme-color" content="#030b09">
```


## الفرق الكامل للصفحة (الموقع الحالي ← `online/index.html`)

ده بيجمع ١ و٢ و٣ و٤ و٥ مع بعض — **مفيش أي سطر تاني اتغيّر**.


```diff
--- live/index.html
+++ online/index.html
@@ -5,7 +5,7 @@
 <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
 <title>بريبا أونلاين</title>
 <script>window.addEventListener('error', function (e) { var a = document.getElementById('app'); if (a && /بتحمّل/.test(a.textContent)) { var p = document.createElement('p'); p.style.color = '#ffb3a1'; p.textContent = 'حصل خطأ: ' + (e.message || e); a.appendChild(p); } });</script>
-<meta name="theme-color" content="#0a3d2f">
+<meta name="theme-color" content="#030b09">
 <meta name="apple-mobile-web-app-capable" content="yes">
 <meta name="mobile-web-app-capable" content="yes">
 <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
@@ -448,6 +448,238 @@
 @media(max-width:420px){.gbar{gap:4px}.gbar .sp{padding-inline:5px}.gbar .game-avatar{width:36px;height:36px}.gbar .game-avatar .avatar-glyph{font-size:21px}.pc .av{width:33px;height:33px;min-width:33px}.players.four .av{width:27px;height:27px;min-width:27px}}
 @media (orientation:landscape) and (max-height:420px){.shell-top{min-height:50px;padding-block:2px}.shell-avatar{width:42px;height:42px}.shell-avatar .avatar-glyph{font-size:24px}.shell-lang .nav-tile{min-height:36px}.pc .av{width:34px;height:34px;min-width:34px}}
 </style>
+<style>
+/* ===== 2026 look: a modern night-table card game =====
+   Deep emerald table under a soft spotlight, glass HUD panels, crisp white cards with big indices,
+   gold for team 1, sky blue for team 2, smooth motion. Everything below overrides the older styles. */
+:root{
+  --bg0:#030b09;--bg1:#071a15;--felt:#0f4d3d;--felt2:#06241c;
+  --ink:#f4f7f5;--dim:#9fb8ae;--mute:#6f8a80;
+  --gold:#f7c64a;--gold2:#e19b1c;--rose:#6cc9ff;--sky:#6cc9ff;--sky2:#2b8fe0;
+  --card:#ffffff;--cink:#15171c;--red:#e0253a;
+  --line:rgba(255,255,255,.09);--line2:rgba(255,255,255,.16);
+  --panel:rgba(255,255,255,.055);--glass:rgba(10,30,24,.55);
+  --bad:#ff6b5e;--pk:#b892ff;--fresh:#5df2a0;
+  --r-lg:22px;--r-md:16px;--r-sm:12px;
+  --shadow:0 10px 30px rgba(0,0,0,.45);
+  --font:"Readex Pro","Cairo",system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;
+  --num:"Inter","SF Pro Display",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
+}
+html{background:var(--bg0)}
+body{
+  font-family:var(--font);font-size:15.5px;letter-spacing:0;color:var(--ink);
+  background:
+    radial-gradient(120% 60% at 50% 38%,rgba(32,140,108,.34),transparent 62%),
+    radial-gradient(90% 50% at 50% 100%,rgba(247,198,74,.06),transparent 70%),
+    linear-gradient(180deg,var(--bg1),var(--bg0)) fixed;
+}
+body::before{content:"";position:fixed;inset:0;pointer-events:none;z-index:0;opacity:.35;mix-blend-mode:overlay;
+  background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .5 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")}
+#app{position:relative;z-index:1}
+h1,h2,h3{font-family:var(--font);font-weight:800;letter-spacing:-.01em}
+
+/* ---------- controls ---------- */
+.btn{min-height:50px;border-radius:999px;border:1px solid var(--line2);background:var(--panel);font-weight:700;font-size:15.5px;
+  transition:transform .12s ease,background .2s,border-color .2s,box-shadow .2s;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
+.btn:hover{background:rgba(255,255,255,.09)}
+.btn:active,.pill:active,.ib:active,.seg button:active{transform:scale(.97)}
+.btn.pri{background:linear-gradient(135deg,#ffd768,#f0a91e);color:#241600;border:0;
+  box-shadow:0 8px 24px rgba(240,169,30,.35),inset 0 1px 0 rgba(255,255,255,.5)}
+.btn.pri:hover{filter:brightness(1.05)}
+.btn.ghost{border-color:transparent;background:none;color:var(--dim)}
+input{min-height:50px;border-radius:var(--r-sm);border:1px solid var(--line2);background:rgba(0,0,0,.28);font-family:var(--font);transition:border-color .2s,box-shadow .2s}
+input:focus{outline:none;border-color:var(--gold);box-shadow:0 0 0 4px rgba(247,198,74,.18)}
+input::placeholder{color:var(--mute)}
+.seg{gap:4px;padding:4px;border-radius:999px;background:rgba(0,0,0,.3);border:1px solid var(--line)}
+.seg button{min-height:42px;border-radius:999px;border:0;background:none;color:var(--dim);font-weight:700;transition:background .2s,color .2s,box-shadow .2s}
+.seg button[aria-pressed=true]{background:linear-gradient(135deg,#ffd768,#f0a91e);color:#241600;box-shadow:0 4px 14px rgba(240,169,30,.3)}
+.seg.lv4{grid-template-columns:repeat(4,minmax(0,1fr))}
+.note{color:var(--dim)}
+.or{color:var(--mute)}
+
+/* ---------- cards ---------- */
+.cd{border-radius:calc(var(--w)*.13);border:0;padding:calc(var(--w)*.07) calc(var(--w)*.09);
+  background:linear-gradient(160deg,#ffffff 0%,#f7f7f9 60%,#eceef2 100%);color:var(--cink);
+  box-shadow:0 0 0 1px rgba(0,0,0,.08),0 2px 3px rgba(0,0,0,.18),0 8px 18px rgba(0,0,0,.28)}
+.cd b{font:800 calc(var(--w)*.36)/1 var(--num);letter-spacing:-.04em}
+.cd i{font-size:calc(var(--w)*.3);line-height:1.05;margin-top:1px}
+.cd .big{bottom:9%;inset-inline:auto;right:8%;font-size:calc(var(--w)*.58);opacity:1;line-height:1}
+.cd.rd{color:var(--red)}
+.cd b.t{letter-spacing:-.1em;transform:scaleX(.86)}
+.cd.back{background:
+    radial-gradient(circle at 50% 50%,rgba(247,198,74,.9) 0 9%,transparent 10%),
+    repeating-conic-gradient(from 45deg at 50% 50%,#1f3a8a 0 25%,#16296a 0 50%) 0 0/12px 12px;
+  border:3px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.2),0 8px 18px rgba(0,0,0,.35)}
+.cd.back::after{content:"";position:absolute;inset:3px;border-radius:calc(var(--w)*.08);border:1.5px solid rgba(247,198,74,.65)}
+.cd.w{outline:2px dashed #8b5cf6;outline-offset:-4px}
+.cd.jk{background:linear-gradient(160deg,#fffdf6,#f5efe0)}
+
+/* ---------- home ---------- */
+.hero{padding-top:calc(18px + env(safe-area-inset-top))}
+.fan{height:176px}
+.fan .cd{transition:transform .5s cubic-bezier(.2,.8,.2,1);animation:fanIn .8s cubic-bezier(.2,.8,.2,1) both}
+.fan .cd:nth-child(2){animation-delay:.04s}.fan .cd:nth-child(3){animation-delay:.08s}.fan .cd:nth-child(4){animation-delay:.12s}
+.fan .cd:nth-child(5){animation-delay:.16s}.fan .cd:nth-child(6){animation-delay:.2s}.fan .cd:nth-child(7){animation-delay:.24s}
+@keyframes fanIn{from{opacity:0;translate:0 40px}}
+.hero h1{font-size:clamp(52px,14vw,72px);font-weight:900;margin-top:6px;letter-spacing:-.02em;
+  background:linear-gradient(180deg,#fff1c2,#f7c64a 55%,#d48a10);-webkit-background-clip:text;background-clip:text;color:transparent;
+  text-shadow:none;filter:drop-shadow(0 6px 18px rgba(247,198,74,.25))}
+.hero small{display:inline-block;margin-top:2px;padding:2px 10px;border-radius:999px;background:var(--panel);border:1px solid var(--line);color:var(--dim);font-size:11.5px;letter-spacing:.04em}
+.hero p{color:var(--dim);font-size:15px;max-width:30ch;margin-inline:auto}
+.start{gap:14px;margin-top:20px;padding:20px;border-radius:28px;background:linear-gradient(180deg,rgba(255,255,255,.07),rgba(255,255,255,.03));
+  border:1px solid var(--line2);box-shadow:var(--shadow),inset 0 1px 0 rgba(255,255,255,.06);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
+.start label,.player-setup label,.team-setup legend{color:var(--dim);font-weight:600;font-size:13px}
+.team-setup{border-color:var(--line);border-radius:var(--r-md)}
+
+/* ---------- top bars and sheets ---------- */
+.top{background:rgba(3,11,9,.7);border-bottom:1px solid var(--line);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
+.x{border-radius:999px;border-color:var(--line2)}
+.ov{background:rgba(2,8,6,.66);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);animation:fade .2s ease-out}
+.sheet{border-radius:28px;border:1px solid var(--line2);background:linear-gradient(180deg,rgba(22,52,43,.96),rgba(8,24,19,.97));
+  box-shadow:0 30px 80px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,255,255,.08);animation:pop .28s cubic-bezier(.2,.9,.3,1.2)}
+.sheet h2{font-size:26px;color:var(--ink)}
+@keyframes fade{from{opacity:0}}
+@keyframes pop{from{opacity:0;transform:translateY(16px) scale(.96)}}
+.res .tm{border-radius:var(--r-md);background:rgba(255,255,255,.04);border:1px solid var(--line)}
+.res .t0{box-shadow:inset 0 3px 0 var(--gold)}.res .t1{box-shadow:inset 0 3px 0 var(--sky)}
+.res .t0 h3{color:var(--gold)}.res .t1 h3{color:var(--sky)}
+.res li{border-color:var(--line)}
+.res .tot{font-family:var(--font)}
+.num{font-family:var(--num);font-feature-settings:"tnum"}
+.toast{border-radius:999px;background:rgba(60,14,10,.92);border:1px solid rgba(255,107,94,.6);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);
+  box-shadow:0 12px 30px rgba(0,0,0,.5);animation:pop .25s ease-out;font-size:14px}
+.toast.ok{background:rgba(14,48,36,.92);border-color:rgba(93,242,160,.55)}
+.htab td,.htab th{border-color:var(--line)}
+.htab th.t0{color:var(--gold)}.htab th.t1{color:var(--sky)}
+.menu .btn{width:100%}
+.help h3{color:var(--gold)}
+
+/* ---------- lobby ---------- */
+.code{font-family:var(--num);font-weight:900;color:var(--gold);text-shadow:0 0 30px rgba(247,198,74,.35)}
+.tbl .oval{background:radial-gradient(circle at 50% 40%,#1a7a5f,#0a3328);border:5px solid rgba(247,198,74,.7);font-family:var(--font);font-weight:800}
+.seat{border-radius:var(--r-md);background:rgba(6,26,20,.9);border:1.5px solid var(--line2);box-shadow:var(--shadow)}
+.seat.t0{border-color:var(--gold)}.seat.t1{border-color:var(--sky)}
+.seat.me{background:rgba(247,198,74,.14)}
+.hostbots{border-radius:var(--r-lg);background:var(--panel)}
+
+/* ---------- game table ---------- */
+.g{gap:7px}
+.gbar{gap:6px;padding-top:8px}
+.ib{min-width:42px;min-height:42px;border-radius:14px;border:1px solid var(--line2);background:var(--glass);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);font-size:17px;transition:transform .12s}
+.ib.gold{background:linear-gradient(135deg,#ffd768,#f0a91e);color:#241600}
+.sp{min-height:42px;align-items:center;gap:7px;padding:4px 12px 4px 6px;border-radius:14px;background:var(--glass);border:1px solid var(--line2);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);font-size:12px;color:var(--dim)!important}
+.sp::before{content:"";flex:none;width:8px;height:24px;border-radius:4px;background:var(--gold)}
+.sp.t1::before{background:var(--sky)}
+.sp b{font:800 17px/1 var(--num);color:var(--ink);font-feature-settings:"tnum"}
+.sp.t0 b{color:var(--gold)}.sp.t1 b{color:var(--sky)}
+.trc{width:42px;height:42px;border-radius:14px;font-size:22px;box-shadow:0 0 0 2px rgba(247,198,74,.85),0 6px 16px rgba(0,0,0,.35);background:linear-gradient(160deg,#fff,#eef0f3)}
+.players{gap:6px}
+.pc{min-height:46px;border-radius:16px;background:var(--glass);border:1px solid var(--line);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);transition:box-shadow .3s,border-color .3s}
+.pc .av{width:36px;height:36px;border-radius:12px;border:0;font-weight:800;color:#241600;background:linear-gradient(135deg,#ffd768,#e7a21f);box-shadow:inset 0 1px 0 rgba(255,255,255,.5)}
+.pc.t1 .av{color:#04223a;background:linear-gradient(135deg,#9adcff,#3a9be6)}
+.pc.t0,.pc.t1{border-color:var(--line)}
+.pc.turn{border-color:transparent;box-shadow:0 0 0 2px var(--gold),0 0 24px rgba(247,198,74,.45);animation:turn2 1.6s ease-in-out infinite}
+.pc.t1.turn{box-shadow:0 0 0 2px var(--sky),0 0 24px rgba(108,201,255,.45);animation-name:turn3}
+@keyframes turn2{50%{box-shadow:0 0 0 2px var(--gold),0 0 8px rgba(247,198,74,.2)}}
+@keyframes turn3{50%{box-shadow:0 0 0 2px var(--sky),0 0 8px rgba(108,201,255,.2)}}
+.pc.pk .av{box-shadow:0 0 0 2px #0b1f19,0 0 0 4px var(--pk),0 0 16px rgba(184,146,255,.6)}
+.pc b{font-size:13px;font-weight:700}
+.pc .pn span{color:var(--mute);font-size:11px}
+.pc .n{font:800 12px/22px var(--num);min-width:24px;border-radius:8px;background:rgba(255,255,255,.92)}
+.pc .tmr.cl{font-family:var(--num);border-radius:8px}
+.think{color:var(--gold)!important}
+
+.zone{border-radius:var(--r-lg);background:linear-gradient(180deg,rgba(255,255,255,.045),rgba(255,255,255,.015));border:1px solid var(--line);
+  box-shadow:inset 0 1px 0 rgba(255,255,255,.04);padding:6px 8px}
+.zone.t0{box-shadow:inset 0 2px 0 rgba(247,198,74,.55)}
+.zone.t1{box-shadow:inset 0 2px 0 rgba(108,201,255,.55)}
+.zone.t0,.zone.t1{border-color:var(--line)}
+.zl{top:-11px;inset-inline-start:14px;line-height:20px;padding:0 10px;border-radius:999px;background:#0a211a;border:1px solid var(--line2);box-shadow:0 4px 10px rgba(0,0,0,.35)}
+.zl b{font:700 12px var(--font)}
+.zone.t1 .zl b{color:var(--sky)}
+.zl .pts{font-family:var(--num);font-size:12.5px}
+.bg{border-radius:6px;background:rgba(255,255,255,.1);font-family:var(--font)}
+.bg.warn{background:rgba(255,107,94,.18);color:#ffb3ab}
+.melds .empty{color:var(--mute)}
+.ml{border-radius:12px;transition:background .2s,border-color .2s;animation:meldIn .35s cubic-bezier(.2,.9,.3,1.2) both}
+@keyframes meldIn{from{opacity:0;transform:translateY(10px) scale(.92)}}
+.ml.bir{border-color:rgba(247,198,74,.65);background:linear-gradient(180deg,rgba(247,198,74,.18),rgba(247,198,74,.05));box-shadow:0 0 18px rgba(247,198,74,.18)}
+.ml.tgt{border:2px dashed var(--gold);background:rgba(247,198,74,.1)}
+.ml .bd{font-family:var(--font);border-radius:6px;background:#0a211a;border-color:var(--line2)}
+.ml .bd.gold{background:linear-gradient(135deg,#ffd768,#f0a91e)}
+.ml .fl{border-radius:10px;background:#0a211a}
+.cd.m{border-radius:calc(var(--w)*.12);box-shadow:0 0 0 1px rgba(0,0,0,.1),0 -2px 5px rgba(0,0,0,.18)}
+.cd.m b{font-family:var(--num)}
+
+.stk2{color:var(--dim);font-family:var(--num);font-weight:700}
+.stk2.can .cd{box-shadow:0 0 0 3px var(--gold),0 0 22px rgba(247,198,74,.55)}
+.stk2.can .cd{animation:breathe 1.8s ease-in-out infinite}
+@keyframes breathe{50%{transform:translateY(-3px)}}
+.pile2{border-radius:var(--r-lg);border:1.5px dashed rgba(255,255,255,.14);background:rgba(0,0,0,.18);min-height:70px;transition:border-color .2s,box-shadow .2s,background .2s}
+.pile2.can{border:1.5px solid var(--gold);box-shadow:0 0 0 4px rgba(247,198,74,.12),0 0 24px rgba(247,198,74,.25)}
+.pile2.tgt{border:2px dashed var(--gold);background:rgba(247,198,74,.1)}
+.pile2 .empty{color:var(--mute)}
+.phint,.zhint{font-family:var(--font);background:linear-gradient(135deg,#ffd768,#f0a91e);box-shadow:0 4px 12px rgba(0,0,0,.35)}
+.cd.p:last-child{animation:drop .35s cubic-bezier(.2,.9,.3,1.25)}
+@keyframes drop{from{transform:translateY(-26px) rotate(-8deg) scale(1.15);opacity:0}}
+.yt{border-radius:999px;font-family:var(--font);font-size:12.5px;padding:4px 12px;background:linear-gradient(135deg,#ffd768,#f0a91e);box-shadow:0 4px 14px rgba(240,169,30,.35)}
+.yt b{font-family:var(--num)}
+.pill{min-height:42px;border-radius:999px;border:1px solid var(--line2);background:var(--glass);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);font-family:var(--font)}
+.pill.pri{background:linear-gradient(135deg,#ffd768,#f0a91e);box-shadow:0 6px 18px rgba(240,169,30,.4);animation:breathe 1.8s ease-in-out infinite}
+
+.handbar{background:linear-gradient(180deg,transparent,rgba(0,0,0,.35))}
+.handbar.mine{background:linear-gradient(180deg,rgba(247,198,74,.0),rgba(247,198,74,.10) 30%,rgba(0,0,0,.35))}
+.handbar.mine::before{content:"";position:absolute;top:0;left:12%;right:12%;height:2px;border-radius:2px;background:linear-gradient(90deg,transparent,var(--gold),transparent);opacity:.8}
+.handbar.pk{box-shadow:none}
+.handbar.pk::after{content:"";position:absolute;top:0;left:30%;right:30%;height:2px;background:linear-gradient(90deg,transparent,var(--pk),transparent)}
+.cd.h{transition:transform .18s cubic-bezier(.2,.9,.3,1.3),box-shadow .18s;box-shadow:-4px 0 10px rgba(0,0,0,.35),0 0 0 1px rgba(0,0,0,.08)}
+.cd.h.sel{transform:translateY(-16px);box-shadow:0 0 0 3px var(--gold),0 10px 22px rgba(0,0,0,.45),0 0 22px rgba(247,198,74,.35)}
+.cd.h.new{box-shadow:0 0 0 3px var(--fresh),0 0 18px rgba(93,242,160,.5);animation:dealIn .45s cubic-bezier(.2,.9,.3,1.2) both}
+@keyframes dealIn{from{transform:translateY(-40px) scale(.85);opacity:0}}
+.cd.h.sel.new{box-shadow:0 0 0 3px var(--gold),0 0 18px rgba(93,242,160,.5)}
+.drag-ghost{filter:drop-shadow(0 14px 24px rgba(0,0,0,.55))}
+/* only the top card of the pile and the last card of each hand row show the big suit */
+.cd.p:last-child .big{display:block;font-size:calc(var(--w)*.5)}
+.cd.h .big{display:none}.cd.h:last-child .big{display:block}
+.pc{gap:5px;padding:4px;padding-inline-end:6px}
+.pc .av{width:30px;height:30px;border-radius:10px;font-size:14px}
+.pc .pn{flex:1}
+.pc b{font-size:12px}
+.pc .n{min-width:22px;padding:0 5px}
+@media (orientation:landscape){.sp{max-width:none;padding-inline-end:12px}.sp .team-caption{display:none}}
+
+/* v10 look over the app shell (top bar, tab dock, flow screens, packets) */
+.app-shell{background:transparent}
+.shell-top{background:rgba(3,11,9,.72);border-bottom:1px solid var(--line);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
+.shell-brand{color:var(--gold);font-weight:800}
+.shell-dock{background:rgba(3,11,9,.78);border-top:1px solid var(--line);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px)}
+.dock-key{border-radius:14px;color:var(--mute);transition:color .2s,background .2s}
+.dock-key[aria-current=page]{color:var(--gold);background:rgba(247,198,74,.1);border-color:rgba(247,198,74,.3)}
+.dock-key svg,.shell-user .nav-icon,.cos-avatar{border-radius:12px;border-color:var(--line2);color:var(--ink);background:rgba(255,255,255,.07);box-shadow:none}
+.dock-key[aria-current=page] svg{color:#241600;border-color:transparent;background:linear-gradient(135deg,#ffd768,#f0a91e);box-shadow:0 4px 14px rgba(240,169,30,.35)}
+.home-rules>.nav-back,.cos-page>.nav-back{background:rgba(3,11,9,.8);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}
+.flow-head{background:none!important}
+.shell-page[data-screen=settings] .shell-panel{background:rgba(14,36,29,.96);border-color:var(--line2);border-radius:24px}
+.room-danger{border-color:rgba(255,107,94,.6)!important;color:#ffd9d4!important;background:rgba(255,107,94,.16)!important}
+/* the score pills share the bar with avatar and chat: the colour stripe names the team, the number stays readable */
+.gbar .sp .team-caption{display:none}
+.gbar .sp{padding-inline-end:12px}
+/* packets look like the new card back */
+.packet-back,.g .mid2 .packet-back{border:2px solid #fff;border-radius:6px;color:var(--gold);box-shadow:0 0 0 1px rgba(0,0,0,.2),0 4px 10px rgba(0,0,0,.35);
+  background:repeating-conic-gradient(from 45deg at 50% 50%,#1f3a8a 0 25%,#16296a 0 50%) 0 0/10px 10px}
+.g .mid2 .packet-slot{background:rgba(255,255,255,.04);border:1px solid var(--line);border-radius:10px}
+.packet-slot:not([disabled]){border-color:var(--gold);background:rgba(247,198,74,.12);box-shadow:0 0 16px rgba(247,198,74,.4)}
+.bot-note{color:var(--gold)}
+/* bought tables tint the spotlight (they set --felt/--felt2); the default back matches the new look */
+body{background:
+    radial-gradient(120% 60% at 50% 38%,color-mix(in srgb,var(--felt) 75%,transparent),transparent 64%),
+    radial-gradient(90% 50% at 50% 100%,rgba(247,198,74,.06),transparent 70%),
+    linear-gradient(180deg,color-mix(in srgb,var(--felt2) 70%,#000),#030b09) fixed}
+.cos-preview[data-back="back-default"] .cd.back{background:
+    radial-gradient(circle at 50% 50%,rgba(247,198,74,.9) 0 9%,transparent 10%),
+    repeating-conic-gradient(from 45deg at 50% 50%,#1f3a8a 0 25%,#16296a 0 50%) 0 0/12px 12px;border-color:#fff}
+.cos-preview{background:radial-gradient(circle at 50% 30%,var(--felt),var(--felt2));border-radius:20px}
+</style>
 <div id="toast" class="toast" role="status" aria-live="polite" hidden></div>
 
 <script>
@@ -552,7 +784,7 @@
     G.dealer = (G.dealer + 1) % 4; G.rn++;
     G.r = {
       n: G.rn, trump: isJ(up) ? -1 : suit(up), stock: deck, pile: [up], hands, packets,
-      pk: [false, false], pkHolder: [-1, -1], pkPlayed: [false, false], packetChoice: null,
+      seen: [[], [], [], []], pk: [false, false], pkHolder: [-1, -1], pkPlayed: [false, false], packetChoice: null,
       melds: [[], []], mid: 1, turn: (G.dealer + 1) % 4, phase: 'draw', tn: 1,
       need: G.extra ? [90, 90] : G.scores.map(needFor), startMelds: 0, last: false, undo: null, log: [], res: null,
     };
@@ -689,7 +921,7 @@
       if (G.status !== 'lobby') no('اللعب بدأ خلاص');
       const i = a.seat != null ? a.seat : G.seats.findIndex(x => !x);
       if (i < 0 || i > 3 || G.seats[i]) no('مفيش مكان فاضي');
-      const lv = ['easy', 'medium', 'hard'].includes(a.level) ? a.level : 'medium';
+      const lv = ['easy', 'medium', 'hard', 'pro'].includes(a.level) ? a.level : 'medium';
       G.seats[i] = { id: 'bot' + i, name: 'كمبيوتر ' + '١٢٣٤'[i], bot: lv };
     },
     kick(G, seat, a) {
@@ -718,7 +950,9 @@
       if (a.src === 'pile') {
         if (r.last && !canGoOut(r, team(seat))) no('الكومة خلصت — اقفل الجولة');
         if (!r.pile.length) no('الأرض فاضية');
-        const n = r.pile.length; h.push(...r.pile); r.pile = [];
+        const n = r.pile.length; h.push(...r.pile);
+        // everyone saw these cards go into this hand: public knowledge until they are played
+        r.seen = r.seen || [[], [], [], []]; r.seen[seat].push(...r.pile); r.pile = [];
         log(G, seat, `خد الأرض (${n})`);
       } else {
         if (r.last) no('الكومة خلصت — خد الأرض أو اقفل الجولة');
@@ -727,7 +961,7 @@
       }
       markPlayed(r, seat);
       r.phase = 'play'; r.startMelds = r.melds[team(seat)].length;
-      r.undo = JSON.stringify({ hands: r.hands, packets: r.packets, pk: r.pk, pkHolder: r.pkHolder, pkPlayed: r.pkPlayed, melds: r.melds, mid: r.mid, log: r.log });
+      r.undo = JSON.stringify({ seen: r.seen || null, hands: r.hands, packets: r.packets, pk: r.pk, pkHolder: r.pkHolder, pkPlayed: r.pkPlayed, melds: r.melds, mid: r.mid, log: r.log });
     },
     meld(G, seat, a) {
       needTurn(G, seat, 'play');
@@ -756,6 +990,7 @@
         log(G, seat, 'نزّل فتحة');
       }
       r.hands[seat] = removeAll(r.hands[seat], cards);
+      if (r.seen) r.seen[seat] = removeAll(r.seen[seat], cards);
       afterEmpty(G, seat);
     },
     flip(G, seat, a) {
@@ -777,6 +1012,7 @@
       checkNeed(G, seat);
       markPlayed(r, seat);
       r.hands[seat] = removeAll(r.hands[seat], [a.card]);
+      if (r.seen) r.seen[seat] = removeAll(r.seen[seat], [a.card]);
       r.pile.push(a.card);
       log(G, seat, 'رمى ' + label(a.card));
       if (!r.hands[seat].length) {
@@ -789,7 +1025,8 @@
     undo(G, seat) {
       needTurn(G, seat, 'play');
       if (!G.r.undo) no('مفيش حاجة ترجع');
-      Object.assign(G.r, JSON.parse(G.r.undo));
+      const u = JSON.parse(G.r.undo); if (u.seen == null) delete u.seen;
+      Object.assign(G.r, u);
     },
     choosePacket(G, seat, a) {
       needTurn(G, seat, 'packet');
@@ -858,6 +1095,7 @@
   const okWild = (c, su, ctx) => ctx.trump == null || ctx.trump < 0 || su !== ctx.trump || ctx.forced || (!B.isJ(c) && B.suit(c) === su);
   function forcedWild(G, t, P, needNow, wantOut) {
     const r = G.r, hand = r.hands[G.r.turn];
+    if (P && P.forceW) return true; // hard/pro: a wild in hand is worth more on the table
     return !!needNow || r.stock.length <= 4 || (!r.melds[t].some(B.isBiriba) && r.stock.length <= 12) || (wantOut && hand.length <= 3);
   }
   const setsOK = (r, t, seat) => r.pk[t] && (r.pkPlayed[t] || r.pkHolder[t] === seat);
@@ -869,7 +1107,14 @@
     // hard: also keeps jokers for clean/late biribas and avoids discarding next to what is on the pile
     hard: { pile: 'eval', pileBar: 0, pileCost: 0.05, hard: true, wildBir: 'always', wildPairs: 'bigHand', wildAddAny: false, guard: true, near: 60, ptsW: 0.6, noise: 0, addSkip: 0, smartOut: true, serW: 32 },
   };
-  const NAMES = { easy: 'سهل', medium: 'متوسط', hard: 'صعب' };
+  /* Levels tuned by thousands of computer-vs-computer rounds:
+     hard: takes the pile once it has 2 cards (or 1 useful card), but late in the round leaves a pile it
+           cannot use (it would only be penalty points in hand); reads the cards the next player took from
+           the pile and does not feed them; uses its wilds instead of sitting on them.
+     pro:  all of that, plus it builds melds with a wild early and stops taking useless piles sooner. */
+  LV.hard = { ...LV.hard, pro: true, danger: 1, pileBar: -1e9, minPile: 2, late: 12, lateG: 0, forceW: 1, wp: 0 };
+  LV.pro = { ...LV.hard, late: 18, wp: 1 };
+  const NAMES = { easy: 'سهل', medium: 'متوسط', hard: 'صعب', pro: 'محترف' };
 
   function rng(seed) {
     let a = seed >>> 0;
@@ -970,7 +1215,9 @@
     const gainNow = handValue(hand.concat(pile), own, allow, 0, r.trump) - handValue(hand, own, allow, 0, r.trump);
     // future (sertina) value only counts while there is time left to use it, and never alone for a small pile
     const gain = P.serW && r.stock.length > 8 ? handValue(hand.concat(pile), own, allow, P.serW, r.trump) - handValue(hand, own, allow, P.serW, r.trump) : gainNow;
-    if (gainNow <= 0 && pile.length < 3 && !pile.some(isW)) return false;
+    if (gainNow <= 0 && pile.length < (P.minPile || 3) && !pile.some(isW)) return false;
+    // late in the round a pile we cannot use is just penalty points in hand when someone goes out
+    if (P.late && gainNow <= 0 && !pile.some(isW) && (r.stock.length <= P.late || (B.canGoOut(r, 1 - t) && [1, 3].map(d => r.hands[(seat + d) % 4].length).some(n => n <= 3)))) return false;
     const wilds = pile.filter(isW).length;
     const toBiriba = pile.some(c => !isW(c) && own.some(m => m.c.length === 6 && fits(m, c))) || pile.some(c => isW(c) && own.some(m => m.c.length === 6 && m.w < 0 && fits(m, c) && okWild(c, m.s, { trump: r.trump })));
     const score = gain + wilds * 25 + (toBiriba ? 120 : 0) - P.pileCost * B.sum(pile);
@@ -1028,6 +1275,11 @@
     const oppSets = r.pk[1 - t] && r.pkPlayed[1 - t];
     const pileNat = r.pile.filter(c => !isW(c));
     const sc = new Map();
+    // what the next opponent gains from the pile if this card goes on top (they know their own cards; we know the ones they took)
+    const o = (seat + 1) % 4, ko = (r.seen && r.seen[o]) || [], oAllow = setsOK(r, 1 - t, o);
+    const pileV = X => handValue(ko.concat(X), opp, oAllow, 0, r.trump) - handValue(ko, opp, oAllow, 0, r.trump);
+    const base = P.pro ? pileV(r.pile) : 0;
+    const danger = c => Math.max(0, pileV(r.pile.concat(c)) - base);
     for (const c of hand) {
       if (isW(c)) { sc.set(c, B.isJ(c) ? 1e6 : 5e5); continue; }
       let k = 0;
@@ -1051,6 +1303,7 @@
           || (oppSets && pileNat.some(d => B.rank(d) === B.rank(c)));
         if (near) k += P.near;
       }
+      if (P.pro) k += P.danger * danger(c);
       sc.set(c, k - B.pts(c) * P.ptsW + rnd() * P.noise);
     }
     return hand.slice().sort((a, b) => sc.get(a) - sc.get(b));
@@ -1066,8 +1319,9 @@
     return put - left > -B.sum(r.hands[seat]);
   }
 
+
   // Plays one whole turn. Returns every intermediate state (for animation); the last one is the result.
-  function turn(G0, seat, level, rnd = Math.random, onAction) {
+  function turn(G0, seat, level, rnd = Math.random, onAction, force) {
     const P = LV[level] || LV.medium, t = seat % 2;
     let G = G0;
     const steps = [];
@@ -1096,7 +1350,7 @@
           trump: r.trump, forced,
           allowSet: allow,
           wBir: P.wildBir === 'always' || r.stock.length < 30,
-          wPairs: P.pile === 'easy' || closing || urgent,
+          wPairs: P.pile === 'easy' || closing || urgent || P.wp === 1,
           preferWild: P.pile !== 'easy',
         };
         if (own.length && !needNow && rnd() >= P.addSkip) {
@@ -1134,14 +1388,15 @@
         if (live() && !tryA({ k: 'endLast' })) { tryA({ k: 'undo' }); tryA({ k: 'endLast' }); }
         return steps;
       }
-      const pile = choosePile(G, seat, P, rnd);
+      const pile = force && force.src ? force.src === 'pile' : choosePile(G, seat, P, rnd);
       if (!tryA({ k: 'draw', src: pile ? 'pile' : 'stock' })) tryA({ k: 'draw', src: pile ? 'stock' : 'pile' });
     }
     if (!live()) return steps;
     play();
     if (!live()) return steps;
     if (G.r.last) { if (!tryA({ k: 'endLast' })) { tryA({ k: 'undo' }); tryA({ k: 'endLast' }); } return steps; }
-    for (const c of discardOrder(G, seat, P, rnd)) if (tryA({ k: 'discard', card: c })) { choosePacket(); return steps; }
+    const order = discardOrder(G, seat, P, rnd);
+    for (const c of order) if (tryA({ k: 'discard', card: c })) { choosePacket(); return steps; }
     if (tryA({ k: 'undo' })) for (const c of discardOrder(G, seat, P, rnd)) if (tryA({ k: 'discard', card: c })) { choosePacket(); return steps; }
     return steps;
   }
@@ -1167,7 +1422,7 @@
 const LOCAL_SAVE = 'biriba.online-site.local.v9';
 const TAB = Math.random().toString(36).slice(2, 8);
 const SUITORD = [0, 1, 3, 2];
-const LVN = { easy: 'سهل', medium: 'متوسط', hard: 'صعب' };
+const LVN = { easy: 'سهل', medium: 'متوسط', hard: 'صعب', pro: 'محترف' };
 
 const S = {
   mode: 'home', ready: false, db: null, user: null, room: null, nroom: null, ref: null, unsub: null,
@@ -1218,7 +1473,7 @@
   const red = c % 2 === 1;
   return `<div class="cd jk ${red ? 'jr' : ''} ${cls}" data-c="${c}"><b class="jw">J<br>O<br>K<br>E<br>R</b>${capIcon(red)}${jester(red)}</div>`;
 }
-const levelPicker = () => `<div class="seg" role="group" aria-label="درجة الصعوبة">${['easy', 'medium', 'hard'].map(l => `<button data-act="lvl" data-l="${l}" aria-pressed="${S.level === l}">${LVN[l]}</button>`).join('')}</div>`;
+const levelPicker = () => `<div class="seg lv4" role="group" aria-label="درجة الصعوبة">${['easy', 'medium', 'hard', 'pro'].map(l => `<button data-act="lvl" data-l="${l}" aria-pressed="${S.level === l}">${LVN[l]}</button>`).join('')}</div>`;
 const timerPicker = (cur, act = 'tmr') => `<div class="seg" role="group" aria-label="وقت كل دور">${[30, 60, 90].map(n => `<button data-act="${act}" data-n="${n}" aria-pressed="${cur === n}">${AR(n)} ثانية</button>`).join('')}</div>`;
 // the seat whose moves this phone makes right now
 const actSeat = () => (S.mode === 'local' ? (S.ai ? 0 : (S.G && S.G.r ? S.G.r.turn : -1)) : S.seat);
```


## ٦) نسخة الأوفلاين (`index.html`)

نفس صفحة الأونلاين بالظبط مع نفس المفاتيح اللي `frontend.py --standalone` بيغيّرها، غير إن ملف الكاش اسمه `sw.js` (الموجود في الريبو) بدل `biriba-offline-sw.js`، وبيتسجل كمان على `http:` مش `https:` بس:


```diff
--- online/index.html
+++ index.html
@@ -3,9 +3,12 @@
 <head>
 <meta charset="utf-8">
 <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
-<title>بريبا أونلاين</title>
+<title>بريبا</title>
 <script>window.addEventListener('error', function (e) { var a = document.getElementById('app'); if (a && /بتحمّل/.test(a.textContent)) { var p = document.createElement('p'); p.style.color = '#ffb3a1'; p.textContent = 'حصل خطأ: ' + (e.message || e); a.appendChild(p); } });</script>
 <meta name="theme-color" content="#030b09">
+<link rel="manifest" href="manifest.webmanifest">
+<link rel="apple-touch-icon" href="icon-180.png">
+<link rel="icon" type="image/png" sizes="192x192" href="icon-192.png">
 <meta name="apple-mobile-web-app-capable" content="yes">
 <meta name="mobile-web-app-capable" content="yes">
 <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
@@ -1417,9 +1420,9 @@
 const clone = o => JSON.parse(JSON.stringify(o));
 const sleep = ms => new Promise(r => setTimeout(r, ms));
 const ls = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
-const RELEASE = 'بريبا أونلاين · تجريبية';
-const ROOM_API = true;
-const LOCAL_SAVE = 'biriba.online-site.local.v9';
+const RELEASE = 'بريبا أوفلاين';
+const ROOM_API = false;
+const LOCAL_SAVE = 'biriba.local.v9';
 const TAB = Math.random().toString(36).slice(2, 8);
 const SUITORD = [0, 1, 3, 2];
 const LVN = { easy: 'سهل', medium: 'متوسط', hard: 'صعب', pro: 'محترف' };
@@ -3296,7 +3299,7 @@
 addEventListener('resize', () => { cancelAnimationFrame(rzT); rzT = requestAnimationFrame(() => { if (document.querySelector('.g')) render(); }); });
 render();
 (async () => {
-  if (!ROOM_API) { S.ready=true; render(); return; }
+  if (!ROOM_API) { if(/^https?:/.test(location.protocol) && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(()=>{}); S.ready=true; render(); return; }
   const cu = window.claude && window.claude.use;
   if (!cu) {
     if (window.FB_CONFIG) {
```


## ٧) السيرفر: كمبيوتر الأونلاين بقى «محترف»

قبل كده الكمبيوتر في الأونلاين كان مكتوب عليه «محترف» بس بيلعب `'hard'`.
دلوقتي بيلعب `'pro'`. ولو فيه ترابيزة قديمة مفتوحة وقت التحديث وفيها كمبيوتر `'hard'`، السطر التالت بيخليها تكمّل عادي.


```diff
--- server.mjs
+++ server.mjs
@@ -73,7 +73,7 @@
   if(!moves.length){
     moves=[];
     const plan=playDraft(g,seat,g.opening?.actions||[]).sim || g;
-    AI.turn(plan,seat,'hard',secureRnd,a=>moves.push(a));
+    AI.turn(plan,seat,'pro',secureRnd,a=>moves.push(a));
     if(!moves.length)timerMove(plan,a=>moves.push(a));
   }
   if(!moves.length)return null;
@@ -104,7 +104,7 @@
     case 'start':return host?{k:'start',rnd:secureRnd}:null;
     case 'next':case 'rematch':return {k:raw.k,rnd:secureRnd};
     case 'timer':return host&&[30,60,90].includes(raw.sec)?{k:'timer',sec:raw.sec}:null;
-    case 'addBot':return host&&g.status==='lobby'?{k:'addBot',level:'hard'}:null;
+    case 'addBot':return host&&g.status==='lobby'?{k:'addBot',level:'pro'}:null;
     case 'kick':return host&&g.status==='lobby'&&Number.isInteger(raw.seat)&&raw.seat>=0&&raw.seat<4&&g.seats[raw.seat]?.bot?{k:'kick',seat:raw.seat}:null;
     case 'sit':return Number.isInteger(raw.seat)&&raw.seat>=0&&raw.seat<4?{k:'sit',seat:raw.seat,id:me.id,name:me.name}:null;
     case 'choosePacket':return [0,1].includes(raw.packet)?{k:'choosePacket',packet:raw.packet}:null;
@@ -206,7 +206,7 @@
     }
     if(v.rev!==row.rev)return stale();
     let next;
-    const botTurn=g.status==='playing'&&g.seats[g.r.turn]?.bot==='hard';
+    const botTurn=g.status==='playing'&&['hard','pro'].includes(g.seats[g.r.turn]?.bot);
     const age=g.status==='playing' ? Date.now()-(g.r.tAt||Date.now()) : -1;
     const timed=!botTurn&&g.status==='playing'&&age>=(g.timer||60)*1000;
     if(v.a?.k==='botTurn'){
```


## ٨) ملف السيرفر بيتبني إزاي (`deploy/cloudflare/worker/index.mjs`)

نفس طريقة `build.py` الأصلي بالظبط: الصفحة كلها جوه `SITE_HTML`، والـCSP بهاشات كل السكريبتات، وبعدين المحرك والـAI من الصفحة، وبعدين `economy.mjs` و`opening.mjs` و`comment-wire.mjs` و`server.mjs`.
الملفات دي اتاخدت من ملحق الـPDF؛ التصليح الوحيد فيها إن علامات التشكيل (زي الشدة) رجعت على الحرف الصح — نفس اللي كان حاصل في الـPDF (مثلاً «جربّ» ← «جرّب»). مفيش أي تغيير في المنطق غير اللي في (٧).


```python
import re,json,sys,shutil
from pathlib import Path
from hashlib import sha256
from base64 import b64encode
D=Path('/tmp/claude-0/s/232063796445/scratchpad'); src=D/'v9/biriba-online-site'
def fix(s): return re.sub(r'(.)([^ً-ْ])([ً-ْ])', lambda m: m.group(1)+m.group(3)+m.group(2) if 'ء'<=m.group(1)<='ي' else m.group(0), s)
html=(D/'out/online.html').read_text()
scripts=re.findall(r'<script>(.*?)</script>',html,re.S)
eng=next(x for x in scripts if 'const B =' in x); ai=next(x for x in scripts if 'const AI =' in x)
assert ai.count('onAction?.(a)')==1
hashes=' '.join("'sha256-"+b64encode(sha256(x.encode()).digest()).decode()+"'" for x in scripts)
csp="default-src 'none'; script-src "+hashes+"; style-src 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'self' https://chatgpt.com"
server=fix((src/'server.mjs').read_text())
# online computer players play the strongest level; rooms made before the update still have 'hard' bots
for a,b in [("AI.turn(plan,seat,'hard',","AI.turn(plan,seat,'pro',"),("{k:'addBot',level:'hard'}","{k:'addBot',level:'pro'}"),("g.seats[g.r.turn]?.bot==='hard';","['hard','pro'].includes(g.seats[g.r.turn]?.bot);")]:
    assert server.count(a)==1,a; server=server.replace(a,b)
parts=[fix((src/f).read_text()) for f in ('economy.mjs','opening.mjs','comment-wire.mjs')]
out=D/'out/worker'; out.mkdir(parents=True,exist_ok=True)
(out/'index.mjs').write_text('const SITE_HTML='+json.dumps(html,ensure_ascii=False)+';\nconst SITE_CSP='+json.dumps(csp)+';\n'+eng+'\n'+ai+'\n'+'\n'.join(parts)+'\n'+server)
print('worker', (out/'index.mjs').stat().st_size)
```


النشر: من `deploy/cloudflare` حط `database_id` بتاع قاعدة D1 الموجودة في `wrangler.jsonc`، وبعدين:

```sh
npx wrangler deploy
```


`deploy/cloudflare/worker/package.json` (جديد، عشان Node يعامل الملف كـ ES module في الاختبارات):

```json
{"type":"module"}
```


## ٩) الاختبارات

`tests/test-online.mjs` هو الاختبار الأصلي من التقرير. اتغيّر فيه:
- المسارات بقت نسبةً لمكان الملف في الريبو (السيرفر في `deploy/`، الصفحة في `online/`، المايجريشنز في `deploy/cloudflare/migrations/`).
- السطرين اللي بيستنوا كمبيوتر `'hard'` بقوا `'pro'` — لأن ده التغيير المقصود في (٧).


```diff
--- tests/test-online.mjs
+++ tests/test-online.mjs
@@ -2,9 +2,10 @@
 import { DatabaseSync } from 'node:sqlite';
 import { readFileSync } from 'node:fs';
 import vm from 'node:vm';
-import worker from './dist/server/index.js';
+import worker from '../deploy/cloudflare/worker/index.mjs';
+const here=f=>new URL(f,import.meta.url);
 const sql=new DatabaseSync(':memory:');
-for(const f of ['0000_rooms.sql','0001_room_expiry.sql','0002_match_rewards.sql','0003_purchases.sql','0004_equipped.sql','0005_quick_comments.sql','0006_daily_win_rewards.sql'])sql.exec(readFileSync('drizzle/'+f,'utf8'));
+for(const f of ['0000_rooms.sql','0001_room_expiry.sql','0002_match_rewards.sql','0003_purchases.sql','0004_equipped.sql','0005_quick_comments.sql','0006_daily_win_rewards.sql'])sql.exec(readFileSync(here('../deploy/cloudflare/migrations/'+f),'utf8'));
 const DB={prepare(q){return {bind(...p){return {first:async()=>sql.prepare(q).get(...p)??null,run:async()=>({meta:sql.prepare(q).run(...p)}),all:async()=>({results:sql.prepare(q).all(...p)})};}}},async batch(stmts){sql.exec('BEGIN');try{const out=[];for(const st of stmts)out.push(await st.run());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const token=i=>String(i).padStart(64,'0');
 async function req(path, json, key) {
@@ -48,7 +49,7 @@
 g=results.find(x=>x.status===200).data.game;
 assert.equal(g.r.hands[first].length,12);
 assert.equal(g.r.undo,'{}');
-const clientScript=[...readFileSync('browser/index.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].map(x=>x[1]).find(x=>x.includes('const B ='));
+const clientScript=[...readFileSync(here('../online/index.html'),'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].map(x=>x[1]).find(x=>x.includes('const B ='));
 const clientEngine=vm.runInNewContext(clientScript+'\nB');
 assert.deepEqual(g.r.log,[]);
 assert.equal(clientEngine.apply(g,first,{k:'discard',card:g.r.hands[first][0]}).err,undefined);
@@ -76,12 +77,12 @@
 assert.equal((await a2(guest2.token,g2.v,{k:'addBot'})).status,400);
 assert.equal((await a2(own2.token,g2.v,{k:'kick',seat:1})).status,400);
 g2=(await a2(own2.token,g2.v,{k:'addBot',level:'easy'})).data.game;
-assert.equal(g2.seats[2].bot,'hard');
+assert.equal(g2.seats[2].bot,'pro');
 assert.equal((await a2(guest2.token,g2.v,{k:'kick',seat:2})).status,400);
 g2=(await a2(own2.token,g2.v,{k:'kick',seat:2})).data.game;
 assert.equal(g2.seats[2],null);
 for(let j=0;j<2;j++)g2=(await a2(own2.token,g2.v,{k:'addBot'})).data.game;
-assert.equal(g2.seats.filter(p=>p?.bot==='hard').length,2);
+assert.equal(g2.seats.filter(p=>p?.bot==='pro').length,2);
 g2=(await a2(own2.token,g2.v,{k:'start'})).data.game;
 assert.equal(g2.status,'playing');
 assert.equal((await a2(own2.token,g2.v,{k:'addBot'})).status,400);
@@ -216,8 +217,8 @@
 assert.ok(messages.data.game.r.hands[0].every(x=>x===null));
 console.log('PASS: fixed quick comments authenticated, throttled, delivered to others, leave game revision unchanged');
 
-const rawEngine=readFileSync('browser/index.html','utf8');
-const opener=readFileSync('opening.mjs','utf8')+readFileSync('local-opening.js','utf8');
+const rawEngine=readFileSync(here('../online/index.html'),'utf8');
+const opener=readFileSync(here('opening.mjs'),'utf8')+readFileSync(here('local-opening.js'),'utf8');
 const local=vm.runInNewContext([...rawEngine.matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .map(x=>x[1]).find(x=>x.includes('const B ='))+'\n'+opener+'\n({moveLocalWithOpening,durableLocalGame})');
 const fixture=JSON.parse(JSON.stringify(seed));fixture.r.melds[0]=[];fixture.r.phase='play';fixture.r.turn=0;fixture.r.startMelds=0;
@@ -335,7 +336,7 @@
 }finally{Date.now=realDateNow;}
 console.log('PASS: loss gold, one first-win prize per Cairo day, day rollover, and no level-bonus duplication');
 
-const handSource=readFileSync('browser/index.html','utf8').match(/function splitHandRows\(hand\) \{[^}]+\}/)?.[0];
+const handSource=readFileSync(here('../online/index.html'),'utf8').match(/function splitHandRows\(hand\) \{[^}]+\}/)?.[0];
 assert.ok(handSource);
 const splitHandRows=vm.runInNewContext(handSource+'; splitHandRows');
 for(const [n,sizes] of [[0,[0]],[9,[9]],[10,[10]],[11,[6,5]],[12,[6,6]],[20,[10,10]],[21,[11,10]],[37,[19,18]]]){
```


`tests/local-opening.js` و`tests/opening.mjs`: نفس ملفات التقرير. سطر واحد في `local-opening.js` كان طالع من الـPDF متلخبط (اتجاه الكلام العربي)، فاتاخد من صفحة الموقع نفسها:


```diff
--- local-opening.js
+++ tests/local-opening.js
@@ -28,5 +28,5 @@
 function packetTray(r,mine) {
  const choices=B.availablePackets(r);
  const pick=mine&&r.phase==='packet';
- return `<div class="packet-tray" role="group" aria-label="[0,1]}$<"الباكيهين.map(i=>`<button class="packet-slot ${choices.includes(i)?'':'taken'}" data-act="choosePacket" data-packet="${i}" ${!pick||!choices.includes(i)||S.busy?'disabled':''} aria-label="${(choices.includes(i)?'باكيه ':'اتاخد باكيه ')+AR(i+1)}"><span class="packet-back" aria-hidden="true">${choices.includes(i)?'♠':'✓'}</span></button>`).join('')}</div>`;
+ return `<div class="packet-tray" role="group" aria-label="الباكيهين">${[0,1].map(i=>`<button class="packet-slot ${choices.includes(i)?'':'taken'}" data-act="choosePacket" data-packet="${i}" ${!pick||!choices.includes(i)||S.busy?'disabled':''} aria-label="${(choices.includes(i)?'باكيه ':'اتاخد باكيه ')+AR(i+1)}"><span class="packet-back" aria-hidden="true">${choices.includes(i)?'♠':'✓'}</span></button>`).join('')}</div>`;
 }
```


التشغيل والنتيجة (١١ من ١١):

```text
$ node tests/test-online.mjs
PASS: online setup, four independent seats, reconnect, hidden cards, same-revision race, expiry, full round and scoring
PASS: host-only add/remove, hard level, privacy, double-trigger CAS, mixed round
PASS: 30-point draft hidden from teammate/opponents, cancel, 90-point private draft, explicit publish and discard
PASS: match awards exactly once, levels, shop balance, ownership, concurrent spending and equipping
PASS: host-only concurrent closure, stale retry, terminal joins/reconnect, frozen bots/expiry and no rewards
PASS: fixed quick comments authenticated, throttled, delivered to others, leave game revision unchanged
PASS: local 30/90 can be cancelled immediately; all cards return without waiting for clock
PASS: nine 75-gold avatars, free default, unknown/unowned rejection, idempotent and concurrent spending
PASS: XP band boundaries and cap, earned gold, eight level-gated cosmetics and authenticated comments
PASS: loss gold, one first-win prize per Cairo day, day rollover, and no level-bonus duplication
PASS: second hand row starts at 11, balances both rows and keeps every card in order
```


## ١٠) ملفات الريبو التانية

**`sw.js`** — اسم الكاش اتغيّر عشان الموبايلات تجيب النسخة الجديدة:

```diff
-const V = 'biriba-v2';
+const V = 'biriba-v4';
```


**`manifest.webmanifest`** — لون الخلفية وشريط التطبيق:

```diff
-  "background_color": "#0a3d2f",
-  "theme_color": "#0a3d2f",
+  "background_color": "#030b09",
+  "theme_color": "#030b09",
```


**`README.txt`** — اتضاف قسم «الجديد في v10» والملفات وطريقة النشر (الباقي زي ما هو).

**`config.js` و`database.rules.json`** — متلمسوش. دول بتوع أونلاين Firebase القديم، والنسخة الجديدة مش بتستعملهم.

**مجلدات جديدة:** `online/`، `deploy/cloudflare/` (السيرفر + `wrangler.jsonc` + ٧ مايجريشنز زي ما هي في التقرير)، `tests/`، `tools/`، `docs/`.

## ١١) الأرقام: الكمبيوتر اتقاس إزاي

كل جولة بتتلعب مرتين بنفس التوزيع والفرق مبدّلة (زي البريدج الدوبليكيت)، فالحظ بيتلغي والفرق اللي يطلع هو فرق اللعب بس.

| المقارنة (٨٠٠ جولة) | الفرق في الجولة | الجولات اللي كسبها |
|---|---|---|
| «صعب» الجديد ضد «صعب» القديم | +٣٦٠ | ٧٥٪ |
| «محترف» ضد «صعب» القديم | +٣٢٨ | ٧٦٪ |
| «محترف» ضد «صعب» الجديد | +١٢٩ | ٦٤٪ |
| «متوسط» الجديد ضد «متوسط» القديم | ٠ (متطابق) | — |

الأداة اللي في الريبو (`tools/ai-sim.js`) بتقرا المحرك والـAI من `index.html` نفسه:

```js
// Computer-vs-computer rounds, to measure the levels against each other.
// usage: node tools/ai-sim.js <levelA> <levelB> [rounds]   e.g. node tools/ai-sim.js pro hard 400
// Every deal is played twice with the teams swapped, so luck of the cards cancels out.
const fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const grab = (start, end) => html.slice(html.indexOf(start), html.indexOf(end) + end.length);
const ctx = { module: undefined, console };
vm.createContext(ctx);
vm.runInContext(grab('/* Biriba rules engine', "module.exports = B;").replace('const B =', 'var B ='), ctx);
vm.runInContext(grab('/* Computer players for Biriba.', "module.exports = AI;").replace('const AI =', 'var AI ='), ctx);
const { B, AI } = ctx;
const [a = 'pro', b = 'hard', N = '400'] = process.argv.slice(2);
let diff = 0, wins = [0, 0], n = +N;
for (let i = 0; i < n; i++) {
  const swap = i % 2, rnd = AI.rng(1000 + (i >> 1)), lv = s => ((s % 2) ^ swap ? b : a);
  let G = B.newGame('SIM', 'x'); G.packetChoiceEnabled = true; G.dealer = (i >> 1) % 4;
  for (let s = 0; s < 4; s++) G.seats[s] = { id: 'b' + s, name: 'b' + s, bot: lv(s) };
  G = B.apply(G, 0, { k: 'start', rnd }).G;
  for (let k = 0; k < 2000 && G.status === 'playing'; k++) {
    const st = AI.turn(G, G.r.turn, lv(G.r.turn), rnd);
    if (!st.length) break;
    G = st[st.length - 1];
  }
  if (!G.r.res) continue;
  const A = G.r.res.teams[swap].total, Bt = G.r.res.teams[1 - swap].total;
  diff += A - Bt; if (A > Bt) wins[0]++; else if (Bt > A) wins[1]++;
}
console.log(`${a} vs ${b}: ${n} rounds, ${a} averages ${(diff / n).toFixed(0)} points more per round, round wins ${wins[0]}-${wins[1]}`);
```


### التجارب اللي اتعملت قبل ما نوصل للقيم دي

كل سطر ٦٠٠–٨٠٠ جولة. القيمة اللي اتاخدت مكتوبة بالخط العريض.

| التجربة | النتيجة | القرار |
|---|---|---|
| يرمي على حسب الكروت اللي اللاعب اللي بعده خدها (danger) ضد «صعب» القديم | +٥ إلى +١٤ | اتاخد (وزن **١**) |
| ياخد الأرض أكتر (pileBar −٢٠) | **+٢٨٣** | اتاخد |
| ياخد الأرض أقل (pileBar +٢٠) | −٤٠١ | — |
| ياخد الأرض دايماً حتى كارت واحد | الجولة مبتخلصش لو الاتنين عملوا كده | **لا** — الحد الأدنى كارتين أو كارت مفيد |
| حد الأرض كارتين ضد ٣ | **+٢٥٩** | اتاخد |
| ميخدش أرض مش مفيدة لما الكومة ≤ ٨ / ١٢ / ١٦ / ٢٤ / ٣٠ | +١٠٤ / +١٢٣ / … | **١٢** لـ«صعب»، **١٨** لـ«محترف» (أحسن توازن ضد كل الخصوم) |
| يستعمل الجوكر على طول (forceW) | +٢٠ | **اتاخد** |
| فتحات كارتين + جوكر من الأول (wp) | +١٢٥ (فوق النسخة اللي فاتت) | **لـ«محترف»** |
| يقفل أسرع لما يكون معاه بيريبا (3 طرق) | −٦ إلى +١٤ | اتساب (مش فارق) |
| يحتفظ بكروت أكتر/أقل في إيده | ٠ | اتساب |
| وزن السيرتينا ١٠ / ٦٠ | ±١٥ | اتساب |
| «يفكّر قدّام» بلعب الجولة في دماغه (Monte Carlo) | ٦–٩ محاولات بس في ٦٠٠ مللي ثانية — تقيل على الموبايل | **اتشال** |

---

## ملحق: الأدوات اللي اتعملت بيها النسخة

مش جزء من اللعبة؛ متسجلة هنا عشان أي حد يقدر يعيد نفس الخطوات.

### أ) استخراج الكود من ملحق الـPDF
بيقرا كل حرف بمكانه، يرتّب السطور، يرجّع الكلام العربي لاتجاهه الصحيح، ويلزّق السطور المكسورة.

```python
import pymupdf as fitz, sys, re, os, unicodedata
pdf, out = sys.argv[1], sys.argv[2]
d = fitz.open(pdf)
def isR(c):
    c=c[:1]
    return unicodedata.bidirectional(c) in ('R','AL','NSM') if c else False
def isN(c):
    c=c[:1]
    return unicodedata.bidirectional(c) in ('WS','ON','CS','ES','ET','BN','NSM') 
def v2l(chars):
    s=chars; n=len(s)
    # resolve: EN after AL/R (W2) counts as RTL-ish (AN). Need logical order but visual given: approximate by scanning
    # both neighbours: EN is RTL-ish if nearest strong char on either side within a run is R.
    def cls(c): return unicodedata.bidirectional(c[:1])
    strong=[None]*n
    for i,c in enumerate(s):
        b=cls(c)
        strong[i]='R' if b in('R','AL') else 'L' if b=='L' else ('N' if b not in('EN','AN') else 'D')
    # digits: RTL if nearest strong on left OR right (visual) is R and the other side isn't L-adjacent within neutrals... use: both sides R, or one side R and other side end/neutral-only
    def near(i,step):
        j=i+step
        while 0<=j<n:
            if strong[j] in('R','L'): return strong[j]
            j+=step
        return None
    rt=[False]*n
    for i in range(n):
        if strong[i]=='R': rt[i]=True
        elif strong[i]=='D':
            l,r=near(i,-1),near(i,1)
            if l=='R' or r=='R':
                # AN class digits always RTL-ish; EN only when an adjacent strong is R
                rt[i]= (l=='R' and r=='R') or cls(s[i])=='AN'
    res=[]; i=0
    while i<n:
        if rt[i]:
            j=i; last=i
            while j<n and (rt[j] or strong[j]=='N' or (strong[j]=='D')):
                if rt[j]: last=j
                j+=1
            run=list(reversed(s[i:last+1]))
            k=0
            while k<len(run):
                if cls(run[k]) in ('EN','AN'):
                    m=k
                    while m<len(run) and (cls(run[m]) in ('EN','AN') or (cls(run[m]) in('CS','ES') and m+1<len(run) and cls(run[m+1]) in('EN','AN'))): m+=1
                    run[k:m]=reversed(run[k:m]); k=m
                else: k+=1
            M={'(':')',')':'(','[':']',']':'[','{':'}','}':'{','<':'>','>':'<','«':'»','»':'«'}
            res.extend(M.get(c,c) for c in run); i=last+1
        else:
            res.append(s[i]); i+=1
    return ''.join(res)
files=[]; cur=None
for pno in range(14, len(d)):
    page=d[pno]; rows={}; pend={}
    for b in page.get_text("rawdict")["blocks"]:
        for l in b.get("lines",[]):
            for sp in l["spans"]:
                for ch in sp["chars"]:
                    x0,y0,x1,y1=ch["bbox"]; y=round(ch["origin"][1],0)
                    key=None
                    for k in rows:
                        if abs(k-y)<2: key=k;break
                    if key is None: key=y; rows[key]=[]
                    if x1-x0<0.05 and isR(ch["c"]):
                        pend.setdefault(key,'');pend[key]+=ch["c"]
                    else:
                        rows[key].append((x0,ch["c"]+pend.pop(key,'')))
    for y in sorted(rows):
        cs=sorted(rows[y],key=lambda t:t[0]); num=''.join(c for x,c in cs if x<70).strip()
        code=[]; lastx=None
        for x,c in cs:
            if x<70: continue
            code.append(c)
            lastx=x
        text=v2l(code)
        full=''.join(c for x,c in cs)
        m=re.match(r'^\s*\d+ / 61 • SOURCE LISTING',full)
        if m: cur=None; files.append([None,[]]); continue
        if files and files[-1][0] is None:
            files[-1][0]=full.strip(); continue
        if re.search(r'\d+ / 133',full): continue
        if not files: continue
        lines=files[-1][1]
        if num.isdigit():
            lines.append([int(num),text])
        elif lines:
            lines[-1][1]+=text
for name,lines in files:
    name=name.replace('\n','');p=os.path.join(out,name)
    if name.endswith('/'): continue
    os.makedirs(os.path.dirname(p),exist_ok=True)
    # check numbering continuity
    bad=[i for i,(n,_) in enumerate(lines) if n!=i+1]
    with open(p,'w') as f: f.write('\n'.join(t for _,t in lines)+'\n')
    print(len(lines), 'gaps' if bad else 'ok', name)
```


### ب) تصليحات بعد الاستخراج (للمرحلة الأولى، على `game-base.html`)
التشكيل بيرجع حرف لورا، والجمل اللي فيها أرقام وأقواس بتتصلّح باليد. (في النسخة النهائية الصفحة نفسها جت من الموقع، فالتصليحات دي اتستعملت بس في ملفات السيرفر والاختبارات.)

```python
import sys
p='/tmp/claude-0/s/232063796445/scratchpad/g.html';s=open(p).read()
F=[("لازم مجموعها ${need} دلوقتي) نقطة على الأقل ${s})`","لازم مجموعها ${need} نقطة على الأقل (دلوقتي ${s})`"),
("items.push(['100- ,'ملعبش بالباكييه]);","items.push(['ملعبش بالباكييه', -100]);"),
("items.push(['100 ,'كنُكان]);","items.push(['كنُكان', 100]);"),
('aria-label="60 ,30]}$<"وقت كل دور, 90].map(','aria-label="وقت كل دور">${[30, 60, 90].map('),
("items.push(['200- ,'من غير بيريبا]);","items.push(['من غير بيريبا', -200]);"),
("/[٩-٠]/g","/[٠-٩]/g"),
]
for a,b in F:
    c=s.count(a)
    if c==0: print('MISSING',a)
    s=s.replace(a,b)
import re
s=re.sub(r'(.)([^\u064B-\u0652])([\u064B-\u0652])', lambda m: m.group(1)+m.group(3)+m.group(2) if '\u0621'<=m.group(1)<='\u064A' else m.group(0), s)
for a,b in [('>(أسامي الفريقين (اختياري<','>أسامي الفريقين (اختياري)<'),('»ادخل ترابيزة صاحبك«','«ادخل ترابيزة صاحبك»'),('<td>(دلوقتي (على الترابيزة</td>','<td>دلوقتي (على الترابيزة)</td>')]:
    if a not in s: print('MISSING',a)
    s=s.replace(a,b)
open(p,'w').write(s)
```


### ج) بناء الصفحة الجديدة من صفحة الموقع

```python
# Applies the v10 changes (smarter computer, card memory, new look) on top of the live v9 page.
import sys
D='/tmp/claude-0/s/232063796445/scratchpad/'
s=open(D+'live/live.html').read()
def rep(a,b,cnt=1):
    global s
    if s.count(a)!=cnt: sys.exit('build_live: expected %d of %r, found %d'%(cnt,a[:90],s.count(a)))
    s=s.replace(a,b)
# engine: cards each player took from the pile are public knowledge
rep("        const n = r.pile.length; h.push(...r.pile); r.pile = [];","""        const n = r.pile.length; h.push(...r.pile);
        // everyone saw these cards go into this hand: public knowledge until they are played
        r.seen = r.seen || [[], [], [], []]; r.seen[seat].push(...r.pile); r.pile = [];""")
rep("      r.undo = JSON.stringify({ hands: r.hands, packets: r.packets,","      r.undo = JSON.stringify({ seen: r.seen || null, hands: r.hands, packets: r.packets,")
rep("""      r.hands[seat] = removeAll(r.hands[seat], cards);
      afterEmpty(G, seat);""","""      r.hands[seat] = removeAll(r.hands[seat], cards);
      if (r.seen) r.seen[seat] = removeAll(r.seen[seat], cards);
      afterEmpty(G, seat);""")
rep("""      r.hands[seat] = removeAll(r.hands[seat], [a.card]);
      r.pile.push(a.card);""","""      r.hands[seat] = removeAll(r.hands[seat], [a.card]);
      if (r.seen) r.seen[seat] = removeAll(r.seen[seat], [a.card]);
      r.pile.push(a.card);""")
rep("""      if (!G.r.undo) no('مفيش حاجة ترجع');
      Object.assign(G.r, JSON.parse(G.r.undo));""","""      if (!G.r.undo) no('مفيش حاجة ترجع');
      const u = JSON.parse(G.r.undo); if (u.seen == null) delete u.seen;
      Object.assign(G.r, u);""")
rep("      pk: [false, false], pkHolder: [-1, -1],","      seen: [[], [], [], []], pk: [false, false], pkHolder: [-1, -1],")
# computer players
a=s.index('/* Computer players for Biriba.'); b=s.index("if (typeof module !== 'undefined') module.exports = AI;")
ai=open(D+'sim/ai_final.js').read()
ai=ai[ai.index('/* Computer players for Biriba.'):ai.index("if (typeof module !== 'undefined') module.exports = AI;")]
s=s[:a]+ai+s[b:]
rep("const LVN = { easy: 'سهل', medium: 'متوسط', hard: 'صعب' };","const LVN = { easy: 'سهل', medium: 'متوسط', hard: 'صعب', pro: 'محترف' };")
rep("""<div class="seg" role="group" aria-label="درجة الصعوبة">${['easy', 'medium', 'hard'].map(""","""<div class="seg lv4" role="group" aria-label="درجة الصعوبة">${['easy', 'medium', 'hard', 'pro'].map(""")
rep("const lv = ['easy', 'medium', 'hard'].includes(a.level) ? a.level : 'medium';","const lv = ['easy', 'medium', 'hard', 'pro'].includes(a.level) ? a.level : 'medium';")
# new look, loaded after every other stylesheet
rep('<div id="toast" class="toast"','<style>\n'+open(D+'theme.css').read()+'\n'+open(D+'theme-live.css').read()+'</style>\n<div id="toast" class="toast"')
rep('<meta name="theme-color" content="#0a3d2f">','<meta name="theme-color" content="#030b09">')
online=s
open(D+'out/online.html','w').write(online)
# offline build, same switches as frontend.py --standalone
def sw(x,pairs):
    for a,b in pairs:
        if x.count(a)!=1: sys.exit('standalone: %r found %d'%(a[:60],x.count(a)))
        x=x.replace(a,b)
    return x
off=sw(online,[('const ROOM_API = true;','const ROOM_API = false;'),
 ('if (!ROOM_API) { S.ready=true; render(); return; }',"if (!ROOM_API) { if(/^https?:/.test(location.protocol) && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(()=>{}); S.ready=true; render(); return; }"),
 ("const RELEASE = 'بريبا أونلاين · تجريبية';","const RELEASE = 'بريبا أوفلاين';"),
 ("const LOCAL_SAVE = 'biriba.online-site.local.v9';","const LOCAL_SAVE = 'biriba.local.v9';"),
 ('<title>بريبا أونلاين</title>','<title>بريبا</title>'),
 ('<meta name="theme-color" content="#030b09">','<meta name="theme-color" content="#030b09">\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="apple-touch-icon" href="icon-180.png">\n<link rel="icon" type="image/png" sizes="192x192" href="icon-192.png">'),
])
open(D+'out/offline.html','w').write(off)
print('ok', len(online), len(off))
```


### د) أداة القياس اللي اتعملت بيها التجارب (كمبيوتر ضد كمبيوتر)

```js
// usage: node run.js <aiA.js:level> <aiB.js:level> <rounds> [seed]
const B = require('./engine.js');
const [,, a, b, N = '200', seed0 = '1'] = process.argv;
const load = s => { const [f, lv] = s.split(':'); return { ai: require('./' + f), lv }; };
const P = [load(a), load(b)];
function rng(seed) { let x = seed >>> 0; return () => { x = (x + 0x6D2B79F5) | 0; let t = Math.imul(x ^ (x >>> 15), 1 | x); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let diff = 0, stuck = 0, wins = [0, 0], bir = [0, 0], outs = [0, 0], tot = [0, 0];
const n = +N;
for (let i = 0; i < n; i++) {
  // swap which program sits on team 0 every other round so seat order bias cancels
  const swap = i % 2, rnd = rng(+seed0 * 1000 + (i >> 1));
  const prog = s => P[(s % 2) ^ swap];
  let G = B.newGame('SIM', 'x'); G.packetChoiceEnabled = true;
  G.dealer = (i >> 1) % 4;
  for (let s = 0; s < 4; s++) G.seats[s] = { id: 'b' + s, name: 'b' + s, bot: 'hard' };
  G = B.apply(G, 0, { k: 'start', rnd }).G;
  let guard = 0;
  while (G.status === 'playing' && guard++ < 2000) {
    const s = G.r.turn, p = prog(s);
    const steps = p.ai.turn(G, s, p.lv, rnd);
    if (!steps.length || steps[steps.length - 1].r.turn === s && steps[steps.length - 1].status === 'playing' && steps[steps.length - 1].r.phase !== 'draw' && false) { stuck++; break; }
    const nG = steps[steps.length - 1];
    if (!nG || (nG.status === 'playing' && nG.r.turn === s)) { stuck++; break; }
    G = nG;
  }
  if (!G.r.res) { stuck++; continue; }
  const t0 = G.r.res.teams[swap].total, t1 = G.r.res.teams[1 - swap].total; // program A, program B
  diff += t0 - t1; tot[0] += t0; tot[1] += t1;
  if (t0 > t1) wins[0]++; else if (t1 > t0) wins[1]++;
  bir[0] += G.r.res.teams[swap].bir; bir[1] += G.r.res.teams[1 - swap].bir;
  if (G.r.res.out >= 0) outs[G.r.res.out === swap ? 0 : 1]++;
}
console.log(JSON.stringify({ A: a, B: b, rounds: n, avgDiffA: +(diff / n).toFixed(1), avgA: +(tot[0] / n).toFixed(1), avgB: +(tot[1] / n).toFixed(1), roundWins: wins, biribas: bir, wentOut: outs, stuck }));
```


### هـ) تشغيل السيرفر محلياً وتجربة ترابيزة أونلاين من المتصفح

```js
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import http from 'node:http';
import worker from './dist/server/index.js';
const sql=new DatabaseSync(':memory:');
for(const f of ['0000_rooms.sql','0001_room_expiry.sql','0002_match_rewards.sql','0003_purchases.sql','0004_equipped.sql','0005_quick_comments.sql','0006_daily_win_rewards.sql'])sql.exec(readFileSync('drizzle/'+f,'utf8'));
const src=readFileSync('test-online.mjs','utf8').split('\n')[7];
const DB=eval('('+src.slice(src.indexOf('{'),src.lastIndexOf(';'))+')');
http.createServer(async (q,s)=>{let body=[];for await(const c of q)body.push(c);
 const r=await worker.fetch(new Request('http://localhost:8790'+q.url,{method:q.method,headers:q.headers,body:['GET','HEAD'].includes(q.method)?undefined:Buffer.concat(body)}),{DB});
 s.writeHead(r.status,Object.fromEntries(r.headers));s.end(Buffer.from(await r.arrayBuffer()));}).listen(8790);
```

```js
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
  const shot = async n => { await p.waitForTimeout(900); await p.screenshot({ path: 'shots/ol-' + n + '.png' }); };
  await p.goto('http://localhost:8790/'); await p.waitForTimeout(1500);
  await p.click('[data-act=onlineSetup]'); await p.waitForTimeout(500);
  await p.fill('#nm', 'منصور'); await p.click('[data-act=create]'); await shot(1);
  for (let i = 0; i < 3; i++) { await p.click('[data-act=addBot]'); await p.waitForTimeout(700); }
  await shot(2);
  await p.click('[data-act=start]'); await shot(3);
  // play our turns: draw from the stock, then throw the first card; bots move on the server
  for (let t = 0; t < 6; t++) {
    try { await p.click('.stk2.can', { timeout: 20000 }); await p.waitForTimeout(300); await p.click('.stk2', { timeout: 2000 }).catch(() => {}); } catch (e) { errs.push('no draw ' + t); break; }
    await p.waitForTimeout(1200);
    const c = await p.$('.hand2 .cd'); if (c) { await c.click(); await p.waitForTimeout(400); await p.click('.pile2').catch(() => {}); }
    await p.waitForTimeout(800);
  }
  await shot(4);
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
```

