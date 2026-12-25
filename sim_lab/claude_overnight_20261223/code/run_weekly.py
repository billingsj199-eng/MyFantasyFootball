"""One command for the week:  python run_weekly.py 17
Downloads new results, rebuilds the history, forecasts the week and writes weekly/sim_own_weekly.js.
Run it after the Sim Lab has made its own numbers for the week (it reads data/sim_proj_2026.json from the site repo for who is playing and each player's chance to play).
Then run weekly/install_weekly_model.py --install once, or again to refresh the file."""
import subprocess, sys, os
here = os.path.dirname(os.path.abspath(__file__)); wk = sys.argv[1]
def go(*a):
    print(">", *a, flush=True); r = subprocess.run([sys.executable, "-W", "ignore", *a], cwd=here)
    if r.returncode: sys.exit("stopped: "+" ".join(a))
sys.path.insert(0, here); from paths import *
import shutil
for f in ("wk_ranges.pkl","adv.parquet","adp_raw.csv"):
    if not os.path.exists(WORK+"out/"+f): shutil.copy(os.path.join(here,"data",f), WORK+"out/"+f)
for f in ("R2_full.parquet","panel_full.parquet"):
    if not os.path.exists(WORK+"out/"+f): sys.exit("Run run_season.py once first: "+f+" is missing.")
if "--no-download" not in sys.argv: go("download.py")
for s in ("base.py", "seasons.py", "wk_panel.py"): go(s)
go("wk_live.py", wk); go("wk_predict.py", wk); go("wk_final.py", wk); go("own_js.py", wk)
