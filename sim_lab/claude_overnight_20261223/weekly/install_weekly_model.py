#!/usr/bin/env python3
"""
Turns on the new weekly model inside the Sim Lab: every eligible QB, RB, WR and TE projection becomes
half current engine, half new model. It replaces the 25% lean toward Sleeper for those players.

  python install_weekly_model.py --check     show what would change, change nothing
  python install_weekly_model.py --install   back up the files, then switch it on
  python install_weekly_model.py --undo      put the backed-up files back

Quick off switch without undoing: set window.SIM_OWN_MODEL = false.
If data/sim_own_weekly.js is missing, over 8 days old or has no row for the player and week, the engine
does exactly what it does today (including the Sleeper lean).
"""
import sys, os, shutil, difflib, datetime, glob
HERE = os.path.dirname(os.path.abspath(__file__))
LAB = os.environ.get("SIM_LAB") or os.path.abspath(os.path.join(HERE, "..", ".."))
BK = os.path.join(HERE, "backup")

OWN = '''  // OWN MULTI-SEASON WEEKLY MODEL (2026-12-23): trained on 2013-26 games, walk-forward. 50/50 with this engine
  // on 13 locked 2026 weeks cut the average miss from 5.25 to 5.20 (better in 10) and beat the 25% Sleeper lean.
  // Feed: data/sim_own_weekly.js, points if active. Kill switch: window.SIM_OWN_MODEL = false.
  function ownWeekly(p, wk, sc, wp) {
    if (!_inj || _inj.week !== wk || _ncPass || _peckPass || _qbfPass ||
        typeof window === 'undefined' || window.SIM_OWN_MODEL === false ||
        window.SIM_USE_JS_MEAN === false || window.SIM_BASE_BLEND === false || window.SIM_PROP_ANCHOR === false ||
        !/^(QB|RB|WR|TE)$/.test(p.pos) || (_inj.forceIn && _inj.forceIn[p.name])) return false;
    var format = sc === PRESETS.half ? 0 : sc === PRESETS.ppr ? 1 : sc === PRESETS.std ? 2 : -1;
    var feed = window.SIM_OWN_WEEKLY, rows = feed && feed.season === SEASON && feed.weeks && feed.weeks[wk];
    if (format < 0 || !rows) return false;
    var now = +window.SIM_NOW_MS || Date.now(), at = Date.parse(feed.updated);
    var kick = window.SIM_KICKOFFS_2026 && window.SIM_KICKOFFS_2026[wk];
    if (!(now-at <= 8*86400000) || (kick && now >= Date.parse(kick[p.tm]))) return false;
    var row = rows[p.norm], chance = Math.min(1, injAdj(p,wk));
    if (!row || !(row[format] > 0) || !(chance > 0)) return false;
    // Same size gate in every format, so a change of scoring never switches the model on or off for one player.
    var half = format === 0 ? wp : baseWeeklyProjection(p,wk,PRESETS.half,schedule0);
    if (!half || !(effMean(Object.assign({},half,{own:null})) >= 2)) return false;
    wp.own = row[format]*chance;
    return true;
  }
'''.replace("PRESETS.half,schedule0", "PRESETS.half,schedule").replace("function ownWeekly(p, wk, sc, wp) {", "function ownWeekly(p, wk, sc, wp, schedule) {")

EDITS = {
  "engine.js": [
    ("  // The same fresh feed used for availability has separate point totals per scoring format.\n",
     OWN + "  // The same fresh feed used for availability has separate point totals per scoring format.\n"),
    ("    if (wp) weeklyReference(p, wk, sc, wp, schedule);\n",
     "    if (wp && !ownWeekly(p, wk, sc, wp, schedule)) weeklyReference(p, wk, sc, wp, schedule);\n"),
    ("    if (wkProj.reference > 0 && value > 0 && wkProj.referenceHalf >= 3) {\n",
     "    if (wkProj.own > 0 && value > 0) {\n"
     "      var c0 = wkProj.weekContext;   // short-term corrections belong to the engine half; the new model has its own\n"
     "      if (c0) value = Math.max(0,value + (c0.kind === 'rbWind' ? c0.noRef : c0.delta));\n"
     "      return .5*value + .5*wkProj.own;\n"
     "    }\n"
     "    if (wkProj.reference > 0 && value > 0 && wkProj.referenceHalf >= 3) {\n"),
  ],
  "app.js": [
    ("    var noReference = wp.reference ? E.effMean(Object.assign({},wp,{weekContext:null,reference:null})) : noContext;\n",
     "    var noReference = (wp.reference || wp.own) ? E.effMean(Object.assign({},wp,{weekContext:null,reference:null,own:null})) : noContext;\n"),
    ("    if (wp.reference) push('reference', noContext-noReference,",
     "    if (wp.own) push('ownModel', noContext-noReference, 'New weekly model (' + ntF(wp.own, 1) + ', half weight)', 'Second opinion from a model trained on every game since 2013');\n"
     "    else if (wp.reference) push('reference', noContext-noReference,"),
  ],
  "test_week_context.cjs": [("global.window=global;\n", "global.window=global;\nglobal.SIM_OWN_MODEL=false;   // this test checks the engine half on its own\n")],
  "test_week_range.cjs": [("global.window=global;\n", "global.window=global;\nglobal.SIM_OWN_MODEL=false;\n")],
  "export_site_proj.js": [("  'engine.js'\n", "  'data/sim_own_weekly.js',\n  'engine.js'\n")],
  "index.html": [('<script src="engine.js', '<script src="data/sim_own_weekly.js"></script>\n<script src="engine.js')],
}

def patched(name):
    path = os.path.join(LAB, name)
    raw = open(path, encoding="utf-8", newline="").read()
    crlf = "\r\n" in raw
    text = raw.replace("\r\n", "\n")
    if any(k in text for k in ("SIM_OWN_WEEKLY", "sim_own_weekly", "SIM_OWN_MODEL", "wp.own)")):
        return raw, raw, "already on"
    new = text
    for old, rep in EDITS[name]:
        if new.count(old) != 1:
            return raw, None, f"expected exactly one match, found {new.count(old)}: {old.strip()[:70]}"
        new = new.replace(old, rep)
    return raw, (new.replace("\n", "\r\n") if crlf else new), "ready"

def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else "--check"
    if mode == "--undo":
        sets = sorted(glob.glob(os.path.join(BK, "*")))
        if not sets: sys.exit("No backup found. Nothing changed.")
        for f in os.listdir(sets[-1]): shutil.copy2(os.path.join(sets[-1], f), os.path.join(LAB, f)); print("restored", f)
        feed = os.path.join(LAB, "data", "sim_own_weekly.js")
        print("The model file stays in data/ and is no longer read." if os.path.exists(feed) else ""); return
    out = {n: patched(n) for n in EDITS}
    for n, (raw, new, note) in out.items():
        print(f"{n}: {note}")
        if new is not None and new != raw and mode == "--check":
            d = difflib.unified_diff(raw.splitlines(), new.splitlines(), n, n + " (new)", lineterm="", n=1)
            print("\n".join(x[:200] for x in d))
    if any(new is None for _, new, _ in out.values()): sys.exit("The engine has changed since this was written. Nothing was changed.")
    if mode != "--install": print("\nCheck only. Nothing was changed."); return
    if all(new == raw for raw, new, _ in out.values()): print("Already installed; refreshing the model file only.")
    else:
        b = os.path.join(BK, datetime.datetime.now().strftime("%Y%m%d_%H%M%S")); os.makedirs(b)
        for n in EDITS: shutil.copy2(os.path.join(LAB, n), os.path.join(b, n))
        for n, (raw, new, _) in out.items(): open(os.path.join(LAB, n), "w", encoding="utf-8", newline="").write(new)
        print("backed up to", b)
    shutil.copy2(os.path.join(HERE, "sim_own_weekly.js"), os.path.join(LAB, "data", "sim_own_weekly.js")); print("New weekly model is on.")
if __name__ == "__main__": main()
