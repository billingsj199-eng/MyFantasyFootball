"""Game-day sim updates (Jack 2026-12-16 "Start both"): reads the NFL schedule and starts the normal sim export shortly after
each game's inactives come out (90 min before kickoff), so Thursday / Saturday / Christmas / Monday / flexed games need no
hand-made triggers. Runs every 3 min from Task Scheduler ("MFF Game Day Updates"); exits in a blink when nothing is due.

Per kickoff time today:
  first   due 84 min before kickoff. All three published injury samples must be current.
  final   recheck teams playing in 14–27 minutes. Export on availability changes or a failed check.
  retry   up to 3 starts per step, 9+ min apart (a run skipped over someone's uncommitted files is retried, not lost)
  alert   one phone push per kickoff if the inactives update is not live 50 min before kickoff
It only ever starts the existing task "MFF Sim Proj Export" (IgnoreNew, own host_lease + repo guard), never exports itself.

  python -I gameday_update.py             normal run          --plan [YYYY-MM-DD]   print that day's slots, start nothing
  python -I gameday_update.py --dry       decide, but start / push / write nothing
"""
import json, os, subprocess, sys, urllib.request
from datetime import datetime, timedelta, timezone
try:
    from zoneinfo import ZoneInfo; ET = ZoneInfo("America/New_York")
except Exception:
    ET = timezone(timedelta(hours=-5))                       # no tzdata: fine from November on

MFF = r"E:\MyFantasyFootball"
REPO = os.path.join(MFF, "MyFantasyFootball Files")
ALERTS = os.path.join(MFF, "_alerts")
STATE, LOG = os.path.join(ALERTS, "gameday_state.json"), os.path.join(ALERTS, "gameday_log.txt")
TASK = "MFF Sim Proj Export"
NOWIN = 0x08000000
FIRST, FINAL, ALERT_AT, STOP = 84, 27, 50, 14                # minutes before kickoff; STOP = too late to finish (a run takes 5-7)
INACTIVES = 88  # cutoff applies to when the feeds were collected
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import gameday_inputs as inputs
DRY = "--dry" in sys.argv

def rd(p, d):
    try: return json.load(open(p, encoding="utf-8"))
    except Exception: return d

def log(m):
    print(m)
    if not DRY:
        with open(LOG, "a", encoding="utf-8") as f: f.write(f"[{datetime.now():%Y-%m-%d %H:%M:%S}] {m}\n")

def run(a, t=60):
    return subprocess.run(a, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=t, creationflags=NOWIN)

def parse(j):
    """ESPN scoreboard -> ({kickoff iso: [games]}, [undated games]); regular season only."""
    out, tbd = {}, []
    for e in j.get("events") or []:
        c = (e.get("competitions") or [{}])[0]
        if (e.get("season") or {}).get("type") not in (None, 2) or "postponed" in str(e.get("status", {}).get("type", {}).get("name", "")).lower(): continue
        (tbd.append(e.get("shortName")) if c.get("timeValid") is False else out.setdefault(e["date"], []).append(e.get("shortName")))
    return out, tbd

def slots(now, st, hold_h=None):
    """Today's kickoffs (ET date), from ESPN, cached 3 h (1 h on a game day); falls back to the exporter's kickoff file."""
    day = now.astimezone(ET).strftime("%Y%m%d")
    c = st.get("sched") or {}
    age = (now.timestamp() - c.get("at", 0)) / 3600
    if c.get("day") == day and 0 <= age < (1 if c.get("slots") else 3): return c["slots"]
    try:
        q = urllib.request.Request(f"https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates={day}", headers={"User-Agent": "Mozilla/5.0"})
        s, tbd = parse(json.loads(urllib.request.urlopen(q, timeout=20).read()))
        if s or tbd: log(f"schedule {day}: " + "; ".join(f"{k} {', '.join(v)}" for k, v in sorted(s.items())) + (f" | no time set: {', '.join(tbd)}" if tbd else ""))
    except Exception as e:
        if c.get("day") == day: return c["slots"]
        s = {}
        for wk in rd(os.path.join(MFF, "sim_lab", "data", "kickoffs_2026.json"), {}).values():
            for tm, k in wk.items():
                t = iso(k).astimezone(ET)
                if t.strftime("%Y%m%d") == day and t.hour >= 9: s.setdefault(k, []).append(tm)
        log(f"ESPN schedule failed ({e!r}); using the exporter's kickoff file: {len(s)} kickoff times")
    st["sched"] = {"day": day, "at": now.timestamp(), "slots": s}
    return s

def iso(s): return datetime.fromisoformat(s.replace("Z", "+00:00"))

def decide(now, kick, games, live, tries, blocked, alerted, change=None):
    """live is the oldest verified injury sample in the published projection file."""
    m = (kick - now).total_seconds() / 60
    if m > FIRST or m <= 0: return None, ""
    since = lambda x: live is not None and live >= kick - timedelta(minutes=x)
    ready = lambda step: len(tries.get(step, [])) < 3 and (not tries.get(step) or now.timestamp() - tries[step][-1] >= 9 * 60)
    if blocked: return None, "held by the error check"        # the check already alerted; the fixed triggers keep trying
    if not since(INACTIVES):
        if m <= ALERT_AT and not alerted: return "alert", ""
        if m > STOP and ready("first"): return "first", "missing current injury samples"
        if STOP < m <= FINAL and ready("final") and len(tries.get("first", [])) >= 3:
            return "final", "injury inputs still stale after first attempts"
    elif STOP < m <= FINAL and change and ready("final"):
        return "final", change
    return None, ""

def published():
    r = run(["git", "-C", REPO, "show", "origin/main:data/sim_proj_2026.json"])
    if r.returncode == 0:
        try:
            return json.loads(r.stdout)
        except ValueError:
            pass
    log("No readable published injury samples. Will retry through the normal exporter.")
    return {}

def check_slots(now, near, data, st, blocked, fetch=inputs.fetch):
    """One pair of network requests even when kickoff windows overlap."""
    fresh = error = None
    for kick, games in sorted(near):
        key = kick.isoformat()
        tries = st.setdefault("tries", {}).setdefault(key, {})
        clubs = inputs.opponents(games)
        live = inputs.collection_time(data, now, clubs)
        change = None
        m = (kick - now).total_seconds()/60
        if not blocked and STOP < m <= FINAL and live and live >= kick - timedelta(minutes=INACTIVES):
            if fresh is None and error is None:
                try:
                    fresh = fetch()
                except Exception as exc:
                    error = "availability check unavailable: " + str(exc)[:130]
            if error:
                change = error
            else:
                try:
                    diff = inputs.changed(data["gameDayInputs"], fresh, clubs)
                    if diff:
                        change = "availability changed for " + ", ".join(diff)
                except ValueError as exc:
                    change = str(exc)
            log(f"final check {key}: {change or 'unchanged'}")
        act, why = decide(now,kick,games,live,tries,blocked,key in st.get("alerted",[]),change)
        yield kick, games, key, tries, act, why

def reason():
    """Why the last run did not publish, from the task's own log."""
    try:
        L = open(os.path.join(REPO, "scripts", "sim_proj_log.txt"), encoding="utf-8-sig", errors="replace").read().splitlines()
        i = max(k for k, l in enumerate(L) if "export start ===" in l)
        t = "\n".join(L[i:])
        if "SKIP: uncommitted" in t: return "Files on the PC have unsaved changes, so the update keeps skipping."
        for a, b in (("not on duty", "This PC is not the on-duty machine."), ("repo unhealthy", "The site repo is stuck."), ("FAILED", "The update hit an error."), ("repo turn", "Another job is holding it up.")):
            if a in t: return b
    except Exception: pass
    return "It has not finished yet."

def main():
    now = datetime.now(timezone.utc)
    if "--plan" in sys.argv:
        i = sys.argv.index("--plan"); d = sys.argv[i + 1] if len(sys.argv) > i + 1 else now.astimezone(ET).strftime("%Y-%m-%d")
        global DRY; DRY = True
        s = slots(datetime.fromisoformat(d + "T12:00").replace(tzinfo=ET), {})
        for k, g in sorted(s.items()):
            t = iso(k).astimezone(ET); print(f"{t:%a %m-%d %H:%M} kickoff ({', '.join(g)}): starts {t - timedelta(minutes=FIRST):%H:%M}, live about {t - timedelta(minutes=FIRST - 8):%H:%M}, availability check {t - timedelta(minutes=FINAL):%H:%M}")
        return
    st = rd(STATE, {})
    s = slots(now, st)
    near = [(iso(k), g) for k, g in sorted(s.items()) if 0 < (iso(k) - now).total_seconds() / 60 <= FIRST]
    if near:
        r = run([sys.executable.replace("pythonw.exe", "python.exe"), "-I", os.path.join(MFF, "second_pc", "host_lease.py"), "should-run"])
        if r.returncode == 1: near = []                       # not the on-duty machine
    if near:
        live, guard = published(), rd(os.path.join(ALERTS, "sim_guard_state.json"), {})
        started = False
        for kick, g, key, t, act, why in check_slots(now, near, live, st, bool(guard.get("blocked"))):
            if act == "alert":
                when = kick.astimezone(ET).strftime("%I:%M").lstrip("0")
                msg = f"{', '.join(g[:3])}{' and more' if len(g) > 3 else ''} ({when} kickoff): the update after inactives is not live. {reason()}"
                log("ALERT " + msg); st.setdefault("alerted", []).append(key)
                if not DRY:
                    sys.path.insert(0, os.path.join(MFF, "social_agent")); import signin_watch
                    signin_watch.push("Sim update late before kickoff", msg)
            elif act and not started:
                q = run(["schtasks", "/query", "/tn", TASK, "/fo", "csv", "/nh"])
                if "Running" in q.stdout: continue
                if (kick - datetime.now(timezone.utc)).total_seconds() <= STOP * 60: continue
                log(f"{act}: {kick.astimezone(ET):%a %H:%M} {', '.join(g)} - {why}; starting '{TASK}'")
                t.setdefault(act, []).append(now.timestamp()); started = True
                if not DRY:
                    x = run(["schtasks", "/run", "/tn", TASK])
                    if x.returncode: log("START FAILED " + (x.stderr or x.stdout).strip())
    if not DRY:
        cut = (now - timedelta(days=2)).isoformat()
        st["tries"] = {k: v for k, v in st.get("tries", {}).items() if k > cut}; st["alerted"] = [k for k in st.get("alerted", []) if k > cut]
        tmp = STATE + ".tmp"; json.dump(st, open(tmp, "w", encoding="utf-8"), indent=1); os.replace(tmp, STATE)

if __name__ == "__main__":
    try: main()
    except Exception as e:
        log(f"CRASH {e!r}"); sys.exit(1)
