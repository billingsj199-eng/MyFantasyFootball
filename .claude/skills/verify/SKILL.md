---
name: verify
description: Check a change to the myfantasyfootball.co website in a real browser before calling it done, and again after it goes live. Use after any edit to index.html, app.js, styles/ or a data file the site loads, and whenever asked "does it work", "check it on mobile" or "is it live".
---

# Verify a site change

A change is done when you have seen it work, not when the code looks right. Run everything from the folder
that holds your change (normally your worktree).

## 1. Look at it

```
node .claude/skills/verify/check.cjs look rankings trade
```

Name the pages you touched; no names checks all 13 (about a minute). It opens each one signed out on desktop,
phone, phone in light mode and a small phone, and lists script errors, missing files, sideways scroll,
anything cut off at the edge, text under 11px and small tap targets. The live site is checked at the same time,
so only problems that are **new** in your copy are listed.

Then open the screenshots it names and look at them against `docs/DESIGN.md`. The script cannot see that
something is ugly, crowded, misaligned or simply the wrong number.

## 2. Use it

The script only loads pages. Do what a visitor would do with the thing you changed: click it, type in it,
go back, reload. Try the awkward cases too: an empty list, a long name, a bye week, an injured player, K and D/ST.
For a number, trace one or two players back to the data file by hand.

Start a server from this folder on a free port, not 8899, and use the built-in browser, or write a short
throwaway Playwright script outside the repo. Set `localStorage.mff_seen_intro = '1'` first or the welcome tour
blocks every click. In a normal browser also clear the service worker, or you will be testing the old files.

**Signed-in and premium views:** the script does not cover them. Say so, unless you checked them another way.
Never sign in, buy or save as a real user to test.

## 3. Run the tests

```
node .claude/skills/verify/check.cjs tests smoke layout
```

| Changed | Specs |
|---|---|
| Rankings, columns, filters | `smoke layout reorder rankings-memory` |
| Consensus or weekly order | `weekly-consensus weekly-fill-ins reorder` |
| 2027 Redraft | `redraft-2027` |
| Home | `home daily-home daily-ranks` |
| My Teams, leagues, Underdog | `myteams my-scores ud-playoffs account-loading` |
| Trade, Start/Sit, Compare | `tools` |
| NFL Playoffs | `nfl-playoffs` |
| Prospects | `prospects site-memory` |
| Games, trivia, polls | `gameroom game-extras archive blindrank sleepers custom-trivia quiz-friends community` |

Shared code (`index.html`, navigation, `styles/main.css`, anything used by several pages) needs all of them. Run
the two halves at the same time, in the background: `tests --shard=1/2` and `tests --shard=2/2` (about 6 minutes).
More than about 8 browsers at once causes false timeouts.

If `app.js` changed, also test the version visitors get, where it is cut into pieces:
`tests chunks smoke --split`. If it says acorn is missing, `tests/README.md` has the one-time install.

New behavior gets a new test. **A failure is not yours until you have checked:** run the same spec in a clean copy
of `origin/main`. If it fails there too, report it and leave it. Never loosen a test to make it pass.

## 4. Before it ships

- Every changed `.js` or `.css` file that `index.html` loads has a new `?v=`, starting from the value on
  `origin/main` now. `app.js` and `main.css` are each named twice.
- `git diff --stat origin/main` shows only your files. `REVIEW.md` has the rules that block a change.
- Going live needs the owner's OK for that change. An OK given up front ("push it if it passes") counts.

## 5. After it ships

```
node .claude/skills/verify/check.cjs live
node .claude/skills/verify/check.cjs look rankings --site https://www.myfantasyfootball.co
```

`live` waits up to 8 minutes for the new version tags to appear. It cannot tell when no `?v=` changed; then look
for the change itself. The second command lists every problem on the page, old ones included.

## Report

Say what you checked, on which screens, what you saw, and what you did not check. Show a phone and a desktop
screenshot for anything visible. If something failed, lead with that.
