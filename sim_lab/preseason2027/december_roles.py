"""Separate confirmed injury cover from volume earned alongside the incumbent."""
from collections import defaultdict
import numpy as np
import pandas as pd

MIN_LIFT={'QB':6,'RB':3,'WR':2,'TE':2}

class Room:
    """One team, position and season. The caller supplies official out/reserve weeks."""
    def __init__(self,pos,weeks,counts,snaps,absences,names):
        self.weeks=sorted(weeks)
        self.pos=pos
        self.counts=counts
        self.names=names
        self.players=sorted(counts)
        self.active={p:{k for k in self.weeks if snaps.get(p,{}).get(k,0)>0 or counts[p].get(k,0)>0}
                     for p in self.players}
        self.absent={p:set(absences.get(p,())).intersection(self.weeks)-self.active[p] for p in self.players}

    def avg(self,p,weeks):
        return sum(self.counts[p].get(k,0) for k in weeks)/len(weeks) if weeks else np.nan

    def prior_lead(self,p,rival,idx):
        # Rank by use before the first missed game. No future share or depth is used.
        recent=self.weeks[max(0,idx-5):idx]
        with_rival=[k for k in recent if k in self.active[rival]]
        if len(with_rival)<2:return False
        # The candidate can be a reserve who had no offensive touches in a game.
        rate=self.avg(rival,with_rival)
        if rate<=self.avg(p,with_rival):return False
        competitors=[self.avg(q,with_rival) for q in self.players]
        return rate>=max(competitors) and rate>=MIN_LIFT[self.pos]

    def analyze(self,p):
        result=dict(cover_type='No confirmed cover',incumbent='',cover_weeks='',before_n=0,cover_n=0,
                    after_n=0,before_work=np.nan,cover_work=np.nan,after_work=np.nan,cover_excess=0.,
                    role_start=0,role_return=0)
        if p not in self.players:return result
        candidates=[]
        for rival in self.players:
            if rival==p:continue
            for idx,w in enumerate(self.weeks):
                if w not in self.absent[rival] or not self.prior_lead(p,rival,idx):continue
                prior=[i for i in self.weeks[:idx] if i in self.active[rival]][-5:]
                # Follow the same incumbent through re-injury. Drop unconfirmed absences.
                unavailable=[i for i in self.weeks[idx:] if i in self.absent[rival]]
                during=[i for i in unavailable if i in self.active[p]]
                if not during:continue
                # Use shared games after the last out week, including zero-touch snaps.
                later=[i for i in self.weeks if i>max(unavailable) and i in self.active[rival]]
                after=[i for i in later if i in self.active[p]]
                before=[i for i in prior if i in self.active[p]]
                baseline=self.avg(p,before) if len(before)>=2 else self.avg(p,prior)
                work=self.avg(p,during)
                post=self.avg(p,after)
                lift=work-baseline
                excess=max(lift,0)*len(during)
                min_lift=MIN_LIFT[self.pos]
                if lift<min_lift:label='No material lift'
                elif len(during)<2:label='Single game'
                elif len(before)<2:label='Limited baseline'
                elif len(after)<2:label='Return untested'
                elif post-baseline>=max(min_lift,lift*.5):label='Role retained'
                elif post-baseline<min_lift:label='Temporary cover'
                else:label='Partial retention'
                candidates.append((len(during),idx,dict(cover_type=label,incumbent=self.names.get(rival,'Unknown'),
                    cover_weeks=','.join(map(str,during)),role_start=w,role_return=min(later) if later else 0,
                    before_n=len(before),cover_n=len(during),after_n=len(after),before_work=baseline,
                    cover_work=work,after_work=post,cover_excess=excess)))
                break
        # Longest observed exposure, earliest start on a tie. Never select by fantasy performance.
        if candidates:result=max(candidates,key=lambda z:(z[0],-z[1]))[2]
        return result

    def sequences(self,p):
        """First two confirmed absences with increased work. Freeze evidence at three return games."""
        if p not in self.players:return
        active=self.active[p]
        lift=MIN_LIFT[self.pos]
        for idx,w in enumerate(self.weeks):
            for rival in self.players:
                if rival==p or w not in self.absent[rival] or not self.prior_lead(p,rival,idx):continue
                prior=[i for i in self.weeks[:idx] if i in self.active[rival] and i in active][-5:]
                if len(prior)<2:continue
                stretch=[]
                for j in self.weeks[idx:]:
                    if j not in self.absent[rival]:break
                    if j in active:stretch.append(j)
                if len(stretch)<2:continue
                pre=self.avg(p,prior)
                if self.avg(p,stretch[:2])-pre<lift:continue
                # Use incumbent-active games, retaining zeros if the candidate lost his work.
                # Pause when the incumbent is absent again. Never count relief games as a return.
                after=[i for i in self.weeks if i>stretch[-1] and i in self.active[rival]]
                yield dict(lead=rival,prior=prior,out=stretch,after=after[:3],check=after[3:6],first=w)

    def evaluate(self,p,points,threshold):
        """First qualifying cover spell. Use only the first three games back for the signal."""
        event=next(self.sequences(p),None)
        state=dict(role_evidence='No qualifying spell',role_lead='',role_out='',role_after='',
                   role_pre_games=0,role_out_games=0,role_after_games=0,role_hits=np.nan,
                   role_pre_work=np.nan,role_out_work=np.nan,role_after_work=np.nan,
                   role_pre_ppg=np.nan,role_out_ppg=np.nan,role_after_ppg=np.nan)
        if not event:return state
        state['role_lead']=self.names.get(event['lead'],'Unknown')
        for label,k in [('pre','prior'),('out','out'),('after','after')]:
            games=event[k]
            state['role_'+label+'_games']=len(games)
            if label!='pre':state['role_'+label]=','.join(map(str,games))
            if not games:continue
            state['role_'+label+'_work']=self.avg(p,games)
            state['role_'+label+'_ppg']=sum(points.get(i,0) for i in games)/len(games)
        if len(event['after'])<3:status='Return untested'
        else:
            held=state['role_after_work']-state['role_pre_work']>=MIN_LIFT[self.pos]
            hits=sum(points.get(i,0)>=threshold[i] for i in event['after'])
            state['role_hits']=int(hits)
            if held and hits>=2:status='Role and production held'
            elif held:status='Workload held'
            elif hits>=2:status='Production held'
            else:status='Temporary cover'
        state['role_evidence']=status
        return state

def practice_out(path,cut,normalize,team_code):
    import json
    if not path.exists():return {},set()
    obj=json.loads(path.read_text(encoding='utf-8-sig'))
    out=defaultdict(set)
    observed=set()
    for k,entries in obj.items():
        wk=int(k)
        if wk>cut:continue
        if entries:observed.add(wk)
        for x in entries.values():
            desc=(x.get('inj') or '').lower()
            if (x.get('gs') or '').lower()!='out' or any(word in desc for word in ('rest','personal','non-injury','suspend')):continue
            out[team_code(x.get('tm') or ''),normalize(x.get('name') or '')].add(wk)
    return out,observed

def live_roles(w,s,games,practice,week,normalize,team_code):
    out,seen=practice_out(practice,week,normalize,team_code)
    names=w.groupby('pid').display_name.last().to_dict()
    wk=games.groupby('team').week.apply(list)
    team=w.sort_values('week').groupby('pid').team.last()
    rates={'half':0.,'ppr':.5,'std':-.5}
    thresholds={(pos,k,f):(v.half+v.rec*rate).nlargest({'RB':24,'WR':36,'TE':12,'QB':12}[pos]).min()
                for (pos,k),v in w.groupby(['pos','week']) for f,rate in rates.items()}
    active=defaultdict(dict)
    for a in s.itertuples():active[a.team,a.pid][a.week]=a.offense_pct
    rows=[]
    for (tm,pos),group in w.groupby(['team','pos']):
        counts=defaultdict(dict)
        points=defaultdict(dict)
        for a in group.itertuples():
            counts[a.pid][a.week]=a.car+(a.att if pos=='QB' else a.tgt)
            points[a.pid][a.week]=(a.half,a.rec)
        snaps={p:active[tm,p] for p in counts}
        out_weeks={p:out.get((tm,normalize(names[p])),()) for p in counts}
        room=Room(pos,wk[tm],counts,snaps,out_weeks,names)
        for p in room.players:
            if team[p]!=tm:continue
            data={}
            for f,rate in rates.items():
                values={i:h+rate*rec for i,(h,rec) in points[p].items()}
                result=room.evaluate(p,values,{i:thresholds[pos,i,f] for i in room.weeks})
                if f=='half':data.update(result)
                for k in ('role_evidence','role_hits','role_pre_ppg','role_out_ppg','role_after_ppg'):
                    data[f+'_'+k]=result[k] if seen or k!='role_evidence' else 'Reports unavailable'
            if not seen:data['role_evidence']='Reports unavailable'
            data['reports_seen']=len(set(wk[tm])&seen)
            early,late=room.weeks[:-5],room.weeks[-5:]
            data['team_at_cut']=tm
            data['early_work']=room.avg(p,early)
            data['late_work']=room.avg(p,late)
            others=[r for r in room.players if r!=p]
            rival=max(others,key=lambda r:room.avg(r,room.weeks),default=None)
            data['top_peer']=names.get(rival,'')
            data['peer_played']=len(room.active.get(rival,set()).intersection(late))
            data['recent_with_peer']=room.avg(p,room.active.get(rival,set()).intersection(late))
            rows.append(dict(pid=p,**data))
    return pd.DataFrame(rows).set_index('pid')
