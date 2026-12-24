# How the site should look and feel

For anyone, person or AI, changing what visitors see. When a choice isn't covered here, pick what gets a
fantasy player to an answer faster. The values live in `:root` in `styles/main.css`; if this page and the
live site disagree, the live site wins and this page needs fixing.

## What matters, in order

1. **The answer first.** Rankings, projections and verdicts sit at the top. Controls take as little room as
   possible above them, and extra options stay folded away.
2. **Phones count as much as desktop.** Every change is built and checked on both.
3. **Less is better.** Before adding a column, chip or banner, ask what it replaces. On phones, leave out
   the less important stats instead of squeezing them in.
4. **In season, this week leads.** Hide what is no longer useful: draft prices in season, dynasty tools in
   redraft views, empty banners.
5. **Same thing, same look.** A player, position, tier or stat looks the same on every page.

## Color

Dark is the default and light must work too, so always use the variables, never a typed-in color.

| Use | Variable |
|---|---|
| Page, panel, raised panel | `--bg`, `--surface`, `--surface2` |
| Main, secondary, faint text | `--text`, `--text2`, `--text3` (there is no `--text1`) |
| Amber: current page, links, the one main button | `--accent`, with `--accent-ink` for text on it |
| Positions: QB red, RB green, WR blue, TE purple | `--qb`, `--rb`, `--wr`, `--te` |
| Good, bad | `--green`, `--red` |

- One amber-filled button per area. Other buttons are outlined; selected tabs are a neutral raised pill.
- Stats are color coded by how good they are, using the existing scales (`posFptsColor` for points). Within
  a position use that position's scale; in Flex every position shares one scale.
- K and D/ST are neutral grey (`--text2`). In `app.js`, take position colors from `_POS_COLOR` and `_posTint()`.

## Text

- **DM Sans** for nearly everything, page titles included. **Bebas Neue** only for big display text, never
  under 12px. Numbers in tables line up (`tabular-nums`).
- Nothing under 11px (`.6875rem`).
- Full player names on desktop. Phone rankings use first initial and last name ("J. Gibbs"). Never cut a
  name off; shrink that one name instead.
- Plain words. If a short form is needed (VOR, xFP), wrap it in `<span data-gloss="what it means">`.

## Layout

- Spacing comes from `--space-1` to `--space-8` (4px steps). Corners: 6px for buttons and chips, 8-12px for
  panels. Thin `--border` lines, not heavy boxes.
- Things in a row line up: the title, controls and table share the same left and right edges.
- 600px and under is a phone. The page itself never scrolls sideways; a wide table or chip row scrolls
  inside its own box. New tap targets are about 40px tall.
- Nothing covers a name, a number or a button. Hold space for things that load late so the page doesn't jump.

## Behavior

- Show an outline while loading, never a blank page.
- Ask with the site's own pop-up (`window._mffConfirm`), not the browser's. Short notices use `toast()`.
- It is obvious whether something is saved, and a visitor's own ranks are never lost.
- Premium: show what is behind the lock and say the price plainly. No pressure tricks.

## Leave out

Gradient text, zebra stripes, a second accent color, and pictures that look AI-made. Use real team logos
and player photos.
