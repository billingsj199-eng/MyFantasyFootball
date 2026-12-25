"""Where things live. Change these four, or set the environment variables of the same name."""
import os
_here = os.path.dirname(os.path.abspath(__file__))
def _p(name, default):
    v = os.path.abspath(os.environ.get(name, default)); return v.replace("\\", "/").rstrip("/") + "/"
WORK = _p("MFF_WORK", os.path.join(_here, "..", "work"))              # downloads and results (about 1.5 GB)
SL   = _p("MFF_SIM_LAB", os.path.join(_here, "..", ".."))              # the Sim Lab folder
REPO = _p("MFF_REPO", os.path.join(_here, "..", "..", "..", "MyFantasyFootball Files", "repo"))   # a copy of the site repo
SHIP = _p("MFF_SHIP", os.path.join(_here, "..", "weekly"))             # where the weekly file is written
for d in ("raw/nv", "out"): os.makedirs(WORK + d, exist_ok=True)
