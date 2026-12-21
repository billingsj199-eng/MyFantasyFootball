"""Keep the site's player list in step with the NFL - the roster step of
scripts/daily_betting_pull.ps1, so it runs every morning and before every sim export.

Why (2026-12-21, Jack: "on the site it says khalil herbert is retired make sure all
rosters are always correct and cycling with the nfl"): teams were synced once a day,
but only for players already in d.js. Nothing added the ones who signed or came up
since, so 63 rostered players read as "Retired" and ~180 on NFL rosters were missing.

  1. update_rosters.py            every d.js player's team from Sleeper (cut -> FA,
                                  signed -> team) + a fresh sleeper_nfl.json for the
                                  helper / Sim Lab export
  2. add_pool_players.js          every QB/RB/WR/TE on an NFL team missing from d.js,
        --all --roster            added at the bottom of the boards
  3. sync_active_team_history.py  team-by-year, past seasons included

All or nothing: when a step fails, or refuses because its safety limit tripped, every
file goes back to how it was before step 1 and this exits 1. Other edits already in
those files (the kicker sync runs just before) are kept either way.
The last line printed is the summary the caller logs.

  python scripts/sync_rosters.py
"""
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NODE = r'E:\node\node.exe' if os.path.exists(r'E:\node\node.exe') else 'node'
FILES = ['data/d.js', 'data/headshot_espn_ids.js', 'data/combine_data.js', 'data/active_team_history.js', 'index.html']
STEPS = [
    ('team sync', [sys.executable, 'scripts/update_rosters.py']),
    ('missing players', [NODE, 'scripts/add_pool_players.js', '--all', '--roster', '--bump', '--max-add', '120']),
    ('team history', [sys.executable, 'scripts/sync_active_team_history.py', '--write']),
]


def main():
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')   # Task Scheduler's stdout is cp1252
    before = {}
    for f in FILES:
        with open(os.path.join(ROOT, f), 'rb') as h:
            before[f] = h.read()
    env = dict(os.environ, PYTHONIOENCODING='utf-8')
    log = {}
    for name, cmd in STEPS:
        try:
            r = subprocess.run(cmd, cwd=ROOT, env=env, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=300)
            out, failed = (r.stdout + r.stderr).strip(), r.returncode != 0
        except (OSError, subprocess.TimeoutExpired) as e:
            out, failed = str(e), True
        print(f'--- {name}\n{out}')
        log[name] = out
        if failed:
            for f, raw in before.items():
                with open(os.path.join(ROOT, f), 'wb') as h:
                    h.write(raw)
            why = [ln.strip() for ln in out.splitlines() if re.match(r'\s*(\w*Error\b|FAILED|error:)', ln)] or out.splitlines()[-1:] or ['no output']
            print(f'FAILED at {name} (files put back): {why[-1][:300]}')
            return 1
    moves = re.findall(r'^  (.+?) \(\w+\): (.+?) -> (.+?)  \[', log['team sync'], re.M)
    added = [f'{n.strip()} {t}' for n, t in re.findall(r'^ADD (.{24})\S+\s+(\w+)', log['missing players'], re.M)]
    if not moves and not added:
        print('rosters in step with the NFL - no changes')
    else:
        print(f'{len(moves)} team changes, {len(added)} players added'
              + ''.join(f'; {n}: {a} -> {b}' for n, a, b in moves[:6]) + (f'; added {", ".join(added[:8])}' if added else ''))
    return 0


if __name__ == '__main__':
    sys.exit(main())
