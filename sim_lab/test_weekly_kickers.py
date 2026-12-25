"""Run python -m unittest test_weekly_kickers in Sim Lab, without network access."""
import unittest
from datetime import datetime, timezone
from weekly_kickers import resolve, choose, key

START = 'Chris Boswell'
BACKUP = 'Michael Badgley'
CHART = {'PIT': {'K': [START]}}
KICKS = {'15': {'PIT': '2026-12-20T18:00Z'}, '16': {'PIT': '2026-12-27T18:00Z'}, '17': {'PIT': '2027-01-03T18:00Z'}}
ELEVATION = {'date': '2026-12-26T08:00Z', 'description': 'Elevated K Michael Badgley and LB Marte Mapu from the practice squad.'}


def player(name, status='Active'):
    return {'position': {'abbreviation': 'PK'}, 'displayName': name, 'id': '3123052', 'status': {'name': status}}


class KickerTests(unittest.TestCase):
    def sim(self, gs='Out', ps=True, moves=(), day=26, hour=17, prev=None, chart=CHART, injured=None,
            report_week=16, espn=None, late=False):
        def get(path):
            if path.startswith('injuries'):
                return {'injuries': [{'id': '23', 'injuries': espn or []}]}
            if path.startswith('transactions'):
                return {'transactions': list(moves)}
            return {'team': {'id': '23'}, 'athletes': [
                {'position': 'specialTeam', 'items': [player(START)] + ([] if ps else [player(BACKUP)])},
                {'position': 'practiceSquad', 'items': [player(BACKUP, 'Practice Squad')] if ps else []}]}
        report = {START: {'gs': gs, 'tm': 'PIT'}}
        if injured:
            report[injured] = {'gs': 'Out', 'tm': 'PIT'}
        return resolve(chart, KICKS, {'week': report_week, 'players': report},
                       {'players': {START: 'Back, Out'} if late else {}}, prev or {},
                       datetime(2026, 12, day, hour, tzinfo=timezone.utc), get)

    def test_confirmed_active_k2_and_off_chart(self):
        for chart in (CHART, {'PIT': {'K': [START, BACKUP]}}):
            p = self.sim(ps=False, chart=chart)['teams']['PIT']
            self.assertEqual((p['name'], p['out']), (BACKUP, START))

    def test_elevation_and_reversion(self):
        p = self.sim(moves=[ELEVATION])['teams']['PIT']
        self.assertEqual((p['name'], p['source']), (BACKUP, 'transaction'))
        release = dict(date='2026-12-26T13:00Z', description='Reverted K Michael Badgley to the practice squad.')
        self.assertNotIn('name', self.sim(moves=[release, ELEVATION])['teams']['PIT'])

    def test_no_guess_from_practice_squad_or_stale_move(self):
        old = dict(ELEVATION, date='2026-12-19T08:00Z')
        signed = dict(ELEVATION, description='Signed K Michael Badgley to the practice squad.')
        for moves in ([], [old], [signed]):
            self.assertEqual(self.sim(moves=moves)['teams']['PIT'], {'out': START})
        self.assertNotIn('name', self.sim(ps=False, injured=BACKUP)['teams']['PIT'])

    def test_no_previous_week_or_questionable_replacement(self):
        for gs in ('Doubtful', 'Questionable', ''):
            self.assertEqual(self.sim(gs=gs, moves=[ELEVATION], late=True)['teams'], {})
        self.assertEqual(self.sim(report_week=15, ps=False, late=True)['teams'], {})
        self.assertEqual(self.sim(day=29, ps=False, late=True)['teams'], {})

    def test_late_out_and_postkick_freeze(self):
        p = self.sim(gs='Questionable', day=27, hour=17, late=True, moves=[ELEVATION])
        self.assertEqual(p['teams']['PIT']['name'], BACKUP)
        self.assertEqual(self.sim(gs='', day=27, hour=19, prev=p), p)
        self.assertEqual(self.sim(gs='', day=29, prev=p)['teams'], {})

    def test_espn_current_week_not_old_out(self):
        news = dict(status='Out', athlete=player(START), date='2026-12-25T19:00Z')
        self.assertEqual(self.sim(gs='', ps=False, espn=[news])['teams']['PIT']['name'], BACKUP)
        self.assertEqual(self.sim(gs='', ps=False, espn=[dict(news, date='2026-12-19T19:00Z')])['teams'], {})

    def test_active_game_status_prevents_a_stale_tag_and_insurance_elevation_from_taking_over(self):
        active = dict(status='Active', athlete=player(START), date='2026-12-27T16:40Z')
        got = self.sim(gs='Questionable', day=27, hour=17, late=True, moves=[ELEVATION], espn=[active])
        self.assertEqual(got['teams'], {})

    def test_no_arbitrary_choice_or_double_assignment(self):
        people = {key(n): dict(name=n, id='1', status='active', active=True) for n in [BACKUP, 'Other Kicker']}
        self.assertIsNone(choose(START, [START], people, {}, set(), set()))
        self.assertIsNone(choose(START, [START], people, {}, {key(BACKUP)}, {key('Other Kicker')}))
        self.assertEqual(choose(START, [START, BACKUP], people, {}, set(), set())['name'], BACKUP)


if __name__ == '__main__':
    unittest.main()
