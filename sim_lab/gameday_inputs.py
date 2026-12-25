"""Record which availability inputs were used and compare only the teams nearing kickoff."""
import importlib.util
import json
import re
import urllib.request
import zlib
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / 'MyFantasyFootball Files'
POSITIONS = {'QB', 'RB', 'FB', 'WR', 'TE', 'K', 'PK'}
ALIASES = {'JAC':'JAX','WSH':'WAS','LA':'LAR','OAK':'LV','WFT':'WAS'}

def team(s):
    t = (s or '').upper()
    return ALIASES.get(t,t)

def signatures(groups):
    # These are change detectors. No names or private account data in the export.
    return {t: format(zlib.crc32(json.dumps(sorted(rows),separators=(',',':')).encode()), '08x')
            for t,rows in groups.items()}

def roster(players):
    by = defaultdict(list)
    for sid,p in players.items():
        if not isinstance(p,dict) or p.get('position') not in POSITIONS or not p.get('team'):
            continue
        by[team(p['team'])].append((str(sid),p['position'],p.get('status') or '',p.get('injury_status') or ''))
    if len(by)<32 or sum(map(len,by.values()))<400:
        raise ValueError('incomplete Sleeper roster')
    return signatures(by)

def reports(players):
    by = defaultdict(list)
    for n,p in players.items():
        if p.get('pos') in POSITIONS and p.get('tm'):
            by[team(p['tm'])].append((n,p.get('pr') or '',p.get('gs') or '',p.get('inj') or ''))
    return signatures(by)

def fetch():
    # Use the same parser as the scheduled pull. Never update production files here.
    spec = importlib.util.spec_from_file_location('mff_practice',SITE/'scripts'/'pull_practice_reports.py')
    script = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(script)
    with urllib.request.urlopen(urllib.request.Request('https://api.sleeper.app/v1/players/nfl',
                                headers={'User-Agent':'simlab-refresh'}),timeout=15) as r:
        active = roster(json.load(r))
    response = script.requests.get(script.URL,headers=script.UA,timeout=15)
    response.raise_for_status()
    players = script.parse(response.text)
    if not players:
        raise ValueError('empty practice report')
    return {'roster':active,'reports':reports(players)}

def opponents(games):
    return {team(s) for g in games for s in re.findall(r'\b[A-Z]{2,3}\b',g) if s not in ('AT','VS')}

def changed(old, fresh, clubs):
    if not clubs or any(t not in fresh.get('roster',{}) for t in clubs):
        raise ValueError('incomplete kickoff coverage')
    return sorted(t for t in clubs if any((old.get(k) or {}).get(t)!=fresh[k].get(t)
                                           for k in ('roster','reports')))

def parsed(s):
    if not isinstance(s,str):
        return None
    try:
        d=datetime.fromisoformat(s.replace('Z','+00:00'))
        return d.astimezone(timezone.utc) if d.tzinfo else None
    except (ValueError,OverflowError):
        return None

def collection_time(data, now, clubs):
    """A stale or missing source must never inherit the Git commit timestamp."""
    v=data.get('gameDayInputs') or {}
    if not data.get('currentWeek') or v.get('practiceWeek')!=data['currentWeek']:
        return None
    if not clubs or any(t not in (v.get('roster') or {}) for t in clubs):
        return None
    times=[parsed(v.get(k)) for k in ('rosterAt','practiceAt','injuriesAt')]
    made=parsed(data.get('updated'))
    if not made or made>now or any(t is None or t>made for t in times):
        return None
    return min(times)
