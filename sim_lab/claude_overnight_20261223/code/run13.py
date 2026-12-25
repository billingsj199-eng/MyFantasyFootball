"""Rookies: does the prospect score beat price, walk-forward? And Year 2 / Year 3 specials."""
from pairs import *
C=pd.read_parquet(OUT+'college.parquet').rename(columns={'gsis_id':'pid'}); A=D[D.season>=2014].merge(C[['pid','jm_now','jm','rB_grades_pass_route','cB_grades_pass_route','cB_yprr','cL_yprr','cB_c_tshare','qB_grades_pass','qB_btt_rate','speed']].drop_duplicates('pid'),on='pid',how='left')
print('rookies by season with score',A[A.coh=='R'].groupby('season').jm_now.agg(['size','count']).T.to_string())
ro=A.coh=='R'; la=np.log(A.adp)
def resid_on_price(col,mask):
    """score relative to what players at that price usually have: uses all other rookies of earlier seasons only"""
    out=pd.Series(0.,index=A.index)
    for T in range(2018,2027):
        tr=mask&(A.season<T)&A[col].notna(); te=mask&(A.season<=T)&A[col].notna()
        if tr.sum()<30: continue
        for p in ('QB','RB','WR','TE'):
            a=tr&(A.pos==p); b=te&(A.pos==p)
            if a.sum()<10: a=tr
            k=np.polyfit(la[a],A[col][a],1); s=(A[col][a]-np.polyval(k,la[a])).std(); 
            if T==2018: out[b]=((A[col]-np.polyval(k,la))/s)[b]
            else:
                bb=b&(A.season==T); out[bb]=((A[col]-np.polyval(k,la))/s)[bb]
    return out.clip(-2.5,2.5)*12
A['s_jm']=resid_on_price('jm_now',ro); A['s_jm0']=resid_on_price('jm',ro); A['s_rec']=resid_on_price('rB_grades_pass_route',ro&(A.pos=='RB')); A['s_wrr']=resid_on_price('cB_grades_pass_route',ro&A.pos.isin(['WR','TE']))
A['s_y2qb']=np.where(A.coh.isin(['Y2','Y3'])&(A.pos!='QB'),A.A_dqb.clip(-.2,.2).fillna(0)*200,0); A['s_dqbs']=np.where(A.pos!='QB',A.A_dqb.clip(-.2,.2).fillna(0)*200,0)
import run11
def design2(D):
    M=design0(D)
    for c in ('s_jm','s_jm0','s_rec','s_wrr','s_y2qb','s_dqbs'): M[c]=D[c]
    return M
design0=run11.design; run11.design=design2
B0=['g','g_rook','g_old','g_top','s_ts','s_hurt']; L={'*':20,'g_rook':60,'g_old':60,'g_top':60}
out={}
for lab,ex in (('by group (base)',[]),('+ prospect score for rookies',['s_jm']),('+ older prospect score',['s_jm0']),('+ college receiving grade RB rookies',['s_rec']),('+ college route grade WR/TE rookies',['s_wrr']),('+ prospect + receiving',['s_jm','s_rec']),('+ QB change, year 2-3',['s_y2qb']),('+ QB change, all skill',['s_dqbs']),('+ prospect + QB change',['s_jm','s_dqbs'])):
    e,B=run11.fit_predict(A,B0+ex,L); z,yr=score(A,e,lab); r=z[(z.coh=='R')]; q=partial(r[r.season<=2025].assign(season=0),by=('season',),minn=8) if False else None
    rk=r[r.season<=2025]; a=rk.edge.rank();b=rk.e_c.rank(); print(f"      rookies only: rank corr of edge with result {a.corr(b):+.2f} (n{len(rk)}), 2026 {r[r.season==2026].edge.rank().corr(r[r.season==2026].e_c.rank()):+.2f} | top third {rk.nlargest(len(rk)//3,'edge').e_c.mean():+.1f}, bottom third {rk.nsmallest(len(rk)//3,'edge').e_c.mean():+.1f} | coef",{c:B[2026][len(B0)+i].round(2) for i,c in enumerate(ex)})
    out[lab]=z
A.to_parquet(OUT+'A_stage2.parquet')
