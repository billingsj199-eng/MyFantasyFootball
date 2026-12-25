"""Offline decision tests. No task execution, alerts, state writes or production edits."""
import sys
import unittest
from copy import deepcopy
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parent))
import gameday_update as gd

class GameDay(unittest.TestCase):
    def setUp(self):
        self.kick=datetime(2026,12,27,18,tzinfo=timezone.utc)
        self.near=[(self.kick,['ARI @ NO'])]
        self.clubs={'ARI','NO','TB','ATL'}
        self.fresh={'roster':{t:'r' for t in self.clubs},'reports':{t:'p' for t in self.clubs}}
        self.inputs=dict(deepcopy(self.fresh),practiceWeek=16,practiceAt=self.ts(69),rosterAt=self.ts(68),injuriesAt=self.ts(70))
        self.data={'updated':self.ts(62),'currentWeek':16,'gameDayInputs':self.inputs}
        self.state={}
        self.fetches=0
        self.blocked=False
    def ts(self,m):return (self.kick-timedelta(minutes=m)).isoformat()
    def fetch(self):
        self.fetches+=1
        return self.fresh
    def decisions(self,m):
        now=self.kick-timedelta(minutes=m)
        with patch.object(gd,'log'):
            return [r[-2] for r in gd.check_slots(now,self.near,self.data,self.state,self.blocked,self.fetch)]
    def test_commit_after_old_pull_is_stale(self):
        for field in ('rosterAt','practiceAt','injuriesAt'):
            prior=self.inputs[field]
            self.inputs[field]=self.ts(93)
            self.assertEqual(self.decisions(60),['first'])
            self.inputs[field]=prior
    def test_missing_inputs(self):
        del self.data['gameDayInputs']
        self.assertEqual(self.decisions(82),['first'])
    def test_week_mismatch(self):
        self.inputs['practiceWeek']=15
        self.assertEqual(self.decisions(55),['first'])
    def test_bad_dates(self):
        for t in [None,'yesterday',self.ts(-10),'2026-12-27T13:00']:
            self.inputs['rosterAt']=t
            self.assertEqual(self.decisions(55),['first'])
    def test_unchanged_and_other_team(self):
        self.fresh['reports']['TB']='out'
        self.assertEqual(self.decisions(27),[None])
        self.assertEqual(self.fetches,1)
    def test_late_scratch_and_reactivation(self):
        self.fresh['roster']['ARI']='out'
        self.assertEqual(self.decisions(24),['final'])
        self.inputs['roster']['ARI']='out'
        self.assertEqual(self.decisions(21),[None])
        self.fresh['roster']['ARI']='active'
        self.assertEqual(self.decisions(18),['final'])
    def test_practice_change(self):
        self.fresh['reports']['NO']='out'
        self.assertEqual(self.decisions(25),['final'])
    def test_blocked_and_locked(self):
        self.fresh['roster']['NO']='out'
        for m in [95,44,14,0,-20]:
            self.assertEqual(self.decisions(m),[None])
        self.blocked=True
        self.assertEqual(self.decisions(27),[None])
        self.assertEqual(self.fetches,0)
    def test_missing_feed(self):
        self.fetch=lambda:1/0
        self.assertEqual(self.decisions(27),['final'])
    def test_overlapping_slots(self):
        self.near.append((self.kick+timedelta(minutes=5),['TB @ ATL']))
        self.fresh['roster']['TB']='out'
        self.assertEqual(self.decisions(20),[None,'final'])
        self.assertEqual(self.fetches,1)
    def test_retry_throttled(self):
        self.fresh['roster']['ARI']='out'
        self.state={'tries':{self.kick.isoformat():{'final':[(self.kick-timedelta(minutes=27)).timestamp()]}}}
        self.assertEqual(self.decisions(24),[None])
        self.assertEqual(self.decisions(18),['final'])
        self.state['tries'][self.kick.isoformat()]['final']=[0,1,2]
        self.assertEqual(self.decisions(15),[None])
    def test_alert_once_then_final(self):
        self.inputs['rosterAt']=None
        self.assertEqual(self.decisions(50),['alert'])
        self.state={'alerted':[self.kick.isoformat()],'tries':{self.kick.isoformat():{'first':[0,1,2]}}}
        self.assertEqual(self.decisions(25),['final'])
    def test_team_aliases(self):
        self.assertEqual(gd.inputs.opponents(['JAC @ WSH','LA @ SEA']),{'JAX','WAS','LAR','SEA'})
    def test_real_status_fields(self):
        p={'J Doe':{'pos':'TE','tm':'LA','pr':'LP','gs':'Questionable'}}
        old=gd.inputs.reports(p)
        p['J Doe']['gs']='Out'
        self.assertNotEqual(old,gd.inputs.reports(p))
        self.assertIn('LAR',old)
        with self.assertRaises(ValueError):gd.inputs.roster({})
if __name__=='__main__':unittest.main()
