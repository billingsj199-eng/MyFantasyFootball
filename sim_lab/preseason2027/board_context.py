"""Attach display-only information from current MFF player cards. Never project a cut."""
import json, re
from pathlib import Path
import pandas as pd
import a15_rookies as ro
from offseason_risk import HERE,CACHE

SITE=HERE.parents[1]/'MyFantasyFootball Files'/'data'
def context(players):
    js=(SITE/'d.js').read_text(encoding='utf8')
    cards=json.JSONDecoder().raw_decode(js[js.index('['):])[0]
    keys=['n','s','cyr','out','csav','cdead']
    ref=pd.DataFrame([{k:d.get(k) for k in keys} for d in cards])
    ref['key']=ref.n.fillna('').map(ro.PM.nrm)
    ref=ref.drop_duplicates(['key','s'],keep=False).set_index(['key','s'])
    data=json.JSONDecoder().raw_decode((SITE/'injury_updates.js').read_text(encoding='utf8').split('=',1)[1].strip())[0]
    inj=pd.Series(data['players'])
    inj.index=inj.index.map(ro.PM.nrm)
    inj=inj[~inj.index.duplicated(keep=False)]
    z=players.assign(key=players.name.map(ro.PM.nrm)).join(ref,on=['key','pos'])
    watch=z.key.map(inj).fillna('')
    z['health_watch']=watch.where(watch.str.contains(r'\b(?:IR|PUP|ACL|Achilles|Surgery|NFI)\b',case=False),'')
    z['health_at']=str(data.get('updated',''))[:10]
    z['deal_at']=(CACHE/'player_contracts_last_build.txt').read_text(encoding='utf-8-sig').strip()[:10]
    z['deal_label']='Term unknown'
    year=pd.to_numeric(z.cyr,errors='coerce')
    z.loc[z.cyr.eq('FA'),'deal_label']='Listed FA'
    z.loc[year.eq(2026),'deal_label']='Expires 2026'
    signed=year.ge(2027)
    z.loc[signed,'deal_label']='Signed to '+year[signed].astype(int).astype(str)
    z.loc[year.eq(2026)&z.deal_group.eq('option'),'deal_label']='Check 5th-year option'
    cap=signed&z.out.eq(2027)&z.csav.gt(0)&z.cdead.notna()
    z['cap_save']=z.csav.where(cap)
    z['cap_dead']=z.cdead.where(cap)
    z['cash_through']=year
    return z[['deal_label','deal_at','cap_save','cap_dead','health_watch','health_at','cash_through']]

def current_terms(g):
    # Point-in-time card data can resolve extensions or options that the year-only
    # historical reconstruction cannot. Never use current cap rows to train past years.
    z=g.join(context(g.assign(deal_group=g.bucket)))
    y=z.cash_through
    known=y.ge(2027)
    z.loc[y.eq(2026)&~z.bucket.eq('option'),'bucket']='expiring'
    z.loc[known,'bucket']='other_signed'
    z.loc[known&z.gshare.lt(.30),'bucket']='low_gtd'
    z.loc[known&z.kind.eq('Extension'),'bucket']='extension'
    z.loc[known&z.kind.eq('Drafted'),'bucket']='drafted'
    z.loc[y.ge(2026),'left']=(y-2026).clip(0,4)
    z.loc[z.deal_label.eq('Listed FA'),'bucket']='unknown'
    z.loc[z.deal_label.eq('Listed FA'),'left']=0.
    return z

