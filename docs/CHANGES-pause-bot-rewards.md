# Pause, computer-match rewards, no test mode

Requested by the owner, on top of QA13 (81c4dea).

## 1. Test mode removed
The "وضع التجربة" box and its team code are gone. That removes:
- the test wallet, `betaActive`, `enterBeta`, `betaReward`, `betaView` and the five `beta*` actions
- the "close test mode before playing online" guard
- the `.beta-*` styles

The old `biriba.beta.*` keys are deleted from the phone on load.

## 2. Pause against the computer
Files: `game-base.html` (`pauseGame` / `resumeGame`).
- A ⏸ button shows in the game bar, only in a game against the computer that is still in progress.
- While paused, the computers stop, even in the middle of a turn. They plan again from the same spot on resume.
- The turn clock stands still: the paused time is added back to `r.tAt` on resume.
- Timeouts are ignored while paused.
- An overlay shows "الماتش واقف" with a "كمّل" button.
- Leaving the app or switching tabs pauses automatically.
- The game is saved when paused.

## 3. XP and gold from games against the computer
The game runs on the phone, so the server cannot see it. The server pays only through a ticket:
1. `POST /api/botStart {level}` opens a ticket when the match starts (needs internet).
2. `POST /api/botResult {match, win}` pays once, then only if:
   - the match lasted at least **3 minutes**,
   - the ticket is less than 24 hours old,
   - fewer than **10** computer matches were paid that Cairo day.

Rewards, by level:

| Level | Win XP / gold | Loss XP / gold |
|---|---|---|
| easy | 20 / 10 | 5 / 3 |
| medium | 30 / 15 | 10 / 4 |
| hard | 40 / 20 | 15 / 5 |
| pro | 50 / 25 | 20 / 6 |

Online is unchanged: win 100 / 50, loss 40 / 15, plus the first-win bonus.

Computer XP counts toward levels and level-up gold. Computer gold counts in the shop balance (`PROFILE_BALANCE_SQL`).

Limit: a player who tampers with the app can still claim a win they did not earn. The 3-minute minimum and the 10-a-day cap bound that to at most 250 gold a day.

**Deploy needs migration `drizzle/0007_bot_matches.sql` applied to the existing D1** before the new Worker goes live. It only creates a table; no data changes.

The native bridge allows the two new routes.

## Tests
- `test-online.mjs` (12 PASS) covers:
  - the new endpoints: auth, bad level, too fast, someone else's ticket, paid once, rates, daily cap, new day
  - profile totals
- All other QA13 tests pass, plus the native tests (4).
- Browser checks:
  - pause stopped the computer: 0 moves in 5 s, 3 moves after resume
  - a pro win against a local copy of the server showed "+٥٠ خبرة · +٢٥ دهب"
  - settings has no test mode

## Not merged yet
The live site has account/email login and `/api/account*` + `/api/admin`, which are not in this repository. When that source is pushed, the economy change here needs one check: `profile` is still the hash of the device profile token; an account-linked profile should be used if the accounts code changed that.
