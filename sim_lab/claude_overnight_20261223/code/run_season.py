"""One command for the season sims:  python run_season.py
Rebuilds the history, tests the model on every past season, then writes the 2027 board to weekly/../2027/2027_board.csv.
Add --adp my_adp.csv (columns: name,pos,adp) once real 2027 drafts start: the estimated prices are replaced by yours."""
import subprocess, sys, os, glob, time
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here); from paths import *
def go(*a):
    t = time.time(); print(">", *a, flush=True); r = subprocess.run([sys.executable, "-W", "ignore", *a], cwd=here)
    if r.returncode: sys.exit("stopped: "+" ".join(a))
    print(f"  {time.time()-t:.0f} s", flush=True)
if "--adp" in sys.argv: os.environ["MFF_ADP"] = os.path.abspath(sys.argv[sys.argv.index("--adp")+1])
if "--no-download" not in sys.argv: go("download.py", "--rankings")
for f in glob.glob(WORK+"out/R2_*.parquet"): os.remove(f)
import shutil   # past ADP and film tables taken from the site repo's research_history.js and adv_stats files
for f in ("adp_raw.csv","adv.parquet"):
    if not os.path.exists(WORK+"out/"+f): shutil.copy(os.path.join(here,"data",f), WORK+"out/"+f)
for s in ("base.py","adp.py","seasons.py","context.py","panel.py","market.py","ecr.py","college.py"): go(s)
go("make_full.py"); go("season_model.py","c15","6"); go("final_stage.py"); go("odds_check.py"); go("price27.py"); go("build27.py","--fresh"); go("board27.py"); go("why27.py"); go("export27.py")
