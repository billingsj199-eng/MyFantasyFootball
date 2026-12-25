#!/usr/bin/env python3
"""Dated archive of the sim inputs we overwrite every day, so next year can replay any run of 2026 (2026-12-16).

The site repo's git history already keeps every committed version of our projections, betting lines + player props, news, weather,
depth charts, practice reports, consensus and stats. For those this stores only a POINTER (the commit), or a copy if the file on disk
was not committed. The files git does not keep (Sleeper designations + Sleeper / ESPN projections, injury signals, the weather the
engine actually read, overrides, engine + export code) are stored compressed, once per distinct content.

Lives OUTSIDE sim_lab on purpose: sim_lab is deployed to the public Sim Lab site and copied to a public backup branch.
  E:/MyFantasyFootball/_archive/sim_inputs/index/<UTC stamp>.json   what every file was at that moment (never overwritten)
  E:/MyFantasyFootball/_archive/sim_inputs/objects/<sha1>.gz        the contents

  python archive_inputs.py                       save now (skips if the last one is under --gap hours old, default 1)
  python archive_inputs.py --list                list snapshots
  python archive_inputs.py --restore 2026-12-20T16:30Z <folder>    last snapshot at or before that time -> folder
Always exits 0 when saving: it can never stop an export.
"""
import datetime as dt, gzip, hashlib, json, os, subprocess, sys

SIM = os.path.dirname(os.path.abspath(__file__))
REPO = r"E:\MyFantasyFootball\MyFantasyFootball Files"
ROOT = os.environ.get("MFF_INPUT_ARCHIVE", r"E:\MyFantasyFootball\_archive\sim_inputs")
OBJ, IDX = os.path.join(ROOT, "objects"), os.path.join(ROOT, "index")
COPY = ["data/sleeper_meta.js", "data/sim_injury_signals.js", "data/sim_weather.js", "data/sim_tuning.js", "data/sim_qb_switch.js",
        "data/sim_depth_pool.js", "data/practice_seq_2026.json", "data/chart_pre_2026.json", "data/ir_runs_2026.json",
        "kicker_model.js", "data/sim_kickers.js", "kicker_fit_2026.json", "build_kickers.py",
        "data/sim_dst.js", "build_dst_matchups.py", "dst_efficiency.py", "dst_efficiency_2026.json",
        "overrides.js", "engine.js", "export_site_proj.js", "build_injury_signals.py", "refresh_data.py"]
GIT = ["data/sim_proj_2026.json", "data/betting_lines_2026.js", "data/camp_news_2026.json", "data/practice_2026.js", "data/injury_updates.js",
       "data/weather_2026.js", "data/depth_charts_2026.js", "data/future_totals_2026.js", "data/weekly_projections.json", "data/d.js",
       "data/snap_counts.js", "data/weekly_stats_active.js", "data/kicker_weekly.js", "data/dst_weekly.js", "data/mike_clay_projections.js"]
FMT = "%Y%m%dT%H%M%SZ"

def git(*a, text=True):
    return subprocess.run(["git", "--no-optional-locks", *a], cwd=REPO, capture_output=True, text=text, timeout=60, check=True,
                          creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0)).stdout

def put(path):
    b = open(path, "rb").read(); h = hashlib.sha1(b).hexdigest(); dst = os.path.join(OBJ, h + ".gz")
    if not os.path.exists(dst):
        tmp = f"{dst}.{os.getpid()}.tmp"
        with open(tmp, "wb") as f: f.write(gzip.compress(b, 9, mtime=0))
        os.replace(tmp, dst); return h, os.path.getsize(dst)
    return h, 0

def stamps(): return sorted(f[:-5] for f in os.listdir(IDX) if f.endswith(".json")) if os.path.isdir(IDX) else []

def save(gap):
    now = dt.datetime.now(dt.timezone.utc); s = stamps()
    if s and (now - dt.datetime.strptime(s[-1], FMT).replace(tzinfo=dt.timezone.utc)).total_seconds() < gap * 3600:
        print(f"input archive: last one {s[-1]}, under {gap:g} h old - skipped"); return
    os.makedirs(OBJ, exist_ok=True); os.makedirs(IDX, exist_ok=True)
    out, warn, new = {"at": now.isoformat(), "copy": {}, "git": {}}, [], 0
    for f in COPY:
        try: out["copy"][f], n = put(os.path.join(SIM, f)); new += n
        except Exception as e: warn.append(f"{f}: {e}")
    try:
        out["head"] = git("rev-parse", "HEAD").strip()
        dirty = set(git("diff", "--name-only", "HEAD", "--", *GIT).split("\n"))
    except Exception as e: out["head"] = None; dirty = set(GIT); warn.append(f"git: {e}")
    for f in GIT:
        try:
            if f in dirty: h, n = put(os.path.join(REPO, f)); out["git"][f] = {"copy": h}; new += n
            else: out["git"][f] = {"commit": git("log", "-1", "--format=%H", "HEAD", "--", f).strip()}
        except Exception as e: warn.append(f"{f}: {e}")
    if warn: out["warn"] = warn
    with open(os.path.join(IDX, now.strftime(FMT) + ".json"), "x", encoding="utf-8") as f: json.dump(out, f, indent=0)
    print(f"input archive: {now.strftime(FMT)} saved, {new / 1024:.0f} KB new" + (f", WARN {'; '.join(warn)}" if warn else ""))

def restore(when, dst):
    t = dt.datetime.fromisoformat(when.replace("Z", "+00:00")); t = t if t.tzinfo else t.astimezone()
    s = [x for x in stamps() if x <= t.astimezone(dt.timezone.utc).strftime(FMT)]
    if not s: sys.exit("no snapshot that early")
    j = json.load(open(os.path.join(IDX, s[-1] + ".json"), encoding="utf-8")); get = lambda h: gzip.decompress(open(os.path.join(OBJ, h + ".gz"), "rb").read())
    files = [("sim_lab/" + f, get(h)) for f, h in j["copy"].items()] + \
            [("repo/" + f, get(v["copy"]) if "copy" in v else git("show", f"{v['commit']}:{f}", text=False)) for f, v in j["git"].items()]
    for f, b in files:
        p = os.path.join(dst, f); os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, "xb") as o: o.write(b)
    print(f"restored {s[-1]}: {len(files)} files -> {dst}")

if __name__ == "__main__":
    a = sys.argv[1:]
    if "--list" in a: print("\n".join(stamps())); sys.exit()
    if "--restore" in a: i = a.index("--restore"); restore(a[i + 1], a[i + 2]); sys.exit()
    try: save(float(a[a.index("--gap") + 1]) if "--gap" in a else 1.0)
    except Exception as e: print(f"input archive FAILED (nothing else affected): {e}")
