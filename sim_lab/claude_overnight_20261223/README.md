# Overnight sims work, December 23, 2026

Nothing outside this folder was changed.

| Folder or file | What it is |
| --- | --- |
| `2027/2027_board.csv` | Top 400 for 2027: points, floor, ceiling, odds, expected price, targets, fades, bust odds, projected volume, reasons |
| `2027/board.html` | The same board plus Weeks 16 and 17 and the test results, opens in any browser |
| `weekly/week16_projections.csv`, `week17_projections.csv` | New weekly projections: half new model, half current sim |
| `weekly/install_weekly_model.py` | Puts the new weekly model into the Sim Lab engine. Backs up first and can undo |
| `FINDINGS.md` | What was tested, what worked and what did not |
| `code/` | Everything needed to run it again |
| `_to_delete/` | My temporary copies. Safe to delete |

## Turn on the weekly model

    python weekly/install_weekly_model.py --check
    python weekly/install_weekly_model.py --install
    python weekly/install_weekly_model.py --undo

It replaces the 25% lean toward Sleeper with a 50/50 average for quarterbacks, running backs, receivers and tight ends. Kickers, defenses and later weeks stay as they are. It affects local pages and the exporter. The site changes only when you publish.

## Run it again

Needs Python 3.11 or newer with `pip install pandas numpy scikit-learn lightgbm pyarrow numba scipy`. Set `MFF_REPO` to your copy of the site repo, or edit `code/paths.py`.

    python code/run_season.py                     # about 6 minutes, plus the first download
    python code/run_season.py --adp my_adp.csv    # same, with real prices (columns name, pos, adp)
    python code/run_weekly.py 17                  # about 2 minutes, run after the season build has run once

Run the season build after Week 18, after free agency, after the draft, and weekly in August with real ADP. The scripts are set to the 2026 season and need rolling forward before Week 1 of 2027.
