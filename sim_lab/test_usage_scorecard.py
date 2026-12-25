import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from miss_scorecard import split
from usage_scorecard import collect, decision_grades, read_snapshot, grade
from contextlib import redirect_stdout
from io import StringIO


class UsageGrading(unittest.TestCase):
    def setUp(self):
        self.kicks={'16':{'BUF':'2026-12-25T18:00Z'}}
        self.row=dict(tm='BUF',pos='TE',name='Receiver',lockedAt='2026-12-25T17:59Z',
                      mean=99,jsNoUse=100,jsMean=40,propMean=30,tun={'wa':.9},
                      usagePair=dict(v=1,model=9,modelOff=8,final=10,finalOff=9.8,withoutTE=9.5))
        self.snap=dict(season=2026,week=16,preset='half',players=[self.row])
        self.results=({(16,'receiver','BUF'):dict(fpts=12,rec=4)},{(16,'receiver'):60},{(16,'BUF')})

    def test_repriced_pair_wins_over_legacy_and_sampling(self):
        row=collect(self.snap,self.kicks,self.results)[0][0]
        self.assertEqual([row[k] for k in ['model','modelOff','final','finalOff','withoutTE']],[9,8,10,9.8,9.5])
        self.snap['preset']='ppr'
        self.assertEqual(collect(self.snap,self.kicks,self.results)[0][0]['actual'],14)
        self.snap['preset']='std'
        self.assertEqual(collect(self.snap,self.kicks,self.results)[0][0]['actual'],10)

    def test_reference_and_range_are_paired_only_when_available(self):
        self.row['usagePair']['withoutReference']=9.75
        self.row.update(p10=0,p90=17,rangeAudit=dict(v=1,lo=2,hi=15,zero=.15))
        def graded():
            return collect(self.snap,self.kicks,self.results)[0][0]
        self.assertEqual(graded()['withoutReference'],9.75)
        self.assertEqual(graded()['band'],[0,17,2,15,.15])
        self.row['rangeAudit']['zero']=1.3
        self.row['usagePair']['withoutReference']=float('nan')
        self.assertNotIn('band',graded())
        self.assertNotIn('withoutReference',graded())
        self.row['rangeAudit']['zero']=.15
        self.snap['preset']='ppr'
        self.assertNotIn('band',graded())

    def test_bad_pairs(self):
        for pair in [None,{'v':0},{'v':1},dict(self.row['usagePair'],model=float('nan'))]:
            r=dict(self.row,usagePair=pair)
            self.assertFalse(collect(dict(self.snap,players=[r]),self.kicks,self.results)[0])
        self.row['lockedAt']=self.kicks['16']['BUF']
        self.assertFalse(collect(self.snap,self.kicks,self.results)[0])

    def test_context_grades_do_not_mix_qbs_with_usage(self):
        self.row.update(pos='QB',usagePair=dict(v=1,final=11,withoutForm=10))
        qb=collect(self.snap,self.kicks,self.results)[0]
        self.assertEqual(len(qb),1)
        self.row['usagePair']['withoutForm']=float('nan')
        self.assertFalse(collect(self.snap,self.kicks,self.results)[0])
        self.row.update(pos='TE',usagePair=dict(v=1,model=8,modelOff=7,final=10,finalOff=9,withTEChances=9,withoutWind=11))
        te=collect(self.snap,self.kicks,self.results)[0]
        self.assertNotIn('withoutWind',te[0])
        self.row.update(pos='RB')
        rb=collect(self.snap,self.kicks,self.results)[0]
        self.assertNotIn('withTEChances',rb[0])
        text=StringIO()
        with redirect_stdout(text):
            grade(qb+te+rb)
        self.assertIn('QB form n=1   MAE 1.0000 vs 2.0000',text.getvalue())
        self.assertIn('TE chances (shadow) n=1   MAE 3.0000 vs 2.0000',text.getvalue())
        self.assertIn('RB wind n=1   MAE 2.0000 vs 1.0000',text.getvalue())
        self.assertRegex(text.getvalue(),r'ALL\s+final\s+all\s+n=\s+2\b')

    def test_decisions_require_two_comparable_games(self):
        a=dict(week=16,team='BUF',opp='KC',kickoff='early',actual=17,final=10,
               withoutReference=9,band=[0,17,2,15,.15])
        b=dict(a,team='SEA',opp='NYJ',actual=3,final=9,withoutReference=9.5)
        points,brier=list(decision_grades([a,b]))[0]
        self.assertEqual(points,14)
        self.assertLess(brier,.25)
        for patch in [dict(kickoff='late'),dict(week=15),dict(team='KC'),dict(withoutReference=10)]:
            self.assertFalse(list(decision_grades([a,dict(b,**patch)])))

    def test_zero_points_only_with_snaps_and_team_result(self):
        self.assertEqual(collect(self.snap,self.kicks,({},self.results[1],self.results[2]))[0][0]['actual'],0)
        self.assertFalse(collect(self.snap,self.kicks,({},{},self.results[2]))[0])
        self.assertFalse(collect(self.snap,self.kicks,({},self.results[1],set()))[0])

    def test_prefer_on_time_original_and_skip_late(self):
        with TemporaryDirectory() as tmp:
            folder=Path(tmp)
            (folder/'usage_pairs').mkdir()
            main=folder/'simlab_snapshot_w16.json'
            backup=folder/'usage_pairs'/'paired_w16.json'
            group=[dict(self.row,backup=True,lockedAt='2026-12-25T17:00Z')]
            backup.write_text(json.dumps(dict(self.snap,teams={'BUF':group})))
            self.assertEqual(read_snapshot(folder,16,self.kicks)['players'],group)
            main.write_text(json.dumps(self.snap))
            self.assertEqual(read_snapshot(folder,16,self.kicks),self.snap)
            self.row['lockedAt']='2026-12-25T18:01Z'
            main.write_text(json.dumps(self.snap))
            self.assertEqual(read_snapshot(folder,16,self.kicks)['players'],group)
            self.assertEqual(json.loads(main.read_text()),self.snap)

    def test_parts_reconcile_and_degrade_without_snaps(self):
        for participation in [1,.4,1.2]:
            parts=split(12,dict(ry=45,rec=3,rtd=.4),dict(fpts=8.4,ry=21,ra=6,tgt=5,rec=3),[],.8,participation)
            self.assertAlmostEqual(sum(parts.values()),-3.6)
            if participation==1:self.assertEqual(parts['playing_time'],0)

if __name__=='__main__':unittest.main()
