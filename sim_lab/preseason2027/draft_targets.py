"""Generate an offline ADP decision aid. Only the HTML is written. No prices enter Sims."""
from pathlib import Path
import csv
import json
import math

HERE = Path(__file__).resolve().parent
OUT = HERE / "output"


def number(x):
    return None if not x else float(x)


def current(path):
    with Path(path).open(encoding='utf-8-sig', newline='') as f:
        board = sorted(csv.DictReader(f), key=lambda r: int(r["rank"]))
    if len(board) < 150 or any(int(r['rank']) != i for i, r in enumerate(board, 1)):
        raise ValueError("Incomplete Sims order")
    grid = [float(r['base_vor']) for r in board[:140]]
    if any(b > a + .001 for a, b in zip(grid, grid[1:])):
        raise ValueError("Sims ranks out of order")
    rows = []
    for r in board:
        if r['pos'] not in ('RB', 'WR'):
            continue
        rookie = bool(float(r['provisional'] or 0))
        row = dict(name=r["name"], pos=r["pos"], team=r["team"] or r["school"], rank=int(r["rank"]),
                   total=float(r["total"]), low=number(r["tot_p10"]), high=number(r["tot_p90"]),
                   vor=float(r["base_vor"]), blend=int(r["blend"]), jm=number(r["jm"] or r["prior_jm"]),
                   year=1 if rookie else number(r["nfl_year"]), rookie=rookie, pick=r["pick"],
                   deal=r["deal_label"], health=r["health_watch"], routes=number(r["routes_pg"]),
                   prior=number(r["ppg26"]), played=number(r["prior_games"]),
                   share=number(r["late_share"]), snaps=number(r["snap_delta"]),
                   risk=number(r["risk"]), upside=number(r["upside"]))
        if not math.isfinite(row["total"]) or not math.isfinite(row["vor"]):
            raise ValueError("Missing player projection")
        rows.append(row)
    return dict(grid=grid, rows=rows, week=board[0]["through_week"],
                stage=board[0]["board_stage"], jmAt=board[0]["jm_at"])


def render(board=OUT / '2027_inhouse_early.csv', dest=OUT / '2027_draft_targets.html'):
    data = {'early': current(board), 'replay': json.loads((HERE / 'draft_replay_2026.json').read_text(encoding='utf8'))}
    template = (HERE / 'draft_targets.html').read_text(encoding='utf8')
    payload = json.dumps(data, allow_nan=False, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')
    if template.count('__DRAFT_DATA__') != 1:
        raise ValueError("Missing draft data marker")
    dest = Path(dest)
    temp = dest.with_suffix('.html.tmp')
    temp.write_text(template.replace('__DRAFT_DATA__', payload), encoding='utf8')
    temp.replace(dest)
    return len(data['early']['rows'])


if __name__ == '__main__':
    print(render(), 'RB/WR profiles in the local 2027 price tool')

