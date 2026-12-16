#!/usr/bin/env python3
"""Weekly grading report: every number as it stood BEFORE that team's kickoff (2026-12-16).

  python grade_week.py 15            (Tuesday, after stats + snaps land; read-only, writes only its own report)

Where the "before kickoff" numbers come from: the site repo's git history. For each team it opens the last committed
data/sim_proj_2026.json, weekly_projections.json (consensus) and weather_2026.js from before that team's own kickoff. Ranges (p10-p90)
come from the pre-game lock data/snapshots/simlab_snapshot_w<N>.json, per game, only if locked before kickoff.
Report: E:/MyFantasyFootball/_archive/grades/w<N>.txt (+ .json with every row).
"""
import collections, datetime as dt, io, json, os, re, subprocess, sys
import numpy as np, pandas as pd
from score_week import norm, REPO, HERE

WK = int(sys.argv[1]); W = str(WK); OUT = r"E:\MyFantasyFootball\_archive\grades"
TOP = {"QB": 24, "RB": 48, "WR": 60, "TE": 20, "K": 24, "DST": 24}   # graded pool: top N by our number OR consensus
SKILL = ("QB", "RB", "WR", "TE"); BOOT = 2000
buf = io.StringIO()
def say(s=""): print(s); buf.write(s + "\n")
def parse(b):
    t = b.decode("utf-8-sig") if isinstance(b, bytes) else b
    if t.lstrip()[:1] == "{": return json.loads(t)
    m = re.search(r"(?:window\.|const |var )\w+\s*=\s*", t); return json.JSONDecoder().raw_decode(t[t.index("{", m.end()):])[0]
def local(f, root=REPO): return parse(open(os.path.join(root, f), "rb").read())
def git(*a): return subprocess.run(["git", "--no-optional-locks", *a], cwd=REPO, capture_output=True, check=True).stdout
_v = {}
def before(f, t):
    """file as committed just before time t -> (data, commit) or (None, None)"""
    c = git("rev-list", "-1", "--before=" + t.strftime("%Y-%m-%dT%H:%M:%SZ"), "HEAD", "--", f).decode().strip()
    if not c: return None, None
    if (f, c) not in _v: _v[f, c] = parse(git("show", f"{c}:{f}"))
    return _v[f, c], c
iso = lambda s: dt.datetime.fromisoformat(s.replace("Z", "+00:00"))

# the export only commits after it runs, so git's commit time is when the number went public
KO = {t: iso(k) for t, k in local("data/kickoffs_2026.json", HERE)[W].items()}
_done = {t: k for t, k in KO.items() if k + dt.timedelta(hours=5) < dt.datetime.now(dt.timezone.utc)}
if len(_done) < len(KO): say(f"!! PARTIAL: {len(KO) - len(_done)} teams have not finished their game and are left out")
KO = _done
if not KO: sys.exit("no finished games in this week yet")
STATS, SNAPS, DST, KICK = (local(f"data/{f}.js") for f in ("weekly_stats_active", "snap_counts", "dst_weekly", "kicker_weekly"))
rows26 = lambda d, n: ((d.get(n) or {}).get("seasons") or {}).get("2026") or []
hist, act = {}, {}
for n in STATS:
    for x in rows26(STATS, n):
        hist.setdefault(norm(n), {})[x["wk"]] = x
for n, d in KICK.items():
    for x in d.get("2026") or []: hist.setdefault("k|" + norm(n), {})[x["wk"]] = x
for t, d in DST.items():
    for x in d.get("2026") or []: hist.setdefault("dst|" + t, {})[x["wk"]] = x
snaps = {norm(n): {int(w): v for w, v in ((d.get("2026") or {}).get("w") or {}).items()} for n, d in SNAPS.items()}
key = lambda n, pos, tm: "dst|" + tm if pos == "DST" else ("k|" if pos == "K" else "") + norm(n)
actual = lambda k: (hist.get(k) or {}).get(WK, {}).get("fpts")
def played(n, pos):
    if pos == "K": return actual("k|" + n) is not None
    if (snaps.get(n) or {}).get(WK, 0) > 0: return True
    x = (hist.get(n) or {}).get(WK)
    return bool(x and (x.get("fpts") or any(x.get(k) for k in ("ra", "tgt", "pa", "rec"))))
DSTNAME = {"Cardinals":"ARI","Falcons":"ATL","Ravens":"BAL","Bills":"BUF","Panthers":"CAR","Bears":"CHI","Bengals":"CIN","Browns":"CLE","Cowboys":"DAL","Broncos":"DEN","Lions":"DET","Packers":"GB","Texans":"HOU","Colts":"IND","Jaguars":"JAX","Chiefs":"KC","Chargers":"LAC","Rams":"LAR","Raiders":"LV","Dolphins":"MIA","Vikings":"MIN","Patriots":"NE","Saints":"NO","Giants":"NYG","Jets":"NYJ","Eagles":"PHI","Steelers":"PIT","Seahawks":"SEA","49ers":"SF","Buccaneers":"TB","Titans":"TEN","Commanders":"WAS"}
def consensus(d):
    o = {}
    if not d or d.get("week") != WK: return o
    for n, v in d["players"].items():
        x = v.get("h") if v.get("h") is not None else (v.get("f") or [None])[0]
        if x is None: continue
        if n.endswith("D/ST"): o["dst|" + DSTNAME.get(n.split()[-2], "?")] = x
        else: o[norm(n)] = x
    return o

# positions: the lock file, then our stats file, then kickers / DST
snapf = os.path.join(HERE, "data", "snapshots", f"simlab_snapshot_w{WK}.json")
LOCK = {}
if os.path.exists(snapf):
    for p in json.load(open(snapf, encoding="utf-8"))["players"]:
        if p["tm"] in KO and iso(p["lockedAt"]) <= KO[p["tm"]]: LOCK[key(p["name"], p["pos"], p["tm"])] = p
POS = {norm(n): d.get("pos") for n, d in STATS.items()}
KN = {norm(n) for n in KICK} | {k[2:] for k in LOCK if k.startswith("k|")}

rows, uses, stale = [], collections.Counter(), []
for tm, ko in sorted(KO.items()):
    sp, c = before("data/sim_proj_2026.json", ko)
    if not sp or W not in sp["weeks"]: say(f"!! no pre-kickoff projection found for {tm}"); continue
    age = (ko - iso(sp["updated"])).total_seconds() / 3600; uses[c[:8]] += 1
    if age > 4: stale.append(f"{tm} {age:.0f} h")
    cons = consensus(before("data/weekly_projections.json", ko)[0]); wx = ((before("data/weather_2026.js", ko)[0] or {}).get("weeks") or {}).get(W) or {}
    g = next((x for x in wx.values() if tm in (x.get("home"), x.get("away"))), {})
    for n, v in sp["weeks"][W].items():
        dst = n.startswith("DST_")
        if (n[4:] if dst else sp["teamOf"].get(n)) != tm: continue
        nn = norm(n); pos = "DST" if dst else "K" if nn in KN and POS.get(nn) not in SKILL else POS.get(nn) or (LOCK.get(nn) or {}).get("pos")
        if pos not in TOP: continue
        k = key(n, pos, tm); L = LOCK.get(k) or {}; inj = sp["inj"].get(n) or {}
        rows.append(dict(name=n, key=k, pos=pos, tm=tm, proj=float(v[0]), act=actual(k), played=actual(k) is not None if dst else played(nn, pos), cons=cons.get("dst|" + tm if dst else nn),
                         p10=L.get("p10"), p90=L.get("p90"), opp=L.get("opp"), src=inj.get("src"), indoor=g.get("indoor"), wind=g.get("wind"), temp=g.get("temp"), commit=c[:8]))
D = pd.DataFrame(rows).drop_duplicates("key")
D["act"] = pd.to_numeric(D.act); D.loc[D.played & D.act.isna(), "act"] = 0.0
for c in ("cons", "p10", "p90", "wind", "temp"): D[c] = pd.to_numeric(D[c])
noStats = sorted(t for t in KO if not any(x.get(WK, {}).get("tm") == t for k, x in hist.items() if "|" not in k))
noSnap = not any(WK in s for s in snaps.values())
say(f"WEEK {WK} GRADES - half PPR, each team graded on our last published number before its own kickoff")
say(f"{len(KO)} teams, {len(uses)} different exports used. Built {dt.datetime.now():%Y-%m-%d %H:%M}.")
if stale: say("Last export more than 4 h before kickoff: " + ", ".join(stale))
if noStats: say("!! NO PLAYER STATS YET for: " + ", ".join(noStats))
if noSnap: say("!! Snap counts for this week have not landed - play / did not play uses the box score only")
if not LOCK: say("!! No pre-game lock file for this week - range coverage cannot be graded")

rk = lambda s: s.rank(ascending=False, method="min")
D["r_us"] = D.groupby("pos").proj.transform(rk); D["r_c"] = D.groupby("pos").cons.transform(rk); D["r_act"] = D[D.played].groupby("pos").act.transform(rk)
D["pool"] = [(u <= TOP[p] and x > 0) or (c == c and c <= TOP[p]) for u, c, p, x in zip(D.r_us, D.r_c, D.pos, D.proj)]
P = D[D.pool & D.played].copy(); P["e"] = P.proj - P.act; P["ec"] = P.cons - P.act
rho = lambda a, b: a.rank().corr(b.rank()) if len(a) > 4 else np.nan
f = lambda x, s="5.2f": "   - " if x is None or x != x else format(x, s)
def line(lab, d):
    c = d.dropna(subset=["cons"]); b = d.dropna(subset=["p10", "p90"]); b = b[b.proj > 0]
    say(f"  {lab:4s} {len(d):3d}  {f(d.e.abs().mean())}  {f(d.e.mean(), '+5.2f')}  {f(rho(d.proj, d.act))}   | {len(c):3d}  {f(c.e.abs().mean())} vs {f(c.ec.abs().mean())}   {f(rho(c.proj, c.act))} vs {f(rho(c.cons, c.act))}   | "
        + (f"{100 * ((b.act >= b.p10) & (b.act <= b.p90)).mean():3.0f}%  {100 * (b.act < b.p10).mean():3.0f}%  {100 * (b.act > b.p90).mean():3.0f}%  (n {len(b)})" if len(b) else "-"))
say("\n1. BY POSITION  (bias + = we were too high; order 1.0 = perfect, 0 = no skill)")
say("  pool = top " + ", ".join(f"{p} {n}" for p, n in TOP.items()) + " by us or consensus, only players who played")
say("         n   miss   bias  order   |  same players, us vs consensus:  miss / order       | in range  below  above (target 80 / 10 / 10)")
for p in TOP: line(p, P[P.pos == p])
S = P[P.pos.isin(SKILL)]; line("ALL4", S)
c = S.dropna(subset=["cons"])
if len(c) > 20:
    d = (c.e.abs() - c.ec.abs()).values; r = np.random.default_rng(1).choice(d, (BOOT, len(d))).mean(1)
    say(f"  Skill players vs consensus: {d.mean():+.2f} points of miss per player (minus = we are closer), likely between {np.quantile(r, .05):+.2f} and {np.quantile(r, .95):+.2f}")
t = D[D.pool & ~D.played & (D.proj > 0)]
say(f"  Projected but did not play: {len(t)}" + (" - " + ", ".join(f"{a.name_} {a.proj:g}" for a in t.rename(columns={'name': 'name_'}).sort_values('proj', ascending=False).head(12).itertuples()) if len(t) else ""))

# ---- play chances at three moments
say("\n2. PLAY CHANCES  (injury-list players; Brier = average squared miss of the chance, 0 is perfect, always saying 50% = .25)")
HOR = [("4 days before", 96), ("Fri evening / 40 h before", 40), ("last export", 0)]; pc = []
for lab, h in HOR:
    for tm, ko in KO.items():
        sp, _ = before("data/sim_proj_2026.json", ko - dt.timedelta(hours=h))
        if not sp or sp.get("currentWeek") != WK: continue
        for n, i in sp["inj"].items():
            nn = norm(n)
            if sp["teamOf"].get(n) != tm or not (i.get("f", 99) <= WK <= i.get("t", 0)) or (POS.get(nn) not in SKILL and nn not in KN): continue
            pr = i.get("pl") if i.get("pl") is not None else i.get("m") or 0
            pc.append(dict(h=lab, name=n, p=float(pr), src=i.get("src") or "", y=int(played(nn, "K" if nn in KN and POS.get(nn) not in SKILL else "S")), sq=i.get("sq", ""), gs=i.get("gs", "")))
C = pd.DataFrame(pc)
if len(C):
    season = C.src.str.contains("season|dx-|override|sus") | ((C.p == 0) & C.src.isin(["ir", "ir-closed", "news"]))
    for lab, _ in HOR:
        x = C[(C.h == lab)]; o = x[~season[x.index]]; u = o[(o.p > .02) & (o.p < .98)]
        if not len(x): say(f"  {lab}: no export of this week that early"); continue
        say(f"  {lab}: {len(o)} players with a live question (long-term IR / season-out left out), Brier {((o.p - o.y) ** 2).mean():.3f}; "
            + (f"the {len(u)} in between: Brier {((u.p - u.y) ** 2).mean():.3f}, said {100 * u.p.mean():.0f}%, played {100 * u.y.mean():.0f}%" if len(u) else "nobody in between"))
        for lo, hi in ((-1, .02), (.02, .25), (.25, .5), (.5, .75), (.75, 1.01)):
            b = o[(o.p > lo) & (o.p <= hi)]
            if len(b): say(f"      said {max(0, lo) * 100:3.0f}-{min(1, hi) * 100:3.0f}%: {len(b):3d} players, average said {100 * b.p.mean():3.0f}%, played {100 * b.y.mean():3.0f}%")
    x = C[season & (C.y == 1)].drop_duplicates("name"); say("  Counted as out long-term but played: " + (", ".join(x.name) if len(x) else "none"))
    z = C[(C.h == HOR[-1][0]) & ~season].assign(d=lambda q: (q.p - q.y).abs()).sort_values("d", ascending=False)
    say("  Worst calls at the last export: " + ", ".join(f"{a[1]} (said {100 * a[2]:.0f}%, {'played' if a[4] else 'sat'}, {a[3]})" for a in z[z.d >= .5].head(8).itertuples(index=False)) if len(z[z.d >= .5]) else "  No call off by 50+ points at the last export")
    say("\n3. PRACTICE-REPORT MODEL  (live since 12-16; compared with the old flat rule, 75% for everyone in this group)")
    for lab, _ in HOR:
        x = C[(C.h == lab) & C.src.eq("prac-model")]; q = C[(C.h == lab) & C.src.str.match("q-")]
        if len(x): say(f"  {lab}: n {len(x)}, model Brier {((x.p - x.y) ** 2).mean():.3f} vs flat 75% {((.75 - x.y) ** 2).mean():.3f}; said {100 * x.p.mean():.0f}%, played {100 * x.y.mean():.0f}%")
        if len(q): say(f"  {lab}: older Questionable rule n {len(q)}, Brier {((q.p - q.y) ** 2).mean():.3f}; said {100 * q.p.mean():.0f}%, played {100 * q.y.mean():.0f}%")
        if not len(x) and not len(q): say(f"  {lab}: no players")

say("\n4. KICKERS AND D/ST")
K = D[(D.pos == "K") & (D.proj > 0)]
dup = [t for t, n in K.tm.value_counts().items() if n > 1]
say(f"  Starter-only rule (12-16): {len(K)} kickers on the board, teams with two: {', '.join(dup) or 'none'}; on the board with no kick (benched, out, or his team never kicked): {', '.join(K[~K.played].name) or 'none'}")
miss = [k for k, x in hist.items() if k.startswith("k|") and WK in x and k not in set(K.key)]
say(f"  Kicked but not on our board: {', '.join(k[2:].title() for k in miss) or 'none'}")
cold = P[(P.pos == "K") & (P.temp <= 32) & (P.indoor == False)]
if len(cold): say(f"  Cold cut (x0.92 at 32F or colder): {len(cold)} kickers, miss {cold.e.abs().mean():.2f} with the cut vs {(cold.proj / .92 - cold.act).abs().mean():.2f} without; bias {cold.e.mean():+.2f}" + ("" if WK >= 15 else "  (week before the cut shipped: numbers had no cut, so read 'with' as 'as published')"))
else: say("  Cold cut: no outdoor kicker at 32F or colder")
for p in ("K", "DST"):
    x = P[P.pos == p]; h = x.sort_values("proj", ascending=False).head(12)
    say(f"  {p}: our top 12 averaged {h.act.mean():.1f}, the rest {x.drop(h.index).act.mean():.1f}; " + (f"consensus top 12 averaged {x.sort_values('cons', ascending=False).head(12).act.mean():.1f}" if x.cons.notna().sum() > 12 else "no consensus"))

say("\n5. WEATHER  (forecast in the last pull before kickoff; actual minus projected, + = beat us)")
G = {"windy 15+ mph": (P.wind >= 15) & (P.indoor == False), "cold 32F or less, not windy": (P.temp <= 32) & ~(P.wind >= 15) & (P.indoor == False),
     "other outdoor": (P.indoor == False) & P.temp.notna() & ~(P.temp <= 32) & ~(P.wind >= 15), "indoor": P.indoor == True, "no forecast": P.indoor.isna() | ((P.indoor == False) & P.temp.isna())}
for lab, m in G.items():
    x = P[m]
    if len(x): say(f"  {lab:28s} teams {x.tm.nunique():2d} | " + " | ".join(f"{q} {-x[x.pos.isin(s)].e.mean():+.1f} (n {x.pos.isin(s).sum()})" for q, s in (("QB", ["QB"]), ("WR/TE", ["WR", "TE"]), ("RB", ["RB"]), ("K", ["K"])) if x.pos.isin(s).any()))

# ---- misses
now = local("data/sim_proj_2026.json")["inj"]; nowi = {norm(n): v for n, v in now.items()}
def why(r):
    H = hist.get(r.key) or {}; a = H.get(WK) or {}; pre = [H[w] for w in sorted(H) if w < WK][-6:]; nn = r.key; out = []
    if r.pos == "DST": return f"{a.get('sck', 0):g} sacks, {a.get('itc', 0) + a.get('fr', 0):g} takeaways, {a.get('td', 0)} TD, {a.get('pa', '?')} allowed"
    if r.pos == "K": return f"{a.get('fgm', 0)}/{a.get('fga', 0)} FG, {a.get('xpm', 0)} XP"
    sn = snaps.get(nn) or {}; ps = [sn[w] for w in sorted(sn) if w < WK and sn[w] > 0][-6:]
    if WK in sn and ps and sn[WK] < .6 * np.mean(ps): out.append(f"{'left early or lost his role' if np.mean(ps) >= 40 else 'small role'}: {sn[WK]:.0f}% of snaps vs {np.mean(ps):.0f}% usual" + (f" (now listed: {nowi[nn].get('g')})" if nn in nowi and nowi[nn].get("g") else ""))
    elif WK in sn and ps and sn[WK] > 1.4 * np.mean(ps): out.append(f"bigger role: {sn[WK]:.0f}% of snaps vs {np.mean(ps):.0f}% usual")
    td = lambda x: 4 * (x.get("ptd") or 0) + 6 * ((x.get("rtd") or 0) + (x.get("rctd") or 0)); op = lambda x: (x.get("pa") or 0) * .45 + (x.get("ra") or 0) + (x.get("tgt") or 0)
    if pre:
        mt, mo = np.mean([td(x) for x in pre]), np.mean([op(x) for x in pre]); base = np.sum([x["fpts"] - td(x) for x in pre]) / max(1, np.sum([op(x) for x in pre]))
        part = {"TD": td(a) - mt, "VOL": (op(a) - mo) * base}; part["EFF"] = (a.get("fpts") or 0) - td(a) - op(a) * base; sg = np.sign(r.act - r.proj)
        n = (a.get("ptd") or 0) + (a.get("rtd") or 0) + (a.get("rctd") or 0); o = f"{(a.get('tgt') or 0):g} targets, {(a.get('ra') or 0):g} carries" if r.pos != "QB" else f"{(a.get('pa') or 0):g} throws, {(a.get('ra') or 0):g} runs"
        txt = {"TD": f"touchdowns: {n:g} TD, {part['TD']:+.0f} pts vs his usual", "VOL": f"{'more' if part['VOL'] > 0 else 'less'} work: {o} ({part['VOL']:+.0f} pts)", "EFF": f"yards + catches per chance ({part['EFF']:+.0f} pts on {o})"}
        out += [txt[k] for k, v in sorted(part.items(), key=lambda z: -z[1] * sg) if v * sg >= 2.5][:2]
    else: out.append("no earlier 2026 games to compare with")
    return "; ".join(out) or "our number was off his own recent level"
P["why"] = [why(r) for r in P.itertuples()]
say("\n6. BIGGEST MISSES")
for lab, x in (("We were too LOW", P.sort_values("e").head(10)), ("We were too HIGH", P.sort_values("e", ascending=False).head(10))):
    say(f"  {lab}")
    for r in x.itertuples(): say(f"    {r.name:23s} {r.pos:3s} {r.tm:3s} projected {r.proj:4.1f}" + (f" (consensus {r.cons:.1f})" if r.cons == r.cons else "") + f", scored {r.act:4.1f} - {r.why}")
say("\nOne week is a small sample: use it to spot bugs, not to change the model.")
os.makedirs(OUT, exist_ok=True)
open(os.path.join(OUT, f"w{WK}.txt"), "w", encoding="utf-8").write(buf.getvalue())
D.drop(columns=["pool"]).to_json(os.path.join(OUT, f"w{WK}.json"), orient="records"); print("saved", os.path.join(OUT, f"w{WK}.txt"))
