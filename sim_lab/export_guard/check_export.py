"""Sim export error check (Jack 2026-12-16 "Start both"). Compares a NEW sim export with the LIVE one before it is committed.

Two levels:
  BLOCK = near-certain error. Not published, the last good version stays live, alert.
    board-level (always blocks): broken file, wrong week, missing teams / players, impossible numbers, whole-board jump.
    team-level  (blocks only when it is NEW vs the live board, no kickoff is inside SOFT_HOURS, and it has not already been
                 held HOLD_MAX_H): two full starting QBs, points appearing for a ruled-out player, a team losing its QBs.
                 Never on a new-week rollover. One team's error never holds back everyone else's inactives.
  WARN  = worth a look. Published + alert.
Exit: 0 clean, 10 warn, 20 BLOCK, 30 check crashed / timed out. The caller publishes on ANYTHING except 20.

  python -I check_export.py --new <candidate json> --live <copy of the live json> [--data <repo data dir>] [--send] [--now ISO]
  python -I check_export.py --allow 3        publish anyway: BLOCKs are ignored for the next 3 hours
  python -I check_export.py --ok "<key>" [--days 7]   this issue is fine, stop flagging it (key = last column of the log)
Without --send nothing leaves the PC and no state is written. State + log: E:/MyFantasyFootball/_alerts/sim_guard_*.
"""
import collections, hashlib, json, os, re, sys, threading
from datetime import datetime, timezone

MFF = r"E:\MyFantasyFootball"
SIM = os.path.join(MFF, "sim_lab")
ALERTS = os.path.join(MFF, "_alerts")
STATE, ALLOW, LOG = (os.path.join(ALERTS, f) for f in ("sim_guard_state.json", "sim_guard_allow.json", "sim_guard_log.txt"))

# thresholds: set on the 2026 W1-9 exports, confirmed on W10-15 (replay.py)
CAP = {"QB": 34, "RB": 32, "WR": 30, "TE": 25, "K": 16, "DST": 16, "?": 34}   # half PPR; no real projection has been near these
ROWS_BLOCK, ROWS_WARN = .85, .94          # share of the live open-game players still there (2026 low: .965)
LEVEL_BLOCK, LEVEL_WARN = .10, .06        # whole-board change (2026 range: -3.5% .. +4.0%)
MASS_BLOCK, MASS_WARN = 45, 20            # of the top 150, how many moved 3+ points (2026 high: 12)
QB_BLOCK, QB_WARN = (12.0, 28.0), (9.0, 25.0)   # (second QB at least, room total at least), this week
QB_FUT = (12.0, 27.0)                     # later weeks, warn only
RATIO = (2.65, 4.85)                      # team half-PPR points / betting team total (2026 middle 99.8%: 2.8 - 4.7)
RATIO_BLOCK = (1.5, 6.5)
MOVE = 5.0                                # unexplained one-player move this week
ROS_X, ROS_D, ROS_MIN = 1.25, 4.0, 12                  # rest-of-season PPG above the best single week he has been given
IR_PTS, IR_PTS_EARLY, IR_LATE_H = 2.0, 5.0, 72   # IR player with points: before the practice reports only the big ones
SOFT_HOURS, HOLD_MAX_H = 3.5, 12
REPEAT_H = {"BLOCK": 24, "WARN": 24 * 7}   # same issue, same week: a WARN is sent once a week, a BLOCK once a day
STALE_H = {"injury report": 14, "depth charts": 30, "betting lines": 40}

ALIAS = {"WSH": "WAS", "JAC": "JAX", "LA": "LAR", "ARZ": "ARI"}
SUFFIX = re.compile(r"\s+(jr|sr|ii|iii|iv|v)$")

def nm(s):
    s = SUFFIX.sub("", re.sub(r"[.'’]", "", str(s).lower()).strip())
    return re.sub(r"[^a-z]+", " ", s).strip()

def ts(s):
    d = datetime.fromisoformat(str(s).replace("Z", "+00:00"))
    return (d if d.tzinfo else d.astimezone()).timestamp()

def load(path):
    t = open(path, encoding="utf-8-sig").read()
    if path.endswith(".js"):
        t = re.sub(r";\s*$", "", t[t.index("{", t.index("window.")):].strip())
    return json.loads(t)

def parse_overrides(text):
    """IN_SEASON_OUT_OVERRIDES -> {norm: ('healthy', wk|None) | ('out', from, to)}; comments ignored."""
    m = re.search(r"window\.IN_SEASON_OUT_OVERRIDES\s*=\s*\{(.*?)^\};", text, re.S | re.M)
    out = {}
    for ln in (m.group(1) if m else "").splitlines():
        g = re.match(r"""\s*(?:'((?:[^'\\]|\\.)*)'|"([^"]*)")\s*:\s*(.+)""", ln)
        if not g:
            continue
        n, v = nm((g[1] or g[2] or "").replace("\\'", "'")), g[3]
        if v[0] == "[":
            a = re.match(r"\[\s*(\d+)\s*,\s*(\d+)", v)
            if a:
                out[n] = ("out", int(a[1]), int(a[2]))
        else:
            w = re.search(r"wk:\s*(\d+)", v.split("}")[0])
            out[n] = ("healthy", int(w[1]) if w else None)
    return out

def positions():
    """name -> position from the Sim Lab player files (the export itself only tags players who have played)."""
    out = {}
    try: out.update({nm(n): {"PK": "K"}.get(c.get("pos"), c.get("pos")) for n, c in load(os.path.join(SIM, "data", "mike_clay_projections.js")).items() if isinstance(c, dict) and c.get("pos")})
    except Exception: pass
    try: out.update({nm(p["n"]): p.get("s") for p in load(os.path.join(SIM, "data", "sleeper_players.js"))["players"] if p.get("s")})
    except Exception: pass
    return out

def implied(bet):
    out = {}
    for k, g in ((bet or {}).get("gameTotals") or {}).items():
        m = re.match(r"W(\d+)_(\w+?)_(\w+)$", k)
        if m and g.get("total") and g.get("spread") is not None:
            w, a, h = int(m[1]), ALIAS.get(m[2], m[2]), ALIAS.get(m[3], m[3])
            out[(w, h)] = g["total"] / 2 - g["spread"] / 2
            out[(w, a)] = g["total"] / 2 + g["spread"] / 2
    return out

def check(new, live, ctx, pctx, now, kicks, overrides, code_changed=False):
    """-> list of {lvl, key, msg, board}. ctx / pctx = inputs (inj, depth, prac, bet) behind the new / live export."""
    out, seen = [], set()
    def add(lvl, key, msg, board=False):
        if key not in seen:
            seen.add(key); out.append({"lvl": lvl, "key": key, "msg": msg, "board": board})
    # ---- the file itself
    weeks = new.get("weeks") if isinstance(new, dict) else None
    if not isinstance(weeks, dict) or len(weeks) != 18 or any(not isinstance(weeks.get(str(w)), dict) or not weeks[str(w)] for w in range(1, 19)):
        add("BLOCK", "file|weeks", "The new file is missing weeks of projections.", True); return out
    cw, team = new.get("currentWeek"), new.get("teamOf") or {}
    if not isinstance(cw, int) or not 1 <= cw <= 18:
        add("BLOCK", "file|week", f"The current week reads {cw}.", True); return out
    for w, rows in weeks.items():
        for n, v in rows.items():
            if not isinstance(v, list) or len(v) < 5 or any(not isinstance(x, (int, float)) or x != x or x < 0 or x > 1e6 for x in v[:3]):
                add("BLOCK", "file|badnum", f"Broken number for {n} in week {w}: {str(v)[:40]}.", True)
    for n, v in (new.get("seasonPpg") or {}).items():
        if not isinstance(v, list) or any(not isinstance(x, (int, float)) or x != x or x < 0 for x in v[:3]):
            add("BLOCK", "file|badros", f"Broken rest-of-season number for {n}: {str(v)[:40]}.", True)
    if not new.get("seasonPpg"):
        add("BLOCK", "file|noros", "The rest-of-season numbers are empty.", True)
    if any(i["lvl"] == "BLOCK" for i in out):
        return out
    # ---- week
    ends = {int(w): max(ts(k) for k in m.values()) + 6 * 3600 for w, m in kicks.items() if m}
    want = next((w for w in sorted(ends) if now < ends[w]), 18)
    lw = (live or {}).get("currentWeek")
    if ends and cw != want:
        add("BLOCK", "week|wrong", f"The update thinks it is Week {cw}; the schedule says Week {want}.", True)
    if lw and (cw < lw or cw > lw + 1):
        add("BLOCK", "week|jump", f"The week went from {lw} to {cw}.", True)
    rows, kw = weeks[str(cw)], kicks.get(str(cw)) or {}
    lrows = ((live or {}).get("weeks") or {}).get(str(cw)) or {}
    lteam = (live or {}).get("teamOf") or {}
    op = {t for t, k in kw.items() if now < ts(k)}                 # teams with a game this week that has not started
    isdst = lambda n: n.startswith("DST_")
    # ---- positions: the export's own luck rows, then the depth charts
    pos = dict(ctx.get("pos") or {})
    for c in (pctx, ctx):
        for t, d in ((c.get("depth") or {}).get("teams") or {}).items():
            for p, l in d.items():
                for n in l: pos.setdefault(nm(n), p)
    for s in (live or {}, new):
        for n, v in (s.get("luck") or {}).items(): pos[nm(n)] = v[0]
    P = lambda n: "DST" if isdst(n) else pos.get(nm(n), "?")
    # ---- availability as of now
    stat = {nm(n): v for n, v in ((ctx.get("inj") or {}).get("players") or {}).items()}
    pr = ctx.get("prac") or {}
    gs = {nm(n): str(v.get("gs") or "") for n, v in (pr.get("players") or {}).items()} if pr.get("week") == cw else {}
    prc = {nm(n): str(v.get("pr") or "") for n, v in (pr.get("players") or {}).items()} if pr.get("week") == cw else {}
    def ov(n, w=cw):
        o = overrides.get(nm(n))
        if not o: return None
        return "healthy" if o[0] == "healthy" and o[1] in (None, w) else ("out" if o[0] == "out" and o[1] <= w <= o[2] else None)
    # ---- who is there
    if op and lrows:
        was = [n for n in lrows if lteam.get(n) in op]
        if len(was) >= 60:
            keep = sum(n in rows for n in was) / len(was)
            if keep < ROWS_WARN:
                add("BLOCK" if keep < ROWS_BLOCK else "WARN", "board|rows", f"{len(was) - sum(n in rows for n in was)} of {len(was)} players are missing from Week {cw}.", True)
            lo = sum(lrows[n][0] for n in was); ch = sum(rows.get(n, [0])[0] for n in was) / lo - 1 if lo else 0
            if abs(ch) > LEVEL_WARN:
                add("BLOCK" if abs(ch) > LEVEL_BLOCK else "WARN", "board|level", f"The whole Week {cw} board moved {ch:+.0%}.", True)
            top = sorted((n for n in was if not isdst(n)), key=lambda n: -lrows[n][0])[:150]
            big = sum(abs(rows.get(n, [0])[0] - lrows[n][0]) >= 3 for n in top)
            if big >= MASS_WARN:
                add("BLOCK" if big >= MASS_BLOCK else "WARN", "board|mass", f"{big} of the top {len(top)} players moved 3+ points at once.", True)
    bye0 = {nm(n) for n in rows if (lteam.get(n) or team.get(n)) != team.get(n)}      # changed teams: his old row is kept on purpose
    for w in range(cw, 19):
        gone = [t for t in (kicks.get(str(w)) or {}) if not any(team.get(n) == t for n in weeks[str(w)])]
        if gone: add("BLOCK", f"board|noteam|{w}", f"No players at all for {', '.join(sorted(gone))} in Week {w}.", True)
        bye = [n for n, v in weeks[str(w)].items() if kicks.get(str(w)) and len(kicks[str(w)]) >= 20 and team.get(n) and team[n] not in kicks[str(w)] and v[0] > .5]
        if len(bye) >= 5: add("BLOCK", f"board|bye|{w}", f"{len(bye)} players on bye have points in Week {w}: {', '.join(bye[:4])}.", True)
        elif w == cw and any(weeks[str(w)][n][0] >= 4 and nm(n) not in bye0 for n in bye): add("WARN", f"bye|{w}", f"On bye with points in Week {w}: {', '.join(bye)}.")
    # ---- impossible numbers (any open week)
    for w in range(cw, 19):
        for n, v in weeks[str(w)].items():
            if w == cw and team.get(n) not in op: continue
            if v[0] > CAP.get(P(n), 34):
                add("BLOCK", f"board|cap|{nm(n)}", f"{n} is projected {v[0]} points in Week {w}.", True)
    # ---- one team at a time
    def rooms(s, w, p):
        d, tm = collections.defaultdict(list), s.get("teamOf") or {}
        for n, v in ((s.get("weeks") or {}).get(str(w)) or {}).items():
            if not isdst(n) and pos.get(nm(n)) == p and v[0] > 0: d[tm.get(n)].append((v[0], n))
        return {t: sorted(l, reverse=True) for t, l in d.items()}
    both = lambda l: " + ".join(f"{n} {v:g}" for v, n in l[:2])
    same = lw == cw
    qb, lqb = rooms(new, cw, "QB"), rooms(live or {}, cw, "QB")
    two = lambda l, lim: len(l) > 1 and l[1][0] >= lim[0] and sum(x[0] for x in l) >= lim[1]
    unk = {team.get(n) for n, v in rows.items() if not isdst(n) and v[0] >= 5 and nm(n) not in pos}   # a scorer whose position we do not know: never call the QB / K missing
    for t in sorted(op):
        l, ll = qb.get(t, []), lqb.get(t, [])
        if two(l, QB_WARN):
            add("BLOCK" if same and two(l, QB_BLOCK) and not two(ll, QB_BLOCK) else "WARN", f"qb2|{t}", f"{t}: two QBs projected like starters in Week {cw} ({both(l)}).")
        if t not in unk and (not l or l[0][0] < 5):
            # never a block on its own for a real mess (3rd-string emergency); none at all = error
            add("BLOCK" if same and not l and ll else "WARN", f"qb0|{t}", f"{t}: no starting QB in Week {cw}" + (f" (best is {l[0][1]} {l[0][0]:g})." if l else "."))
    fut = {}
    for w in range(cw + 1, 19):
        for t, l in rooms(new, w, "QB").items():
            if two(l, QB_FUT) and (t not in fut or sum(x[0] for x in l) > fut[t][0]): fut[t] = (sum(x[0] for x in l), w, l)
    for t, (_, w, l) in sorted(fut.items()):
        add("WARN", f"qb2|{t}", f"{t}: two QBs projected like starters in Week {w} ({both(l)}).")
    k = rooms(new, cw, "K")
    chart = (ctx.get("depth") or {}).get("teams") or {}
    for t in sorted(op) if len(k) >= 24 or len(k) >= .75 * len(op) else []:
        l = [x for x in k.get(t, []) if x[0] >= 2]
        if len(l) > 1:
            add("WARN", f"k2|{t}", f"{t}: two kickers projected in Week {cw} ({both(l)}).")
        elif not l and t not in unk:
            add("WARN", f"k0|{t}", f"{t}: no kicker projected in Week {cw}.")
    # ---- chart starter (QB / K) healthy but not projected
    for t in sorted(op):
        for p, room in (("QB", qb), ("K", k)):
            c = [n for n in ((chart.get(t) or {}).get(p) or [])][:1]
            l = room.get(t) or []
            if not c or not l: continue
            s = c[0]; sn = nm(s); st = stat.get(sn, "")
            if re.search(r"Out|IR|PUP|Doubtful|Suspended|DNR", st) or gs.get(sn) in ("Out", "Doubtful") or ov(s) == "out": continue
            same_man = lambda n: nm(n) == sn or (nm(n).split()[-1] == sn.split()[-1] and nm(n)[:3] == sn[:3])   # Cam / Cameron Ward
            mine = next((v for v, n in l if same_man(n)), 0)
            if l[0][0] >= 5 and mine < .4 * l[0][0] and not same_man(l[0][1]) and not (new.get("inj") or {}).get(next((n for n in team if nm(n) == sn), ""), {}).get("src"):
                add("WARN", f"chart|{t}|{p}", f"{t}: {s} is the depth-chart starter at {p} but has {mine:g} points in Week {cw} ({l[0][1]} has {l[0][0]:g}).")
    # ---- ruled out / IR players with points
    for n, v in rows.items():
        if isdst(n) or v[0] < 2 or team.get(n) not in op or ov(n) == "healthy" or (P(n) == "K" and f"k2|{team[n]}" in seen): continue
        s, g = stat.get(nm(n), ""), gs.get(nm(n), "")
        hrs = (ts(kw[team[n]]) - now) / 3600
        src = ((new.get("inj") or {}).get(n) or {}).get("src") or ""
        worse = same and (lrows.get(n) or [0])[0] < 1 and P(n) != "K" and not re.search(r"\b(IR|PUP)\b", s)   # kicker + IR issues alert only, never hold (Jack 12-16)
        if ov(n) == "out":
            add("WARN", f"out|{nm(n)}", f"{n} ({team[n]}) has {v[0]:g} points but Jack's list has him out in Week {cw}.")
        elif g == "Out":
            add("BLOCK" if worse else "WARN", f"out|{nm(n)}", f"{n} ({team[n]}) is ruled OUT but has {v[0]:g} points in Week {cw}.")
        elif re.search(r"\bOut\b", s) and hrs < 2:
            add("BLOCK" if worse else "WARN", f"out|{nm(n)}", f"{n} ({team[n]}) is inactive but has {v[0]:g} points in Week {cw}.")
        elif re.search(r"\b(IR|PUP|NFI|Suspended|DNR)\b", s) and prc.get(nm(n)) not in ("LP", "FP") and v[0] >= (IR_PTS if hrs < IR_LATE_H else IR_PTS_EARLY):
            designation = re.search(r"\b(IR|PUP|NFI|Suspended|DNR)\b", s)[0]
            practice = "DNP" if prc.get(nm(n)) == "DNP" else f"no Week {cw} practice entry"
            injury = (new.get("inj") or {}).get(n) or {}
            saved = f" Saved play probability {injury['pl']:.0%}." if src == "inj-set" and isinstance(injury.get("pl"), (float, int)) else ""
            add("WARN", f"ir|{nm(n)}", f"{n} ({team[n]}) is on {designation} with {practice}. Projected for {v[0]:g} half-PPR points in Week {cw}.{saved}")
    # ---- team points vs the betting line
    imp, pimp = implied(ctx.get("bet")), implied(pctx.get("bet"))
    tot = collections.defaultdict(float)
    for n, v in rows.items():
        if not isdst(n): tot[team.get(n)] += v[0]
    off = [(t, tot[t] / imp[(cw, t)]) for t in sorted(op) if (cw, t) in imp]
    bad = [x for x in off if not RATIO_BLOCK[0] < x[1] < RATIO_BLOCK[1]]
    for t, r in off:
        if not RATIO[0] < r < RATIO[1]:
            add("BLOCK" if (t, r) in bad else "WARN", f"line|{t}", f"{t}: Week {cw} player points are {'high' if r > 3.6 else 'low'} for a betting team total of {imp[(cw, t)]:g} ({tot[t]:.0f}, normal is about {3.63 * imp[(cw, t)]:.0f}).")
    # ---- rest-of-season PPG above anything he has been projected for
    for n, v in new["seasonPpg"].items():
        if isdst(n): continue
        best = max([weeks[w][n][0] for w in weeks if n in weeks[w]] + [0])
        if v[0] >= ROS_MIN and v[0] >= ROS_X * best and v[0] - best >= ROS_D:
            add("WARN", f"ros|{nm(n)}", f"{n}: rest-of-season {v[0]:g} per game, but his best single week is {best:g}.")
    # ---- big one-player moves with nothing behind them
    if live and lw == cw and not code_changed:
        pstat = {nm(a): b for a, b in ((pctx.get("inj") or {}).get("players") or {}).items()}
        ppr = {nm(a): (b.get("pr"), b.get("gs")) for a, b in ((pctx.get("prac") or {}).get("players") or {}).items()}
        npr = {nm(a): (b.get("pr"), b.get("gs")) for a, b in (pr.get("players") or {}).items()}
        ni, li = new.get("inj") or {}, live.get("inj") or {}
        news = {n for n in set(stat) | set(pstat) if stat.get(n) != pstat.get(n)} | {n for n in set(ppr) | set(npr) if ppr.get(n) != npr.get(n)}
        news |= {nm(n) for n in set(ni) | set(li) if {a: (ni.get(n) or {}).get(a) for a in "ftm"} != {a: (li.get(n) or {}).get(a) for a in "ftm"}}
        tnews = {team.get(n) or lteam.get(n) for n in set(rows) | set(lrows) if nm(n) in news}
        wp = lambda c: {nm(a): b for a, b in (((c.get("bet") or {}).get("weeklyProps") or {}).get(str(cw)) or {}).items()}
        np_, lp_ = wp(ctx), wp(pctx)
        d0, d1 = ((pctx.get("depth") or {}).get("teams") or {}), chart
        strip = lambda x: {a: b for a, b in (x or {}).items() if a != "asOf"}
        for n in set(rows) | set(lrows):
            t = team.get(n) or lteam.get(n)
            if isdst(n) or t not in op: continue
            a, b = (lrows.get(n) or [0])[0], (rows.get(n) or [0])[0]
            if abs(b - a) < MOVE or t in tnews or overrides.get(nm(n)): continue
            if strip(np_.get(nm(n))) != strip(lp_.get(nm(n))) or (d0.get(t) or {}).get(P(n)) != (d1.get(t) or {}).get(P(n)): continue
            if abs(imp.get((cw, t), 0) - pimp.get((cw, t), 0)) >= 1.5: continue
            add("WARN", f"move|{nm(n)}", f"{n} ({t}) went from {a:g} to {b:g} with no injury, practice, depth-chart or line news.")
    # ---- old inputs
    for nme, c, f in (("injury report", ctx.get("inj"), "updated"), ("depth charts", ctx.get("depth"), "updated"), ("betting lines", ctx.get("bet"), "generatedAt")):
        try: h = (now - ts((c or {})[f])) / 3600
        except Exception: h = None
        soon = nme == "injury report" and any(0 < ts(x) - now < 85 * 60 for x in kw.values())      # inactives are out: the report must be from this run
        if h is None or h > (1 if soon else STALE_H[nme]):
            add("WARN", f"stale|{nme}", f"The {nme} behind this update {'is missing' if h is None else f'is {h:.0f} hours old'}." + (" Inactives may be missing." if soon else ""))
    return out

def settle(issues, now, kicks, cw, held, ok):
    """Turn raw issues into the decision: known-OK keys dropped, team-level BLOCKs softened near a kickoff or after a long hold."""
    nxt = [ts(k) - now for m in kicks.values() for k in m.values() if ts(k) > now]
    soft = bool(nxt) and min(nxt) <= SOFT_HOURS * 3600
    res = []
    for i in issues:
        if ok.get(i["key"], 0) > now: continue
        if i["lvl"] == "BLOCK" and not i["board"]:
            h0 = held.get(i["key"])
            if soft: i = dict(i, lvl="WARN", note="game soon")
            elif h0 and now - h0 >= HOLD_MAX_H * 3600: i = dict(i, lvl="WARN", note="held long enough")
        res.append(i)
    return res

# ---------------------------------------------------------------- command line
def rd(p, d):
    try: return json.load(open(p, encoding="utf-8"))
    except Exception: return d

def wr(p, o):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    tmp = p + ".tmp"; json.dump(o, open(tmp, "w", encoding="utf-8"), indent=1); os.replace(tmp, p)

def log(m):
    print(m)
    if SEND:
        with open(LOG, "a", encoding="utf-8") as f: f.write(f"[{datetime.now():%Y-%m-%d %H:%M:%S}] {m}\n")

def push(title, body, prio="default"):
    """Phone push through the existing sign-in watch route (ntfy, secrets/ntfy_topic.txt)."""
    if not SEND:
        print(f"--- would push ---\n{title}\n{body}\n------------------"); return
    sys.path.insert(0, os.path.join(MFF, "social_agent"))
    import signin_watch
    signin_watch.push(title, body, prio=prio)

def message(issues, blocked, live):
    """One grouped plain push: worst first, 8 lines max."""
    rank = ("qb", "k2", "out", "ros", "chart", "k0", "ir", "line", "move", "bye", "stale")
    order = sorted(issues, key=lambda i: (i["lvl"] != "BLOCK", next((x for x, r in enumerate(rank) if i["key"].startswith(r)), 0)))
    lines = ["- " + i["msg"] for i in order[:8]] + ([f"- and {len(order) - 8} more (sim_guard_log.txt)"] if len(order) > 8 else [])
    if blocked:
        try: t = datetime.fromtimestamp(ts(live["updated"])).strftime("%a %I:%M %p").replace(" 0", " ")
        except Exception: t = "earlier"
        return "Sim update NOT published", "\n".join(lines + [f"The site still shows the {t} numbers.", "To publish anyway, tell Claude 'publish the sim update anyway'."])
    return "Sim update live - check these", "\n".join(lines)

def main(a):
    arg = lambda f, d=None: a[a.index(f) + 1] if f in a and a.index(f) + 1 < len(a) else d
    now = ts(arg("--now")) if arg("--now") else datetime.now(timezone.utc).timestamp()
    if "--allow" in a:
        h = float(arg("--allow", "3") or 3); wr(ALLOW, {"until": now + h * 3600}); print(f"BLOCKs ignored for {h:g} h"); return 0
    st = rd(STATE, {}); st.setdefault("sent", {}); st.setdefault("held", {}); st.setdefault("ok", {})
    if "--ok" in a:
        st["ok"][arg("--ok")] = now + float(arg("--days", "7")) * 86400; wr(STATE, st); print("ok:", arg("--ok")); return 0
    if "--crashed" in a:                                                   # the caller saw exit 30: one plain push a day
        if now - st["sent"].get("crashed", 0) >= 86400:
            push("Sim check did not run", "The error check crashed, so the sim update was published without it."); st["sent"]["crashed"] = now
            if SEND: wr(STATE, st)
        return 0
    data = arg("--data", os.path.join(MFF, "MyFantasyFootball Files", "data"))
    try: new = load(arg("--new"))
    except Exception as e: new = None; err = e
    try: live = load(arg("--live"))
    except Exception: live = None
    if new is None:
        issues = [{"lvl": "BLOCK", "key": "file|unreadable", "msg": "The new file can't be read.", "board": True}]; kicks = {}
    else:
        def opt(f):
            try: return load(os.path.join(data, f))
            except Exception: return None
        ctx = {"inj": opt("injury_updates.js"), "depth": opt("depth_charts_2026.js"), "prac": opt("practice_2026.js"), "bet": opt("betting_lines_2026.json")}
        ctx["pos"] = positions()
        pctx = rd(STATE.replace("state", "inputs"), None) or ctx           # inputs behind the last published export
        kicks = rd(os.path.join(SIM, "data", "kickoffs_2026.json"), {})
        ovt = open(os.path.join(SIM, "overrides.js"), encoding="utf-8").read()
        code = hashlib.md5(open(os.path.join(SIM, "engine.js"), "rb").read() + ovt.encode() + open(os.path.join(SIM, "export_site_proj.js"), "rb").read()).hexdigest()
        issues = check(new, live, ctx, pctx, now, kicks, parse_overrides(ovt), code_changed=st.get("code") != code)   # engine / override edits (or the first run ever) explain moves
        issues = settle(issues, now, kicks, new.get("currentWeek"), st["held"], st["ok"])
    wk = str((new or {}).get("currentWeek"))
    blocked = any(i["lvl"] == "BLOCK" for i in issues)
    allowed = blocked and rd(ALLOW, {}).get("until", 0) > now
    if allowed:
        log("BLOCK ignored: manual publish-anyway is on"); blocked = False
        for i in issues: i["lvl"] = "WARN"
    for i in issues: log(f"{i['lvl']:5} {i['msg']}  [{i['key']}]")
    log("RESULT " + ("BLOCK" if blocked else "WARN" if issues else "OK") + (f" ({len(issues)})" if issues else ""))
    # one alert per issue per day; an issue that turns into a BLOCK alerts again
    fresh = [i for i in issues if now - st["sent"].get(i["lvl"] + "|" + i["key"] + "|" + wk, 0) >= REPEAT_H[i["lvl"]] * 3600 and not (i["lvl"] == "WARN" and allowed)]
    if fresh: push(*message(fresh, blocked, live or {}), prio="high" if blocked else "default")
    elif st.get("blocked") and not blocked: push("Sim updates are publishing again", "The earlier problem cleared.")
    if SEND:
        for i in fresh: st["sent"][i["lvl"] + "|" + i["key"] + "|" + wk] = now
        st["sent"] = {k: v for k, v in st["sent"].items() if now - v < 9 * 86400}
        bk = [i["key"] for i in issues if i["lvl"] == "BLOCK"] if blocked else []
        # a softened hold keeps its clock so the same issue does not start a new 12 h hold
        st["held"] = {**{k: v for k, v in st["held"].items() if any(i["key"] == k for i in issues)}, **{k: st["held"].get(k, now) for k in bk}}
        st["blocked"] = blocked
        if not blocked and new is not None:
            st["code"] = code
            b = ctx["bet"] or {}; cw = str(new.get("currentWeek"))
            ctx["bet"] = {"gameTotals": b.get("gameTotals"), "generatedAt": b.get("generatedAt"), "weeklyProps": {cw: (b.get("weeklyProps") or {}).get(cw)}}
            wr(STATE.replace("state", "inputs"), {k: v for k, v in ctx.items() if k != "pos"})
        wr(STATE, st)
    return 20 if blocked else 10 if issues else 0

SEND = "--send" in sys.argv
if __name__ == "__main__":
    for s in (sys.stdout, sys.stderr):
        try: s.reconfigure(encoding="utf-8", errors="replace")
        except Exception: pass
    def _late():
        print("CHECK TIMED OUT", flush=True); os._exit(30)
    t = threading.Timer(60, _late); t.daemon = True; t.start()
    try: rc = main(sys.argv[1:])
    except SystemExit: raise
    except BaseException as e:
        import traceback; traceback.print_exc(); print("CHECK CRASHED", repr(e)); rc = 30
    sys.stdout.flush(); os._exit(rc)
