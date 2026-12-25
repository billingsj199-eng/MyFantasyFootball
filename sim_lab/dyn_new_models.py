"""Mixes the 2027 build's new dynasty models into the Dynasty SIM (Jack 2026-12-24: "use everything we learned to update our dynasty sims").
build_dynasty_sim.py calls mix(out) right before it writes the site file.  Only 2027 to 2030 change; the rest of 2026, the rookie picks and players the
new models do not know stay as they were.

  how much       half today's comparables sim, half the new models
  who is ahead   inside a position: half that, half the models that forecast plain points (2027: the finished 2027 list forecast)
  older men      (quarterbacks 33+, backs 27+, receivers 28+, tight ends 30+) may rise for 2027, never for 2028 to 2030: the new models see aging too late
  the rest       men who hardly played (under 5 points a game, no early pick) get half of today's sim: in the past they scored a sixth of what it said.
                 A man the models have no data for although he played this season (Travis Hunter is filed as a cornerback) keeps his value
  point ranges   d (leagues with other lineups): the range of the man whose old value was the closest, scaled to the new value

Tested on Decembers 2013-2024 (preseason2027/best2027/dynasty/README.md).
OFF: put a file named OFF into preseason2027/best2027/dynasty/live, or delete new_values.json there: the sim is then exactly the old one."""
import json, os, datetime
HERE = os.path.dirname(os.path.abspath(__file__)); LIVE = os.path.join(HERE, 'preseason2027', 'best2027', 'dynasty', 'live')
FILE = os.path.join(LIVE, 'new_values.json'); PS = ('QB', 'RB', 'WR', 'TE'); W = .5; REST = .5; OLD = {'QB': 33, 'RB': 27, 'WR': 28, 'TE': 30}


def _pct(x):
    """average rank / n, like pandas rank(pct=True)"""
    o = sorted(range(len(x)), key=lambda i: x[i]); r = [0.] * len(x); i = 0
    while i < len(o):
        j = i
        while j + 1 < len(o) and x[o[j + 1]] == x[o[i]]: j += 1
        for q in range(i, j + 1): r[o[q]] = ((i + j) / 2 + 1) / len(x)
        i = j + 1
    return r


def _qv(q, r): return sum(max(0., x - r) for x in q) / len(q)


def _fit(q, r, want):
    """scale a range so that the site reads the wanted value out of it"""
    if want < .5: return [min(x, r) for x in q] if _qv(q, r) > 1 else q
    if max(q) <= 0: return q
    lo, hi = 0., 6.
    for _ in range(40):
        m = (lo + hi) / 2
        if _qv([x * m for x in q], r) < want: lo = m
        else: hi = m
    return [x * hi for x in q]


def repl_default(tbl, sf, te=None):
    """the 12-team replacement level the site compares with (app.js _dynReplFor gives the exact one; this is the bench line of FORMATS)"""
    from dyn_common import FORMATS
    n = FORMATS['sf' if sf else '1qb']; r = {}
    for p in PS: t = (te if p == 'TE' and te else tbl[p]); r[p] = t[min(n[p], len(t) - 1)]
    return r


def mix(out, norm, file=None, force=False):
    f = file or FILE; m = out['meta']; P = out['players']
    if os.path.exists(os.path.join(LIVE, 'OFF')) and not force: print('new dynasty models: switched off'); return False
    if not os.path.exists(f): print('new dynasty models: no file, today\'s sim stays'); return False
    N = json.load(open(f, encoding='utf-8'))
    if N['season'] != m['valuationYear'] + 1: print(f"new dynasty models: made for {N['season']}, the sim stands in {m['valuationYear']}: not used"); return False
    M = N['players']; seen = set(N['seen']); short = {}
    for k in seen:      # Kenny / Kenneth: same last name, position and first three letters, and only one such man
        a, p = k.rsplit('|', 1); a = a.split(' '); short.setdefault((a[0][:3], a[-1], p), []).append(k)
    def find(e):
        k = f"{norm(e['n'])}|{e['pos']}"
        if k in seen: return k
        a = norm(e['n']).split(' '); c = short.get((a[0][:3], a[-1], e['pos']), []); return c[0] if len(c) == 1 and len(a) > 1 and c[0] not in names else k
    names = {f"{norm(e['n'])}|{e['pos']}" for e in P.values()}; half = []; yw = m['youthW']; men = {p: [] for p in PS}
    for pk, e in P.items():
        if e['pos'] not in men: continue
        k = find(e)
        if k in M: men[e['pos']].append((pk, M[k]))
        elif k in seen or not e['g26']: half.append(pk)
    assert sum(map(len, men.values())) >= .93 * len(M), 'too few names matched'
    keys = sorted({k for e in P.values() for k in e['v']}); old = {pk: {vk: list(v) for vk, v in e['v'].items()} for pk, e in P.items()}
    for vk in keys:
        fmt, sc = vk.split('_', 1); base = sc.split('_')[0]; tep = '_tep' in sc
        for p in (('TE',) if tep else PS):
            g = [(pk, x) for pk, x in men[p] if vk in P[pk]['v']]
            for i in range(4):
                o = [old[pk][vk][5 + i] for pk, _ in g]; n = [max(0., x[('s|' if fmt == 'sf' else 'v|') + base][i] + (x['more|' + sc][i] if tep else 0.)) for _, x in g]; pt = [x['pt|' + base][i] for _, x in g]
                b = [(1 - W) * u + W * v for u, v in zip(o, n)]; second = [x['fin'] if i == 0 and x['fin'] is not None else y for (_, x), y in zip(g, pt)]; key = [u + v + 1e-6 * z for u, v, z in zip(_pct(b), _pct(second), _pct(pt))]
                for v, j in zip(sorted(b), sorted(range(len(g)), key=lambda j: (key[j], b[j]))): 
                    e = P[g[j][0]]; e['v'][vk][5 + i] = min(round(v), old[g[j][0]][vk][5 + i]) if i and (e['age'] or 0) >= OLD[p] else round(v)
        for pk in half:
            v = P[pk]['v'].get(vk)
            if v: v[5:9] = [round(REST * y) for y in v[5:9]]
        for pk in half + [q[0] for p in (('TE',) if tep else PS) for q in men[p]]:
            v = P[pk]['v'].get(vk)
            if v: v[1] = v[4] + v[5] + v[6]; v[2] = v[7] + v[8]; v[0] = round(v[1] + yw * v[2])
        if not tep:
            for i, (pk, e) in enumerate(sorted(((pk, e) for pk, e in P.items() if vk in e['v']), key=lambda t: (-t[1]['v'][vk][0], t[0]))): e['v'][vk][3] = i + 1
    R = m['repl']
    for dk in sorted({k for e in P.values() for k in e.get('d', {})}):
        tep = '_tep' in dk; base = dk.split('_')[0]
        for p in (('TE',) if tep else PS):
            fmt = 'sf' if p == 'QB' else '1qb'; vk = f'{fmt}_{dk}'; r = repl_default(R[base], fmt == 'sf', R[dk]['TE'] if tep else None)[p]
            for i in range(4):
                L = sorted(((old[pk][vk][5 + i], pk) for pk, _ in men[p] if vk in old[pk] and dk in P[pk].get('d', {})))
                src = [(a, P[pk]['d'][dk][i + 1]) for a, pk in L]
                if not src: continue
                for pk in [q[0] for q in men[p]] + [h for h in half if P[h]['pos'] == p]:
                    e = P[pk]
                    if vk not in e['v'] or (dk not in e.get('d', {}) and e['v'][vk][5 + i] < 1): continue
                    e.setdefault('_dn', {}).setdefault(dk, {})[i + 1] = [round(x) for x in _fit(min(src, key=lambda t: abs(t[0] - e['v'][vk][5 + i]))[1], r, e['v'][vk][5 + i])]
    for e in P.values():
        for dk, z in e.pop('_dn', {}).items(): e.setdefault('d', {})[dk] = [z.get(i, q) for i, q in enumerate(e.get('d', {}).get(dk) or [[0] * 5] * 5)]
    m['newModels'] = dict(made=N['made'], through=N['through'], share=W, n=sum(map(len, men.values())), rest=REST, nRest=len(half)); print(f"new dynasty models mixed in: {m['newModels']}"); return True
