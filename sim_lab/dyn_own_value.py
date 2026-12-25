"""MFF VALUE without any other site's number in it (Jack 2026-12-24: "I dont want to use any other site in our model"; KTC only "for our model to predict value").
build_dynasty_sim.py calls add(out) right after the new dynasty models are mixed in.  Every player gets
  o = {scoring key: minus the log of the rank our value model expects}      the site mixes it with the dynasty sim rank (meta.own.w = share of the sim)
rookie picks get the average rank such a pick had in the Decembers of other drafts.  The model learned from old KTC lists (up to August 2026, frozen in live/own_teach_*.pkl);
no list of this season is read.  Tests: preseason2027/best2027/dynasty/README.md.
OFF: a file named OWN_OFF in preseason2027/best2027/dynasty/live: the site then goes back to the KTC mix by itself."""
import json, math, os, re, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); B = os.path.join(HERE, 'preseason2027', 'best2027'); Y = os.path.join(B, 'dynasty'); LIVE = os.path.join(Y, 'live')
SHARE = .35; SCALE = (120., .6)      # value = 9999 x exp(-((rank - best rank) / 120) ^ .6): our own fixed scale, same 0 to 9,999 look as before


def add(out, force=False):
    m = out['meta']; P = out['players']
    if os.path.exists(os.path.join(LIVE, 'OWN_OFF')) and not force: print('MFF VALUE without KTC: switched off'); return False
    nv = json.load(open(os.path.join(LIVE, 'new_values.json'), encoding='utf-8'))
    if nv['season'] != m['valuationYear'] + 1: raise RuntimeError(f"the value model is made for {nv['season']}, the sim stands in {m['valuationYear']}")
    E = dict(os.environ, MFF_RAW=os.path.join(B, 'work', 'raw'), MFF_WORK=os.path.join(B, 'work', 'weekly', 'new'), MFF_CUT=str(nv['through']), PYTHONUTF8='1', PYTHONPATH=os.pathsep.join([os.path.join(B, 'code'), HERE]))
    with tempfile.TemporaryDirectory() as d:
        a, b = os.path.join(d, 'in.json'), os.path.join(d, 'out.json')
        json.dump(dict(season=nv['season'], players={k: dict(n=e['n'], pos=e['pos'], v={vk: v[0] for vk, v in e['v'].items()}) for k, e in P.items() if e['pos'] != 'PICK'}), open(a, 'w', encoding='utf-8'))
        r = subprocess.run([sys.executable, '-W', 'ignore', os.path.join(Y, 'code', 'own_value.py'), a, b], cwd=os.path.join(Y, 'code'), env=E, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=900)
        if r.returncode: raise RuntimeError('value model: ' + ((r.stderr or r.stdout).strip().splitlines() or ['no message'])[-1][-300:])
        O = json.load(open(b, encoding='utf-8'))
    for k, o in O.items(): P[k]['o'] = {vk: round(x, 3) for vk, x in o.items()}
    K = json.load(open(os.path.join(LIVE, 'own_picks.json')))
    for e in P.values():
        if e['pos'] != 'PICK': continue
        y, s = re.match(r'^(\d{4}) (.+)$', e['n']).groups(); s = s if ' ' in s else 'Mid ' + s; ahead = int(y) - nv['season']; e['o'] = {}
        for vk in e['v']:
            t = K[vk.split('_')[0]]; g = lambda a: t[f'{a}|{s}']
            e['o'][vk] = round(-(g(ahead) if ahead <= 2 else g(2) + (ahead - 2) * (g(2) - g(1))), 3)
    n = sum('o' in e for e in P.values()); assert n >= .98 * len(P), f'only {n} of {len(P)} got a value'
    m['own'] = dict(w=SHARE, a=SCALE[0], b=SCALE[1], through=nv['through'], n=n); print(f"MFF VALUE without KTC: {m['own']} | {r.stdout.strip().splitlines()[0]}"); return True
