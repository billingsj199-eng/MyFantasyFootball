"""Game-week kicker assignments. Never rewrite the season chart or project a PS signing as a start."""
import json
import re
import unicodedata
from datetime import datetime, timedelta, timezone
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent
BASE = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/'
TEAM_IDS = {
    'ATL': 1, 'BUF': 2, 'CHI': 3, 'CIN': 4, 'CLE': 5, 'DAL': 6, 'DEN': 7, 'DET': 8,
    'GB': 9, 'TEN': 10, 'IND': 11, 'KC': 12, 'LV': 13, 'LAR': 14, 'MIA': 15, 'MIN': 16,
    'NE': 17, 'NO': 18, 'NYG': 19, 'NYJ': 20, 'PHI': 21, 'ARI': 22, 'PIT': 23, 'LAC': 24,
    'SF': 25, 'SEA': 26, 'TB': 27, 'WAS': 28, 'CAR': 29, 'JAX': 30, 'BAL': 33, 'HOU': 34,
}
OUT = {'out', 'inactive', 'injured reserve', 'reserve/injured', 'suspended', 'ir', 'pup'}


def key(name):
    text = unicodedata.normalize('NFKD', name or '').encode('ascii', 'ignore').decode().lower()
    return re.sub('[^a-z0-9]', '', re.sub(r'\s+(jr|sr|ii|iii|iv)\.?$', '', text))


def stamp(value):
    return datetime.fromisoformat(value.replace('Z', '+00:00'))


def in_window(item, start, now):
    try:
        return start <= stamp(item.get('date') or '') <= now
    except (AttributeError, TypeError, ValueError):
        return False


def fetch(path):
    r = requests.get(BASE + path, headers={'User-Agent': 'curl/8.4.0'}, timeout=10)
    r.raise_for_status()
    return r.json()


def roster_kickers(roster, team):
    if str(roster.get('team', {}).get('id')) != str(TEAM_IDS[team]):
        raise ValueError('roster team mismatch')
    players = {}
    for group in roster.get('athletes', []):
        for a in group.get('items', []):
            if (a.get('position') or {}).get('abbreviation') not in ('K', 'PK'):
                continue
            name = a.get('displayName') or a.get('fullName')
            if not name:
                continue
            status = (a.get('status') or {}).get('name', '').lower()
            players[key(name)] = dict(name=name, id=str(a.get('id') or ''), status=status,
                                      active=group.get('position') == 'specialTeam' and status == 'active',
                                      injuries=a.get('injuries') or [])
    return players


def elevated(moves, start, now):
    """Use moves for this team since its previous game week, newest action per player wins."""
    result = {}
    for move in sorted(moves, key=lambda m: m.get('date', '')):
        if not in_window(move, start, now):
            continue
        desc = move.get('description') or ''
        for clause in re.split(r'(?<=[.])\s+(?=[A-Z][a-z]{3,} )|;\s*', desc):
            action = re.match(r'(?i)^(elevated|promoted|activated|signed|waived|released|reverted|placed)\b', clause)
            if not action:
                continue
            verb = action.group(1).lower()
            if verb == 'signed' and any(t in clause.lower() for t in ('practice squad', 'reserve/future', 'futures')):
                continue
            for m in re.finditer(r"\b(?:K|PK|kicker)\s+([A-Z][\w'.-]+(?:\s+[A-Z][\w'.-]+)+)", clause):
                name = m[1].strip('.')
                result[key(name)] = (name, verb in ('promoted', 'activated', 'elevated', 'signed'))
    return result


def choose(starter, chart, roster, moves, unavailable, other_teams):
    """Never select an unactivated practice player, a non-kicker or an ambiguous active room."""
    blocked = unavailable | other_teams | {key(starter)}
    candidates = {}
    for k, player in roster.items():
        if k in blocked or player['status'] in OUT or (k in moves and not moves[k][1]):
            continue
        if player['active'] or (k in moves and moves[k][1]):
            candidates[k] = player
    for k, (name, up) in moves.items():
        if up and k not in blocked and k not in roster:
            candidates[k] = dict(name=name, id='')
    # If multiple active kickers remain, the chart must disambiguate them.
    ranked = [key(n) for n in chart[1:] if key(n) in candidates]
    selected = next(iter(candidates)) if len(candidates) == 1 else next(iter(ranked), None)
    if not selected:
        return None
    p = candidates[selected]
    source = 'transaction' if moves.get(selected, (None, False))[1] else 'depth' if selected in ranked else 'active roster'
    return dict(name=p['name'], id=p['id'], source=source)


def load_json(path):
    try:
        s = Path(path).read_text(encoding='utf-8')
        return json.loads(s[s.index('{'):].strip().rstrip(';'))
    except (OSError, ValueError):
        return {}


def resolve(teams, kicks, practice, sleeper, previous, now, get=fetch):
    # Same rollover as export_site_proj.js. A game already underway keeps its published assignment.
    starts = {int(w): {t: stamp(v) for t, v in schedule.items()} for w, schedule in kicks.items() if schedule}
    wk = next((w for w in sorted(starts) if now < max(starts[w].values()) + timedelta(hours=6)), None)
    if not wk or now < min(starts[wk].values()) - timedelta(days=7):
        return {}
    first = max(starts[wk-1].values()) + timedelta(hours=6) if wk-1 in starts else min(starts[wk].values()) - timedelta(days=6)
    old = previous.get('teams', {}) if previous.get('week') == wk else {}
    report = practice.get('players', {}) if practice.get('week') == wk else {}
    tags = {key(n): tag.lower() for n, tag in sleeper.get('players', {}).items()}
    assignments = {}
    league = {}
    try:
        for group in get('injuries?limit=1000')['injuries']:
            for item in group.get('injuries', []):
                a = item.get('athlete') or {}
                if (a.get('position') or {}).get('abbreviation') in ('K', 'PK'):
                    league.setdefault(str(group['id']), {})[key(a.get('displayName'))] = item
    except (requests.RequestException, KeyError, ValueError, TypeError) as exc:
        print('WARN weekly K league injury feed unavailable:', exc)
    for tm, kickoff in starts[wk].items():
        chart = (teams.get(tm) or {}).get('K') or []
        if not chart or tm not in TEAM_IDS:
            continue
        starter = chart[0]
        k = key(starter)
        prior = old.get(tm, {})
        if now >= kickoff:
            if prior:
                assignments[tm] = prior
            continue
        own = {key(n): p for n, p in report.items() if p.get('tm') == tm}
        official = {n for n, p in own.items() if (p.get('gs') or '').lower() in OUT}
        news = league.get(str(TEAM_IDS[tm]), {})
        tag = tags.get(k, '')
        flagged = bool(re.search(r'\b(out|ir|inactive|suspended|pup)\b', tag))
        if k not in official and not flagged and k not in news and k not in own and not prior:
            continue
        roster, transactions, failed = {}, [], False
        for kind in ('roster', 'transactions'):
            try:
                if kind == 'roster':
                    roster = roster_kickers(get(f'teams/{TEAM_IDS[tm]}/roster'), tm)
                else:
                    transactions = get(f'transactions?team={TEAM_IDS[tm]}&limit=100')['transactions']
            except (requests.RequestException, KeyError, ValueError, TypeError) as exc:
                print(f'WARN weekly K {tm} {kind} unavailable: {exc}')
                failed = True
        moves = elevated(transactions, first, now)
        unavailable = set(official)
        recently_active = set()
        for n in set(roster) | set(news):
            reports = roster.get(n, {}).get('injuries', []) + ([news[n]] if n in news else [])
            latest = max((row for row in reports if in_window(row, first, now)),
                         key=lambda r: stamp(r['date']), default={})
            if roster.get(n, {}).get('status') in OUT or (latest.get('status') or '').lower() in OUT:
                unavailable.add(n)
            elif (latest.get('status') or '').lower() == 'active' and stamp(latest['date']) >= kickoff - timedelta(hours=3):
                recently_active.add(n)
        # Sleeper often still says Out on Tuesday. A late scratch needs independent confirmation.
        if flagged and k not in recently_active and kickoff - now <= timedelta(hours=3) and any(up for n, (_, up) in moves.items() if n != k):
            unavailable.add(k)
        if k not in unavailable:
            if failed and prior.get('out') == starter and flagged:
                assignments[tm] = prior
            continue
        others = {key(v['K'][0]) for t, v in teams.items() if t != tm and v.get('K')}
        pick = choose(starter, chart, roster, moves, unavailable, others)
        if not pick and failed and prior.get('out') == starter and prior.get('name'):
            n = key(prior['name'])
            if n not in unavailable | others and moves.get(n, (None, True))[1]:
                pick = prior
        assignments[tm] = {'out': starter, **(pick or {})}
        print(f"Weekly K W{wk} {tm}: {starter} OUT -> {assignments[tm].get('name', 'pending active replacement')}")
    names = [key(p['name']) for p in assignments.values() if p.get('name')]
    if len(names) != len(set(names)):
        raise ValueError('duplicate weekly replacement kicker')
    return {'week': wk, 'teams': assignments}


def build(site, depth, now=None, get=fetch):
    data = Path(site) / 'data'
    previous = load_json(data / 'sim_proj_2026.json').get('weeklyKickers', {})
    return resolve(depth['teams'], load_json(ROOT / 'data/kickoffs_2026.json'),
                   load_json(data / 'practice_2026.json'), load_json(data / 'injury_updates.js'),
                   previous, now or datetime.now(timezone.utc), get)


if __name__ == '__main__':
    site = ROOT.parent / 'MyFantasyFootball Files'
    print(json.dumps(build(site, load_json(site / 'data/depth_charts_2026.json'))))
