"""One row per player per forecast season T (2006-2027). Lags from PS (full or cut at Week 15), A_* = August information."""
import pandas as pd, numpy as np, json, sys
from base import *
def last_wk(T): return 17 if T>=2021 else 16
LAG=['g','ppg','xppg','fpoe','tsh','csh','ash','wopr','tpg','cpg','apg','ypt','ypc','ypa','yptpa','adot','fdpt','fdprr_t','tdoe','ptdoe','tdpg','epa_db','epc','ept','cv','sd','b12','b15','b20','b25','bust5','snap','rt','l_ppg','e_ppg','l_xppg','e_xppg','l_tsh','e_tsh','l_csh','e_csh','l_snap','l_rt','l_g','miss','half','ppg_ppr','ppg_std','last_wk','cpoe','opp','mx','r20','c20','car','tgt','att','pepa','repa','cepa']
def build(kind='full'):
    PS=pd.read_parquet(OUT+f'PS_{kind}.parquet'); PSF=pd.read_parquet(OUT+'PS_full.parquet')
    W=pd.read_parquet(OUT+'W2.parquet',columns=['season','week','pid','half','ppr','std','played'])
    pl=pd.read_parquet(NV+'players.parquet').drop_duplicates('gsis_id').set_index('gsis_id')
    ros=pd.read_parquet(OUT+'roster1.parquet'); D=pd.read_parquet(OUT+'depth1.parquet'); H=pd.read_parquet(OUT+'health.parquet'); C=pd.read_parquet(OUT+'contracts_state.parquet'); A=pd.read_parquet(OUT+'adp.parquet')
    dp=pd.read_parquet(NV+'draft_picks.parquet'); dp=dp[dp.position.isin(['QB','RB','WR','TE','FB'])].dropna(subset=['gsis_id']); dp['pos']=dp.position.replace({'FB':'RB'}); dp['team']=tm(dp.team)
    tg=pd.read_parquet(OUT+'TG.parquet'); wt=pd.read_csv(SL+'preseason2027/data/win_totals_2012_2025.csv'); wt['team']=tm(wt.team)
    # outcomes
    W=W[W.played==1]; W['lw']=[last_wk(s) for s in W.season]
    o=W[W.week<=W.lw].groupby(['season','pid']).agg(y_tot=('half','sum'),y_ppr=('ppr','sum'),y_std=('std','sum'),y_g=('week','nunique')).reset_index()
    rows=[]
    for T in range(2006,2028):
        p1=PS[PS.season==T-1].set_index('pid'); p2=PSF[PSF.season==T-2].set_index('pid'); p3=PSF[PSF.season==T-3].set_index('pid')
        ids=set(p1.index)|set(p2.index)|set(A[A.season==T].pid)|set(dp[dp.season==T].gsis_id)
        x=pd.DataFrame(index=sorted(ids)); x.index.name='pid'; x['season']=T
        x['pos']=p1.pos.reindex(x.index).fillna(p2.pos.reindex(x.index)).fillna(pl.position.reindex(x.index).replace({'FB':'RB','HB':'RB'}))
        ap=A[A.season==T].set_index('pid').pos.reindex(x.index); x['pos']=x.pos.where(x.pos.isin(['QB','RB','WR','TE']),ap)
        x['name']=pl.display_name.reindex(x.index)
        x=x[x.pos.isin(['QB','RB','WR','TE'])]
        x['age']=(pd.Timestamp(f'{T}-09-01')-pd.to_datetime(pl.birth_date.reindex(x.index),errors='coerce')).dt.days/365.25
        rs=pd.to_numeric(pl.rookie_season.reindex(x.index),errors='coerce'); first=PSF.groupby('pid').season.min().reindex(x.index); dy=dp.drop_duplicates('gsis_id').set_index('gsis_id').season.reindex(x.index)
        rs=dy.fillna(rs).fillna(first); x['exp']=(T-rs).clip(lower=0)
        x['pick']=dp.drop_duplicates('gsis_id').set_index('gsis_id').pick.reindex(x.index).fillna(263); x['lpick']=np.log(x.pick)
        for k,p in (('p1',p1),('p2',p2),('p3',p3)):
            q=p.reindex(x.index)
            for c in LAG: x[f'{k}_{c}']=q[c]
        x['p1_team']=p1.team.reindex(x.index)
        # career history before T
        past=PSF[(PSF.season<T-1)]; past=pd.concat([past,PS[PS.season==T-1]]); q=past[past.g>=6]
        x['c_best']=q.groupby('pid').ppg.max().reindex(x.index); x['c_bestx']=q.groupby('pid').xppg.max().reindex(x.index)
        x['c_g']=past.groupby('pid').g.sum().reindex(x.index).fillna(0); x['c_seasons']=q.groupby('pid').size().reindex(x.index).fillna(0)
        bs=q.sort_values('ppg').groupby('pid').season.last().reindex(x.index); x['c_since']=T-bs
        x['c_opp']=past.assign(o=past.car+past.tgt).groupby('pid').o.sum().reindex(x.index).fillna(0)
        w={T-1:.6,T-2:.27,T-3:.13}; z=past[past.season.isin(w)].copy(); z['w']=z.season.map(w)*z.g
        for c in ('ppg','xppg','tsh','csh','yptpa','snap','rt'):
            v=z.dropna(subset=[c]); x['h_'+c]=(v[c]*v.w).groupby(v.pid).sum().reindex(x.index)/v.groupby('pid').w.sum().reindex(x.index)
        x['h_w']=z.groupby('pid').w.sum().reindex(x.index).fillna(0)
        # health
        for k,s in (('p1',T-1),('p2',T-2),('p3',T-3)):
            h=H[H.season==s].set_index('pid').reindex(x.index)
            for c in ('hurt','ques','hurt_end','sus','i_knee','i_ham','i_soft','i_foot','i_conc','i_back','i_ankle'): x[f'{k}_{c}']=h[c]
        # contracts
        k=C[C.season==T].set_index('pid').reindex(x.index)
        for c in ('k_apy','k_left','k_sign','k_gtd','k_prev','k_n','k_apy_A','k_left_A','k_sign_A','k_gtd_A','k_prev_A'): x[c]=k[c]
        # December room: team at end of T-1, shares of T-1 season volume
        S=p1.copy(); tt=S.groupby('team').agg(TT=('tgt','sum'),TC=('car','sum'),TA=('att','sum')); S=S.join(tt,on='team'); S['ts']=S.tgt/S.TT.clip(lower=1); S['cs']=S.car/S.TC.clip(lower=1)
        x['p1_ts']=S.ts.reindex(x.index); x['p1_cs']=S.cs.reindex(x.index)
        def room(assign,label,val):
            f=pd.DataFrame({'team':assign,'pos':x.pos,'v':val.reindex(x.index).fillna(0)}).dropna(subset=['team'])
            f=f.sort_values('v',ascending=False); f['r']=f.groupby(['team','pos']).cumcount()+1
            top=f[f.r==1].set_index(['team','pos']).v; sec=f[f.r==2].set_index(['team','pos']).v; s3=f[f.r<=3].groupby(['team','pos']).v.sum()
            ix=pd.MultiIndex.from_arrays([f.team,f.pos]); t=top.reindex(ix).to_numpy(); s=sec.reindex(ix).fillna(0).to_numpy()
            f['top']=np.where(f.r==1,s,t); f['sum']=s3.reindex(ix).to_numpy()-np.where(f.r<=3,f.v,0)
            x[f'{label}_rank']=f.r.reindex(x.index); x[f'{label}_top']=f['top'].reindex(x.index); x[f'{label}_sum']=f['sum'].reindex(x.index)
        room(x.p1_team,'rm',x.h_ppg)
        # team quality last year
        t1=tg[(tg.season==T-1)&tg.pf.notna()]; t1=t1[t1.week<=(15 if kind!='full' else 99)]; q=t1.groupby('team').agg(tm_pf=('pf','mean'),tm_pa=('pa','mean')); 
        pe=p1.groupby('team').agg(a=('pepa','sum'),b=('att','sum'),r=('car','sum'),sk=('sk','sum'),re=('repa','sum')); pe['tm_pepa']=pe.a/(pe.b+pe.sk).clip(lower=1); pe['tm_repa']=pe.re/pe.r.clip(lower=1); pe['tm_pr']=pe.b/(pe.b+pe.r); pe['tm_plays']=(pe.b+pe.r+pe.sk)/t1.groupby('team').week.nunique()
        for c in ('tm_pf','tm_pa'): x[c]=x.p1_team.map(q[c])
        for c in ('tm_pepa','tm_repa','tm_pr','tm_plays'): x[c]=x.p1_team.map(pe[c])
        qb=p1[p1.pos=='QB'].sort_values('att',ascending=False).drop_duplicates('team').reset_index().set_index('team')
        x['qb1']=x.p1_team.map(qb.pid); x['qb1_epa']=x.p1_team.map(qb.epa_db); x['qb1_ppg']=x.p1_team.map(qb.ppg)
        # ---- August
        if T<=2026:
            r1=ros[ros.season==T].drop_duplicates('pid').set_index('pid'); d1=D[D.season==T].set_index('pid')
            x['A_team']=r1.team.reindex(x.index).fillna(d1.team.reindex(x.index)); x['A_status']=r1.status1.reindex(x.index); x['A_dc']=d1.dc.reindex(x.index)
            x['A_moved']=((x.A_team!=x.p1_team)&x.A_team.notna()&x.p1_team.notna()).astype(float)
            room(x.A_team,'A_rm',x.h_ppg)
            tq=x[(x.pos=='QB')&(x.A_dc==1)].drop_duplicates('A_team').reset_index().set_index('A_team')
            cq=PSF[(PSF.pos=='QB')&(PSF.season<T)].sort_values('season').groupby('pid').tail(2); cq=cq.assign(n=cq.att+cq.sk); qe=(cq.groupby('pid').pepa.sum()-0.0)/(cq.groupby('pid').n.sum()+250)
            x['A_qb']=x.A_team.map(tq.pid); x['A_qb_epa']=x.A_qb.map(qe).fillna(-.03); x['A_newqb']=((x.A_qb!=x.qb1)&x.A_qb.notna()).astype(float); x['p1_qb_epa']=x.qb1.map(qe).fillna(-.03); x['A_dqb']=x.A_qb_epa-x.p1_qb_epa
            # vacated and arriving share of last year's volume
            S2=S[['team','ts','cs']].copy(); S2['now']=x.A_team.reindex(S2.index)
            gone=S2[(S2.now!=S2.team)]; x['A_vac_t']=x.A_team.map(gone.groupby('team').ts.sum()).fillna(0); x['A_vac_c']=x.A_team.map(gone.groupby('team').cs.sum()).fillna(0)
            come=S2[(S2.now!=S2.team)&S2.now.notna()]; x['A_arr_t']=x.A_team.map(come.groupby('now').ts.sum()).fillna(0); x['A_arr_c']=x.A_team.map(come.groupby('now').cs.sum()).fillna(0)
            mv=x.A_moved==1; x.loc[mv,'A_arr_t']-=x.p1_ts.fillna(0)[mv]; x.loc[mv,'A_arr_c']-=x.p1_cs.fillna(0)[mv]
            d2=dp[dp.season==T].copy(); d2['v']=np.log(263/d2.pick); m=d2.groupby(['team','pos']).v.max(); own=x.pick.where(x.exp==0); 
            x['A_rook']=m.reindex(pd.MultiIndex.from_arrays([x.A_team,x.pos])).fillna(0).to_numpy(); x.loc[(x.exp==0),'A_rook']=0
            co=tg[(tg.season==T)&(tg.week==1)].drop_duplicates('team').set_index('team').coach if T<2027 else None
            cp=tg[(tg.season==T-1)].sort_values('week').drop_duplicates('team',keep='last').set_index('team').coach
            x['A_newhc']=(x.A_team.map(co)!=x.A_team.map(cp)).astype(float)
            x['A_wt']=x.A_team.map(wt[wt.season==T].set_index('team').win_total)
            t0=tg[(tg.season==T)&(tg.week<=1)].drop_duplicates('team').set_index('team')
            for c in ('tm_pf','tm_pa'): x['A_'+c]=x.A_team.map(q[c])
            for c in ('tm_pepa','tm_repa','tm_pr','tm_plays'): x['A_'+c]=x.A_team.map(pe[c])
        a=A[A.season==T].set_index('pid').reindex(x.index); x['adp']=a.adp; x['espn']=a.espn; x['espnrank']=a.espnrank
        for l in (1,2): x[f'adp_{l}']=A[A.season==T-l].set_index('pid').adp.reindex(x.index)
        y=o[o.season==T].set_index('pid').reindex(x.index)
        for c in ('y_tot','y_ppr','y_std','y_g'): x[c]=y[c].fillna(0) if T<=2026 else np.nan
        x['y_ppg']=x.y_tot/x.y_g.where(x.y_g>0)
        rows.append(x.reset_index())
    X=pd.concat(rows,ignore_index=True)
    # NFL film/advanced (2019+), lag 1 and 2
    adv=pd.read_parquet(OUT+'adv.parquet'); adv=adv[adv.pos!='TM'].copy(); adv['key']=adv.n.map(norm)
    nm=PSF[['season','pid','name','pos','team']].copy(); nm['key']=nm.name.map(norm)
    adv['season']=adv.season.astype(int); adv=adv.merge(nm[['season','key','pos','pid']].drop_duplicates(['season','key','pos'],keep=False),on=['season','key','pos'],how='left')
    miss=adv[adv.pid.isna()]; print('adv unmatched',len(miss),'of',len(adv), miss[(miss.season==2025)&((miss.rts>200)|(miss.att>80))].n.tolist()[:20])
    use=['grd','rgr','recg','yprr','tprr','rtp','btt','twp','acc','prs','p2s','yco','mtf','elu','bay','suc','hvt','slot','wide','myprr','zyprr','fdr','drp','croe','gpr','gnr','rts','deep','snp','fpt','epat','racr','cc','mtfr','yac','cgr','pgr','npae','cmoe','wopr','stuf','gsn','ttt']
    adv=adv.dropna(subset=['pid']).drop_duplicates(['season','pid'])[['season','pid']+[c for c in use if c in adv]]
    for l in (1,2):
        z=adv.copy(); z['season']+=l; X=X.merge(z.rename(columns={c:f'f{l}_{c}' for c in z if c not in('season','pid')}),on=['season','pid'],how='left')
    # team line grades from TM table
    X.to_parquet(OUT+f'panel_{kind}.parquet'); return X
if __name__=='__main__':
    for k in ('full','c15'):
        X=build(k); print(k,X.shape)
    print(X.groupby('season').size().to_dict()); print(X[X.adp.notna()].groupby('season').y_tot.mean().round(1).to_dict())
    print(X[(X.season==2025)&(X.name=='George Pickens')].T.dropna().to_string()[:4000])
