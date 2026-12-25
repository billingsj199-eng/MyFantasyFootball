"""Score the private pre-draft board in the live JM model. No public edits or account."""
import json, os, sys, time
from pathlib import Path

SITE = Path(__file__).resolve().parents[2] / 'MyFantasyFootball Files'
sys.path.insert(0, str(SITE/'scripts'))
from pull_jm_scores import SITE as URL, make_driver, settle

def settle_board(driver):
    driver.get(URL)
    for _ in range(75):
        if driver.execute_script("""
            if(window._ensureChunk) window._ensureChunk('prospect').catch(()=>{});
            return !!(window._pmBuiltData && window.switchPage && window.DRAFT_PROJ_SOURCE);
        """): break
        time.sleep(1)
    else: raise RuntimeError('Prospect data unavailable')
    settle(driver, "return typeof EP_RETIRED !== 'undefined' ? D.length : 0", 'players')
    ready = driver.execute_async_script("""
        const done=arguments[arguments.length-1];
        Promise.all(['_ensurePffData','_ensureCollegeStatsData','_ensureProspectStats',
             '_ensureBacktestOutcomes','_ensureDraftPicksData'].map(k=>window[k]?window[k]():null))
             .then(()=>done(true),()=>done(false));
    """)
    if not ready: raise RuntimeError('JM inputs failed to load')
    settle(driver,"return D.length+':'+performance.getEntriesByType('resource').length",'page inputs')
    driver.execute_script("window.switchPage('prospect')")
    settle(driver, """const a=window._pmBuiltData().filter(p=>p.jm!=null);
        return a.length && a.length+':'+Math.round(a.reduce((s,p)=>s+p.jm,0)*10);""", 'JM', polls=4)
    return driver.execute_script("""
        const m=window.DRAFT_PROJ_SOURCE;
        return [m.asOf, window._pmBuiltData().filter(p=>p.draftYr==2027 && p.jm!=null).map(p=>{
            const c=COMBINE_DATA[p.name]||{};
            return [p.name,p.dr,c.draft!=null,c.draftProj!==window.DRAFT_PROJ[p.name] && window.DRAFT_PROJ[p.name]!=null,
                    (m.players[p.name]||[])[0]||'site'];
        })];
    """)

def main():
    driver = make_driver()
    try:
        as_of, names = settle_board(driver)
        meta = {n:(p, 'draft' if actual else 'override' if override else src)
                for n,p,actual,override,src in names}
        # Always export the exact rendered model. A newer local mock must first reach
        # the Prospect page so the two views can never select different draft inputs.
        rows = driver.execute_script("""return window._pmBuiltData().filter(p=>p.jm!=null)
            .map(p=>[p.name,p.jm,p.draftYr,p.pos,p.dr])""")
        used = [(n,p) for n,_,yr,_,p in rows if yr==2027]
        if not used or any(p is None or meta[n][0]!=p for n,p in used):
            raise RuntimeError('Missing draft input or pick / JM disagreement')
    finally:
        driver.quit()
    scores = {}
    for name,jm,yr,pos,dr in rows:
        item = dict(jm=jm,yr=yr,pos=pos)
        if yr==2027:
            item['projected_pick'], item['pick_source'] = meta[name]
        scores[name]=item
    out = Path('data/jm_scores.json')
    if out.exists():
        old=json.loads(out.read_text(encoding='utf8'))
        if old.get('basis')=='prospect-page' and (old.get('pick_as_of') or '')>(as_of or ''): raise ValueError('Refusing older draft board')
        if len(scores)<old['count']*.97: raise ValueError('Short JM export')
    if len(scores)<1400 or len(used)<50: raise ValueError('Incomplete JM data')
    payload = dict(exported_at=time.strftime('%Y-%m-%d %H:%M:%S'),source=URL,pick_as_of=as_of,basis="prospect-page",
                   count=len(scores),scores=scores)
    tmp=out.with_suffix('.json.tmp')
    tmp.write_text(json.dumps(payload,ensure_ascii=False),encoding='utf8')
    os.replace(tmp,out)
    print('JM export',len(scores),'2027',len(used),'picks',as_of)

if __name__=='__main__': main()
