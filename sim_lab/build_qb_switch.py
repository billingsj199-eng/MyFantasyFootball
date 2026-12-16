#!/usr/bin/env python3
"""
QB IN/OUT TOTAL SPLIT for the private Sim Lab switches (2026-12-16). Writes data/sim_qb_switch.js:

  window.SIM_QB_SWITCH = {built, week, D: {"<QB name as in the engine>": {d, p, team, next, gap}}}

  d = points the team's implied total falls if he sits = 1.9 + 11.9 x gap, kept between 1 and 6.
      gap = his EPA per dropback minus the next man's: this season before the current week + 60% of the last two
      seasons, pulled toward -0.10 with 200 dropbacks (a man with no dropbacks = -0.10).
  p = his play chance this week in the injury layer (1 = healthy).
  total with him in  = line + (1 - p) x d        total with him out = line - p x d
One row per team: the first quarterback in line who is not ruled out this week. A ruled-out / IR quarterback has no
row (the line already knows). Test: _tmp/injury_lift_1216/split.py, 432 starter-out games 2013-25, held out by season:
teammates' miss 4.364 -> 4.269 (13/13), squared error 34.69 -> 34.18 (10/13).

Read-only on everything else. Usage: python build_qb_switch.py [--week N]
"""
import datetime, json, os, re, shutil, subprocess, sys
import pandas as pd
HERE = os.path.dirname(os.path.abspath(__file__))
PBP = r"E:\MyFantasyFootball\pbp_cache"
OUT = os.path.join(HERE, "data", "sim_qb_switch.js")
SEASON, BASE, SLOPE, LO, HI = 2026, 1.9, 11.9, 1.0, 6.0
PRIOR_W, PULL_N, PULL_TO, MIN_PLAY = 0.6, 200.0, -0.10, 0.01

# quarterbacks per team in line order with this week's play chance; same ordering as dump_team_state.js
JS = r"""
const fs=require('fs'),path=require('path'),vm=require('vm');const HERE=process.argv[2],cur=+process.argv[3];
global.window=global;const log=console.log;console.log=()=>{};console.warn=()=>{};
const src=fs.readFileSync(path.join(HERE,'export_site_proj.js'),'utf8');
const files=eval(src.match(/\[\s*'data\/mike_clay_projections\.js'[\s\S]*?'engine\.js'\s*\]/)[0]);
files.forEach(f=>vm.runInThisContext(fs.readFileSync(path.join(HERE,f),'utf8'),{filename:f}));
const E=global.SimEngine,S=E.buildSchedule(),P=E.buildPlayers(S);E.applyInSeasonInjuries(P,cur,{active:true});
const norm=s=>String(s||'').toLowerCase().replace(/[.']/g,'').replace(/-/g,' ').replace(/\b(jr|sr|ii|iii|iv|v)\b/g,'').replace(/\s+/g,' ').trim();
const idx=T=>{const o={};Object.keys(T||{}).forEach(t=>(T[t].QB||[]).forEach((n,i)=>{const k=E.normTeam(t)+'|'+norm(n);if(o[k]==null)o[k]=i;}));return o;};
const D=global.SIM_DEPTH_2026,live=idx(D&&D.teams);let open={};
try{open=idx(JSON.parse(fs.readFileSync(path.join(HERE,'_dyn_cache','depth_chart_2026_open.json'),'utf8')).teams);}catch(e){}
const out={};P.list.filter(p=>p.pos==='QB'&&!p.isDST).forEach(p=>{const k=p.tm+'|'+p.norm;(out[p.tm]=out[p.tm]||[]).push({name:p.name,dr:live[k]==null?99:live[k],op:open[k]==null?99:open[k],
  play:S.byTeam[p.tm]&&S.byTeam[p.tm][cur]?Math.max(0,Math.min(1,E.injPlay(p,cur))):null,win:p.qbWindow&&E.weeklyProjection(p,cur,E.PRESETS.half,S)?1:0});});
Object.values(out).forEach(L=>{L.forEach(p=>{p.key=p.dr;if(p.dr<99&&p.op<99&&p.play!=null&&p.play<.5)L.forEach(o=>{if(o!==p&&o.dr<p.dr&&o.op>p.op)p.key=Math.min(p.key,o.dr-.5);});});
  L.sort((a,b)=>(b.win-a.win)||(a.key-b.key)||(a.op-b.op));});
log(JSON.stringify(out));
"""

def nrm(s):
    s = re.sub(r"[.']", "", str(s).lower()).replace("-", " ")
    return re.sub(r"\s+", " ", re.sub(r"\b(jr|sr|ii|iii|iv|v)\b", "", s)).strip()

def epa(week):
    """{gsis id: (EPA sum, dropbacks)}, weighted"""
    tot = {}
    for y in (SEASON - 2, SEASON - 1, SEASON):
        d = pd.read_csv(os.path.join(PBP, f"play_by_play_{y}.csv.gz"), low_memory=False,
                        usecols=["season_type", "week", "qb_dropback", "qb_epa", "passer_player_id", "rusher_player_id"])
        d = d[(d.season_type == "REG") & (d.qb_dropback == 1) & d.qb_epa.notna()]
        if y == SEASON: d = d[d.week < week]
        w = 1.0 if y == SEASON else PRIOR_W
        for q, r in d.groupby(d.passer_player_id.fillna(d.rusher_player_id)).qb_epa.agg(["sum", "size"]).iterrows():
            a = tot.get(q, (0.0, 0.0)); tot[q] = (a[0] + w * r["sum"], a[1] + w * r["size"])
    return tot

def build(week=None, quiet=False):
    if week is None:
        import build_own_totals as own
        week = own._context(datetime.datetime.now(datetime.timezone.utc))[3]
    node = shutil.which("node") or "E:/node/node.exe"
    r = subprocess.run([node, "-", HERE, str(week)], input=JS, capture_output=True, text=True, encoding="utf-8", cwd=HERE, timeout=300)
    if r.returncode or not r.stdout.strip(): raise RuntimeError("engine helper failed: " + r.stderr[-400:])
    rooms = json.loads(r.stdout.strip().splitlines()[-1])
    pl = pd.read_csv(os.path.join(PBP, "players.csv"), low_memory=False); pl = pl[(pl.position == "QB") & pl.gsis_id.notna()].sort_values("last_season")
    ids = {nrm(n): g for n, g in zip(pl.display_name, pl.gsis_id)}          # latest season wins on a shared name
    tot = epa(week); last = {}
    for n, g in ids.items():
        if g in tot: last.setdefault(n.split(" ", 1)[-1], []).append((n.split(" ", 1)[0], g))
    def gid(n):
        """his id; a nickname (Cameron / Cam Ward) falls back to the one quarterback with that last name and a matching first name"""
        k = nrm(n); g = ids.get(k)
        if g in tot: return g
        f, _, l = k.partition(" "); c = [i for a, i in last.get(l, []) if a.startswith(f) or f.startswith(a)]
        return c[0] if len(c) == 1 else g
    def val(n):
        s, k = tot.get(gid(n), (0.0, 0.0)); return (s + PULL_TO * PULL_N) / (k + PULL_N), k
    D, info = {}, []
    for tm, L in sorted(rooms.items()):
        L = [q for q in L if q["play"] is not None and (q["key"] < 99 or q["win"])]
        st = next((i for i, q in enumerate(L) if q["play"] >= MIN_PLAY), None)
        if st is None: continue
        s = L[st]; rest = L[st + 1:]; nx = next((q for q in rest if q["play"] >= 0.5), None)
        a, na = val(s["name"]); b, nb = val(nx["name"]) if nx else (PULL_TO, 0)
        gap = a - b; d = min(HI, max(LO, BASE + SLOPE * gap))
        D[s["name"]] = {"d": round(d, 2), "p": round(s["play"], 3), "team": tm, "next": nx["name"] if nx else None, "gap": round(gap, 3)}
        info.append((tm, s["name"], s["play"], a, na, nx["name"] if nx else "(nobody listed)", b, nb, gap, d))
    if len(D) < 20: raise RuntimeError(f"only {len(D)} teams built - last file kept")
    pay = {"built": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%MZ"), "week": week, "D": D}
    tmp = OUT + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        f.write("// AUTO-GENERATED by build_qb_switch.py - points the team total falls if the starter sits (d) and his play chance now (p)\n")
        f.write("window.SIM_QB_SWITCH = " + json.dumps(pay, separators=(",", ":")) + ";\n")
    os.replace(tmp, OUT)
    if not quiet:
        for t, n, p, a, na, m, b, nb, g, d in info: print(f"{t:4s}{n:24s} p {p:.2f}  epa {a:+.3f} ({na:4.0f})  next {m:22s} {b:+.3f} ({nb:4.0f})  gap {g:+.3f}  d {d:.2f}")
    none = [i[1] for i in info if i[4] == 0]
    if none: print("  WARN no dropbacks found for starter(s): " + ", ".join(none))
    print(f"QB switch: week {week}, {len(D)} starters -> {os.path.basename(OUT)}")
    return pay

if __name__ == "__main__":
    build(int(sys.argv[sys.argv.index("--week") + 1]) if "--week" in sys.argv else None)
