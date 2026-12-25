"""Fetch the public nflverse files. Old seasons are kept; the current season is fetched again every time."""
from paths import *
import urllib.request, datetime, sys
NOW = datetime.date.today(); CUR = NOW.year if NOW.month >= 8 else NOW.year-1; CUR = min(CUR, 2026)
B = "https://github.com/nflverse/nflverse-data/releases/download/"; NV = WORK+"raw/nv/"
def get(url, name, fresh=False):
    f = NV+name
    if os.path.exists(f) and not fresh: return
    try:
        with urllib.request.urlopen(url, timeout=300) as r: b = r.read()
        open(f+".tmp", "wb").write(b); os.replace(f+".tmp", f); print("got", name)
    except Exception as e: print("could not fetch", name, e)
for a, u, y0 in (("spw","stats_player/stats_player_week",1999),("snap","snap_counts/snap_counts",2012),("inj","injuries/injuries",2009),("rw","weekly_rosters/roster_weekly",2002),("dc","depth_charts/depth_charts",2001)):
    for y in range(y0, CUR+1): get(f"{B}{u}_{y}.parquet", f"{a}_{y}.parquet", y == CUR)
for u, n in (("draft_picks/draft_picks","draft_picks"),("combine/combine","combine"),("contracts/historical_contracts","contracts"),("players/players","players"),("schedules/games","games")): get(f"{B}{u}.parquet", n+".parquet", True)
for y in range(2006, CUR+1): get(f"https://github.com/ffverse/ffopportunity/releases/download/latest-data/ep_weekly_{y}.parquet", f"ep_{y}.parquet", y == CUR)
D = "https://github.com/dynastyprocess/data/raw/master/files/"
for u, n in (("db_fpecr.parquet","../db_fpecr.parquet"),("db_playerids.csv","../db_playerids.csv")): get(D+u, n, "--rankings" in sys.argv)
