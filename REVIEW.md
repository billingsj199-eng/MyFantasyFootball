# Code review checklist for myfantasyfootball.co

`/code-review` reads this file. It lists what reviewers must check on every change to this repo, on top of normal bug-finding.
Report a break of any rule below as a finding, even when the code works.

## How the site ships
- GitHub Pages serves `main` of this repo at https://www.myfantasyfootball.co. Anything merged to `main` is live in about a minute.
- Firebase is Firestore + Auth only. Cloud Functions (Stripe checkout, webhook, premium redeem, `adminReport`) live outside this repo,
  in `E:\MyFantasyFootball\functions`.
- Scheduled jobs commit data to `main` all day (`data/*.js`, `p/`, `?v=` bumps). A diff that touches files it has no reason to touch
  probably picked up another job's work: flag it.
- **The repo is public.** Anything committed here is readable by anyone.

## Must-flag (these block)
1. **Secrets.** No API keys, Stripe secret or restricted keys (`sk_`, `rk_`, `whsec_`), service-account JSON, OAuth tokens, `.env` files,
   passwords or private emails in any file. Publishable keys (`pk_live_`/`pk_test_`) and the Firebase web config are fine.
2. **Money and access are Jack's call.** Flag any change to:
   - a price, plan, Stripe price/product ID, coupon or promo code;
   - what is free vs premium. Free today: Start/Sit, Jack's board top-36, devy top-12. Moving anything across that line needs Jack's
     explicit OK in the PR description.
3. **Season Pass wording.** The Season Pass is a one-time $24.99 payment that ends Jan 15 2027 11:59pm ET and never renews. Flag copy
   that calls it a subscription, says "cancel anytime" about it, or hides the end date. Monthly ($9.99) and Yearly ($69.99) DO renew,
   and the page must say so. No fake urgency, hidden terms or confirm-shaming.
4. **Checkout path.** Anything touching premium CTAs, the plan page (signed in and signed out), sign-in-to-buy, the checkout call,
   success/cancel returns (`?premium_cancel=1`) or premium activation: check that a signed-out visitor can still reach checkout, that
   cancel lands somewhere sane, and that premium users still unlock. Say what you could not verify.
5. **Firestore rules** (`firestore.rules`): no rule may get looser (`allow ... if true` on user, payment or premium data, writes without
   `request.auth`, or users able to set their own premium flag). Public read is fine only for intended public collections
   (`trivia_catalog`, `shared_rankings`).
6. **Cache busting.** A changed `data/*.js`, `app.js` or stylesheet that `index.html` loads with `?v=` needs its `?v=` bumped, or users
   keep the old file (the service worker `sw.js` caches versioned URLs). Check the bump starts from the CURRENT value on `main`, not
   an old one, since bumps collide across sessions.
7. **Junk files.** No `*.bak*`, `*.backup*`, `__index_pre.html`-style scratch copies, `node_modules`, big CSVs or local scripts' output
   in the diff unless the PR says why.

## Should-flag (worth a comment)
- **GA4 events.** Funnel: `page_view -> sign_in_open -> login -> premium_cta -> premium_view -> checkout_start -> checkout_return`.
  A renamed or removed event breaks the conversion reports. Never use `source` as an event param name (GA4 treats it as the traffic
  source); use `cta`, `ctx`, `plan`.
- **Speed.** New blocking scripts in `<head>`, big synchronous data loads on first paint, or polling loops. The site is a single
  `index.html` + `app.js` with large data files: lazy-load what isn't on screen.
- **Broken player data.** Name or ID changes in `data/d.js` / lookup files that could split one player into two or drop headshots.
- **Mobile.** Fixed widths, text cut off, or tap targets under ~40 px on a phone.
- **Tests.** If `tests/smoke.spec.js` or `tests/chunks.spec.js` covers what changed, the PR should say they pass.

## Skip (don't comment)
- Generated data files (`data/*.js` rows, `p/*.html`, `og/`) changed by the scheduled pull scripts, unless a rule above is broken.
- Pure style opinions on old code the PR didn't touch.
