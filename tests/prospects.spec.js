const {test, expect} = require('@playwright/test');

const split = process.env.MFF_SPLIT === '1';
const logs = page => page.locator('script[src*="college_weekly_1."],script[src*="college_weekly_2."],script[src*="college_weekly_3."]');

async function openProspects(page, width) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.setViewportSize({width, height:850});
  await page.route('https://**/*', r => r.abort());
  await page.addInitScript(() => {
    localStorage.setItem('mff_seen_intro','1');
    localStorage.setItem('mff_board_mode','redraft');
  });
  await page.goto('/#prospect');
  await page.waitForFunction(() => window._pmBuiltData?.().length > 100 && document.querySelectorAll('#pmTbody tr').length > 10);
  return errors;
}

for (const width of [390,1440]) {
  test('Prospects preserves scores, filters and player logs at ' + width + 'px', async ({page}) => {
    const errors = await openProspects(page, width);
    if (split) {
      await expect(logs(page)).toHaveCount(0);
      expect(await page.evaluate(() => Object.keys(window._collegeGamesPlayed).length)).toBeGreaterThan(1000);
    }
    // Exercise the member display on localhost only.
    expect(new URL(page.url()).hostname).toBe('127.0.0.1');
    await page.evaluate(() => { window.hasPremium = () => true; window._authCurrentUser = {uid:'fixture'}; });
    const row = page.locator('#pmTbody [data-pmplayer="Ashton Jeanty"]');
    await page.locator('[data-pmpos="RB"]').click();
    await expect(page.locator('[data-pmpos="RB"]')).toHaveClass(/active/);
    await page.selectOption('#pmDraftClassFilter','2025');
    await page.fill('#pmSearch','Jeanty');
    await expect(row).toBeVisible();
    const compare = page.locator('#pmTbody [data-pmcmp="Ashton Jeanty"]');
    await compare.click();
    await page.locator('#pmToggle').click();
    await expect(compare).toHaveClass(/selected/);
    await compare.click();
    await expect(compare).not.toHaveClass(/selected/);
    for (const score of ['half','std','ppr']) {
      await page.locator('[data-pmscoring="'+score+'"]').click();
      await expect(row).toBeVisible();
    }
    if (split) await expect(logs(page)).toHaveCount(0);
    const snapshot = () => page.evaluate(() => window._pmBuiltData().map(p => [p.name,p.pos,p.gp,p.bestPpg,p.jm,p.jmFloor,p.jmCeil]));
    const before = await snapshot();
    await row.click();
    await expect(page.locator('#cardClose')).toBeVisible();
    await page.waitForFunction(() => window._collegeWeeklyReady);
    await expect(logs(page)).toHaveCount(3);
    await page.locator('#playerCard [data-cardview="prospect"]').click();
    await page.locator('#playerCard [data-cclmode="weekly"]').click();
    await expect(page.locator('#cclYearSelect')).toBeVisible();
    await expect(page.locator('#collegeLogContent tr').nth(2)).toBeVisible();
    await page.locator('#cardClose').click();
    await page.evaluate(() => { window._jmClearCache(); window._pmRebuildSync(); });
    expect(await snapshot()).toEqual(before);
    expect(errors).toEqual([]);
  });
}

test('Prospects still scores from game logs if the counts file is unavailable', async ({page}) => {
  test.skip(!split,'Local unsplit builds always use full logs');
  await page.route('**/college_games_played.js*',r => r.abort());
  const errors = await openProspects(page, 390);
  await expect(logs(page)).toHaveCount(3);
  expect(await page.evaluate(() => window._collegeWeeklyReady)).toBe(true);
  expect(errors).toEqual([]);
});

test('College mode after Prospects waits for weekly clues', async ({page}) => {
  const errors = await openProspects(page, 390);
  await page.evaluate(() => switchPage('games'));
  await page.waitForFunction(() => window.MffArcade);
  await page.click('[data-games-tab="guesswho"]');
  await page.click('#gwModeCollege');
  await page.waitForFunction(() => window._collegeWeeklyReady && window._gwGetPoolCollege?.()?.length > 100);
  await expect(page.locator('#gwInput')).toBeEnabled();
  await expect(logs(page)).toHaveCount(3);
  expect(errors).toEqual([]);
});

test('Drafted players and transfers carry all their college seasons', async ({page}) => {
  const errors = await openProspects(page, 1440);
  const got = await page.evaluate(() => {
    const out = {};
    window._pmBuiltData().forEach(p => { (out[p.name] = out[p.name] || []).push([p.pos, p.draftYr, p.dr, p.numSeasons]); });
    return out;
  });
  // [position, draft class, pick, college seasons] - each one listed exactly once.
  const want = {
    'Mike Williams': ['WR', 2017, 7, 4], 'Adam Shaheen': ['TE', 2017, 45, 3], 'Chad Kelly': ['QB', 2017, 253, 3],
    "De'Angelo Henderson Sr.": ['RB', 2017, 203, 4], 'Trenton Cannon': ['RB', 2018, 204, 4], 'Justin Watson': ['WR', 2018, 144, 4],
    "La'Mical Perine": ['RB', 2020, 120, 4], 'Zach Evans': ['RB', 2023, 215, 3], 'DeWayne McBride': ['RB', 2023, 222, 3],
    'Dillon Gabriel': ['QB', 2025, 94, 6], 'Cam Ward': ['QB', 2025, 1, 5], 'Michael Penix Jr.': ['QB', 2024, 8, 6],
    'Tarik Cohen': ['RB', 2017, 119, 4], 'Chase Edmonds': ['RB', 2018, 134, 4], 'Chris Brooks': ['RB', 2023, 'U', 5]
  };
  for (const n of Object.keys(want)) expect(got[n], n).toEqual([want[n]]);
  // Second spellings and a cornerback that used to sit on the page.
  for (const n of ['Christopher Brooks', 'DeAngelo Henderson', 'Avery Williams']) expect(got[n], n).toBeUndefined();
  expect(errors).toEqual([]);
});

test('Players still in college sit in the class after this season, not among last year\'s undrafted', async ({page}) => {
  // What is typed in on the site for three of them. From before they moved class it no longer counts, from after it does.
  await page.addInitScript(() => {
    const old = '2026-04-16T12:00:00.000Z', later = '2027-01-20T12:00:00.000Z', docs = {
      prospect_draft_capital: { 'Kam Thomas': {dc: '40', ts: old} },
      prospect_bio: { 'Kam Thomas': {draft: '40'}, 'Chase Belcher': {yr: '2026', yrTs: old}, 'Kylon Harris': {draft: '40', draftTs: later} }
    };
    const ref = path => ({
      collection: k => ref(k), doc: k => ref(path + '/' + k), where: () => ref(path), orderBy: () => ref(path), limit: () => ref(path),
      settings() {}, enablePersistence: async () => {}, onSnapshot: () => () => {}, set: async () => {},
      get: async () => {
        const all = Object.entries(docs[path] || {}).map(([id, v]) => ({id, data: () => v}));
        return {exists: false, data: () => undefined, docs: all, empty: !all.length, forEach: f => all.forEach(f)};
      }
    });
    const db = ref(''), auth = {currentUser: null, onAuthStateChanged: f => { queueMicrotask(() => f(null)); return () => {}; }};
    window.firebase = {apps: [{}], app: () => ({}), auth: () => auth, firestore: () => db};
  });
  const errors = await openProspects(page, 1440);
  const got = await page.evaluate(() => {
    const by = {}, pick = {};
    window._pmBuiltData().forEach(p => {
      const last = (COLLEGE_STATS[p.name] || []).reduce((a, b) => b.yr > a.yr ? b : a, {yr: 0});
      (by[p.name] = by[p.name] || []).push([p.pos, p.draftYr, p.numSeasons, last.yr, last.tm]); pick[p.name] = p.dr;
    });
    return { by, pick };
  });
  // [position, draft class, college seasons, the last one and its school] - each one listed exactly once.
  const want = {
    'Kylon Harris': ['WR', 2027, 5, 2026, 'Stephen F. Austin'], 'Justus Ross-Simmons': ['WR', 2027, 5, 2026, 'Syracuse'], 'Kam Thomas': ['WR', 2027, 6, 2026, 'UTEP'],
    'Chase Belcher': ['RB', 2027, 5, 2026, 'Kansas'], 'James Laubstein': ['RB', 2027, 2, 2026, 'New Mexico'], 'Jawaun Northington': ['RB', 2027, 5, 2026, 'Murray State']
  };
  for (const n of Object.keys(want)) expect(got.by[n], n).toEqual([want[n]]);
  expect(got.pick['Kam Thomas']).not.toBe(40);
  expect(got.pick['Kylon Harris']).toBe(40);
  // Game by game: this season next to the older ones, which come from other files.
  const logs = await page.evaluate(async names => { await window._ensureCollegeStatsData(); return names.map(n => [n, ...Object.keys(COLLEGE_WEEKLY[n])]); }, Object.keys(want));
  for (const [n, ...seasons] of logs) expect(seasons, n).toEqual(expect.arrayContaining(['2025', '2026']));
  expect(errors).toEqual([]);
});

test('Undrafted players sit in the class they left college with, not the year of their first NFL stats', async ({page}) => {
  const errors = await openProspects(page, 1440);
  const got = await page.evaluate(() => {
    const list = window._pmBuiltData(), table = window._JM_UDFA_CLASS || {}, played = new Set(D.filter(d => d.career && d.career.length).map(d => d.n)), by = {};
    list.forEach(p => { by[p.name] = [p.draftYr, p.dr, p.age]; });
    return { by, onFile: Object.keys(table).length,
      wrong: list.filter(p => table[p.name] && (p.dr !== 'U' || (played.has(p.name) && p.draftYr !== table[p.name]))).map(p => p.name) };
  });
  // [draft class, pick, age on draft day]. Their first NFL stats came 2 to 5 years after college.
  const want = {
    'Jake Browning': [2019, 'U', 23], 'Shane Buechele': [2021, 'U', 23.3], 'John Wolford': [2018, 'U', 22.5], 'Kurt Benkert': [2018, 'U', 22.8],
    'David Sills V': [2019, 'U', 23.9], 'Cody Thompson': [2019, 'U', 23.3], 'David Wells': [2018, 'U', 23],
    // PFF cannot confirm these: CHECKED_CLASS in scripts/build_pff_inputs.py.
    'Chris Streveler': [2018, 'U', 23.3], "D'Ernest Johnson": [2018, 'U', 22.2], 'Davion Davis': [2019, 'U', 22.5],
    // PFF has him in 2022, when he signed out of another league. His last college season was 2018.
    'KaVontae Turpin': [2019, 'U', 22.5]
  };
  for (const n of Object.keys(want)) expect(got.by[n], n).toEqual(want[n]);
  // Class of 2015 and 2013: the page starts in 2017.
  for (const n of ['Taylor Heinicke', 'DeAndre Carter', 'Tyler Bray']) expect(got.by[n], n).toBeUndefined();
  expect(got.onFile).toBeGreaterThan(400);
  expect(got.wrong).toEqual([]);
  expect(errors).toEqual([]);
});

test('NFL players have a draft age, also when their birthday is on file without the Jr.', async ({page}) => {
  const errors = await openProspects(page, 1440);
  const got = await page.evaluate(() => {
    const ages = () => { window._jmClearCache(); return Object.fromEntries(window.buildProspectData().map(p => [p.name, [p.draftYr, p.age]])); };
    const site = ages();
    // The plain name can be his father's. That gives no believable draft age, so none is shown.
    LEGEND_BIRTH_YEARS['Mecole Hardman'] = '1970-01-01';
    return { site, father: ages()['Mecole Hardman Jr.'] };
  });
  // [draft class, age on draft day]. Birthdays from the NFL's own player list, scripts/sync_nfl_birthdates.py.
  const want = {
    'Pierre Strong Jr.': [2022, 23.4], 'Mecole Hardman Jr.': [2019, 21.1], 'Kevin Austin Jr.': [2022, 22.1], 'Stetson Bennett IV': [2023, 25.5],
    // Had no date at all, or only a year.
    'Lew Nichols': [2023, 21.7], 'River Cracraft': [2017, 22.5], 'John FitzPatrick': [2022, 22.1], 'Andre Baccellia': [2020, 23.3],
    // Drafted in 2023. The site had him a class later, which would make him a year older.
    'Scott Matlock': [2023, 22.8],
    // Turned 26 in his draft year. His birthday must not push him into an earlier class.
    'Quentin Moore': [2026, 25.7]
  };
  for (const n of Object.keys(want)) expect(got.site[n], n).toEqual(want[n]);
  expect(got.father).toEqual([2019, null]);
  expect(errors).toEqual([]);
});

test('A class without picks is ranked against past classes at the same stage', async ({page}) => {
  const errors = await openProspects(page, 1440);
  const got = await page.evaluate(() => {
    const all = window._pmBuiltData(), next = window._NEXT_CLASS, out = {};
    // The next class a second time as a made-up class of 2099: as it is, without its projected picks, and all graded 99.
    const run = patch => window._pmClassGrades(patch ? all.concat(all.filter(p => p.isDevy && p.draftYr === next).map(p => ({...p, draftYr: 2099, ...patch}))) : all);
    const flat = c => ({ noPicks: c.noPicks, grades: [c.overall, ...['QB', 'RB', 'WR', 'TE'].map(pos => c.positions[pos] && c.positions[pos].grade)] });
    Object.entries({ page: run(), same: run({}), none: run({ dr: null }), best: run({ dr: null, jm: 99 }) }).forEach(([k, g]) => {
      out[k] = {}; Object.keys(g).forEach(yr => { out[k][yr] = flat(g[yr]); });
    });
    const chips = Object.fromEntries([...document.querySelectorAll('.pm-class-chip')].map(c => [c.dataset.classyr, c.title.includes('No picks yet')]));
    return { next, out, chips };
  });
  const { page: site, same, none, best } = got.out;
  // With picks it is ranked against drafted classes, exactly like the class it was copied from.
  expect(same[2099]).toEqual(site[got.next]);
  expect(site[got.next].noPicks).toBe(false);
  // Without them it is ranked against the same stage, and the best class there is gets the top grade, not more.
  expect(none[2099].noPicks).toBe(true);
  expect(none[2099].grades).not.toEqual(same[2099].grades);
  expect(best[2099].grades).toEqual([92, 92, 92, 92, 92]);
  // No other class moves, and the page says which classes are ranked this way.
  for (const yr of Object.keys(site)) {
    for (const view of [same, none, best]) expect(view[yr], yr).toEqual(site[yr]);
    for (const g of site[yr].grades) if (g != null) { expect(g).toBeGreaterThanOrEqual(40); expect(g).toBeLessThanOrEqual(92); }
  }
  expect(Object.keys(got.chips).length).toBeGreaterThan(5);
  for (const yr of Object.keys(got.chips)) expect(got.chips[yr], yr).toBe(site[yr].noPicks);
  expect(errors).toEqual([]);
});

test('Names carry the team and what is missing, no reach, steal or crowded tags', async ({page}) => {
  const errors = await openProspects(page, 390);
  await page.evaluate(() => { window.hasPremium = () => true; window._authCurrentUser = {uid:'fixture'}; });
  const read = () => page.evaluate(() => {
    const yr = new Map(window._pmBuiltData().map(p => [p.name, p.draftYr])), rows = [...document.querySelectorAll('#pmTbody .pm-name')];
    return { years: [...new Set(rows.map(n => yr.get(n.dataset.pmplayer)))], tags: rows.flatMap(n => [...n.parentElement.querySelectorAll('span[title]')].map(s => [s.title, s.textContent.trim()])) };
  });
  for (const yr of [2025, 2026, 2027]) {
    await page.selectOption('#pmDraftClassFilter', String(yr));
    await expect.poll(async () => (await read()).years).toEqual([yr]);
    const {tags} = await read();
    // A tag is his team (its own name as the note) or the letters of what isn't on file yet.
    expect(tags.filter(([note, text]) => note !== text && !note.startsWith('Missing: ')), String(yr)).toEqual([]);
    if (yr === 2025) expect(tags.length).toBeGreaterThan(50);
    if (yr === 2027) expect(tags.some(([note]) => note.startsWith('Missing: '))).toBe(true);
  }
  expect(errors).toEqual([]);
});

test('Prospect grade: seasons, film and conference count under any spelling', async ({page}) => {
  const errors = await openProspects(page, 1440);
  const got = await page.evaluate(() => {
    const by = {}; window._pmBuiltData().forEach(p => { by[p.name + ' ' + p.pos] = p; });
    const has = (n, key) => [n + ' / ' + key, by[n] ? by[n].compScores[key] > 0 : 'not listed'];
    const conf = {}; window._pmBuiltData().forEach(p => {
      if (/^(AAC|American|American Athletic)$/.test(p.lastConf) && p.compScores.conf != null) (conf[p.schoolDraftCount || 0] = conf[p.schoolDraftCount || 0] || new Set()).add(Math.round(p.compScores.conf * 10));
    });
    return {
      scored: [has('Harold Fannin Jr. TE', 'prod'), has('Harold Fannin Jr. TE', 'teRec'), has('Ollie Gordon II RB', 'totalColFpts'), has('Pierre Strong Jr. RB', 'totalColFpts'),
        has('DK Metcalf WR', 'pff'), has("Tre' Harris WR", 'pff'), has('Ricky White III WR', 'pff'), has('DK Metcalf WR', 'contested'), has('Harold Fannin Jr. TE', 'yprr')],
      conf: Object.values(conf).map(v => v.size), schools: Object.keys(window._JM_SCHOOL_PICKS || {}).length,
      unknown: [...new Set(window._pmBuiltData().filter(p => /^(SEC|Big Ten|ACC|Big 12)$/.test(p.lastConf)).map(p => p.lastCollege))]
        .filter(c => !((window._SCHOOL_NORM[c] || c).replace(/[.\s]/g, '').toLowerCase() in window._JM_SCHOOL_PICKS)),
      record: ['Jeremiah Smith WR', "Ja'Marr Chase WR", 'Caleb Williams QB'].map(n => by[n] && by[n].schoolDraftCount), leaks: Object.keys(by).filter(n => 'colRows' in by[n] || 'xin' in by[n]).length
    };
  });
  for (const [what, ok] of got.scored) expect(ok, what).toBe(true);
  // One conference, one strength, however the season rows spell it.
  expect(got.conf.length).toBeGreaterThan(1);
  for (const n of got.conf) expect(n).toBe(1);
  // School draft record: picks at his position in the 11 drafts up to two years before his own, so later ones never count.
  expect(got.schools).toBeGreaterThan(150);
  expect(got.record).toEqual([14, 10, 3]);
  expect(got.unknown).toEqual([]);   // a big school whose spelling matches no row would read as "never had a pick"
  expect(got.leaks).toBe(0);
  expect(errors).toEqual([]);
});

test('Prospect grade: a small change in one input never jumps the grade', async ({page}) => {
  const errors = await openProspects(page, 1440);
  const moved = await page.evaluate(() => {
    const grades = () => { window._jmClearCache(); return new Map(window.buildProspectData().map(p => [p.name + ' ' + p.pos, p])); };
    const base = grades(), names = [...new Set([...base.values()].map(p => p.name))], out = {};
    const nudge = (what, table, change) => {
      const keep = {};
      names.forEach(n => { const v = table[n] == null ? null : change(table[n], n); if (v != null) { keep[n] = table[n]; table[n] = v; } });
      let most = 0, who = null, touched = 0;
      grades().forEach((p, k) => { const d = base.has(k) ? Math.abs(p.jm - base.get(k).jm) : 0; if (d) touched++; if (d > most) { most = d; who = k; } });
      Object.assign(table, keep); out[what] = {most, who, touched};
    };
    // Same calendar year only: with no combine entry the draft class is guessed from the birth year (live, the bio edits set it).
    nudge('18 days older', LEGEND_BIRTH_YEARS, b => /^\d{4}-(\d\d-\d\d)$/.test(b) && b.slice(5) > '01-18' ? new Date(Date.parse(b) - 18 * 864e5).toISOString().slice(0, 10) : null);
    nudge('a tenth of RAS', COMBINE_DATA, c => +c.ras > 0 && +c.ras < 9.9 ? {...c, ras: +c.ras + 0.1} : null);
    nudge('one pound', COMBINE_DATA, c => +c.wt ? {...c, wt: +c.wt + 1} : null);
    nudge('one pick later', COMBINE_DATA, c => typeof c.draft === 'number' && c.draft > 3 ? {...c, draft: c.draft + 1} : null);
    nudge('a quarter point a game', COLLEGE_STATS, c => Array.isArray(c) ? c.map(s => s.pa > 50 ? {...s, py: (s.py || 0) + 6.25 * (s.gp || 12)} : s.ra > 50 ? {...s, ry: (s.ry || 0) + 2.5 * (s.gp || 12)} : {...s, rcy: (s.rcy || 0) + 2.5 * (s.gp || 12)}) : null);
    return out;
  });
  const limit = {'18 days older': 1.5, 'a tenth of RAS': 1, 'one pound': 1, 'one pick later': 2, 'a quarter point a game': 6};   // the old cutoffs moved players 4 to 23 points
  for (const what of Object.keys(limit)) {
    expect(moved[what].touched, what).toBeGreaterThan(100);
    expect(moved[what].most, what + ' ' + moved[what].who).toBeLessThan(limit[what]);
  }
  expect(errors).toEqual([]);
});

test('Prospect grade: weights add to one, every grade is a number, thin files are flagged', async ({page}) => {
  const errors = await openProspects(page, 1440);
  const got = await page.evaluate(() => {
    const list = window._pmBuiltData(), graded = list.filter(p => p.jm != null), ok = v => Number.isFinite(v) && v >= 0 && v <= 100;
    return {
      sums: [window._JM_WEIGHTS, window._JM_CEILING_WEIGHTS].flatMap(t => ['QB', 'RB', 'WR', 'TE'].map(p => Object.values(t[p]).reduce((a, b) => a + b, 0)))
        .concat(graded.map(p => Object.values(p.compWeights).reduce((a, b) => a + b, 0))),
      graded: graded.length, bad: graded.filter(p => ![p.jm, p.jmFloor, p.jmCeil, p.dataCoverage].every(ok) || p.jmFloor > p.jm || p.jmCeil < p.jm || Object.values(p.compScores).some(v => v != null && !ok(v))).map(p => p.name),
      zeroFilm: graded.filter(p => p.compScores.pff === 0 || p.compScores.pffRecv === 0).map(p => p.name),
      halfFilm: graded.filter(p => p.pos === 'RB' && (p.pffRush == null) !== (p.pffGrade == null)).map(p => p.name),
      film: ['QB', 'RB', 'WR', 'TE'].map(pos => { const l = graded.filter(p => p.pos === pos && p.draftYr >= 2018 && typeof p.dr === 'number'); return l.filter(p => p.pffGrade != null).length / l.length; }),
      flagged: graded.filter(p => p.lowConfidence).length, wrong: graded.filter(p => p.lowConfidence !== (p.dataCoverage < 50) && p.dataCoverage !== 50).map(p => p.name)
    };
  });
  for (const sum of got.sums) expect(Math.abs(sum - 1)).toBeLessThan(0.001);
  expect(got.graded).toBeGreaterThan(1500);
  expect(got.bad).toEqual([]);
  // Film on file for nearly every pick, and where it is missing it is a blank, never a zero (72 backs of 2026 were).
  expect(got.zeroFilm).toEqual([]);
  expect(got.halfFilm).toEqual([]);
  for (const share of got.film) expect(share).toBeGreaterThan(0.85);
  expect(got.wrong).toEqual([]);
  expect(got.flagged).toBeGreaterThan(5);
  expect(got.flagged).toBeLessThan(150);
  // The points column only exists where a position has points. (Member display, localhost only.)
  expect(new URL(page.url()).hostname).toBe('127.0.0.1');
  await page.evaluate(() => { window.hasPremium = () => true; window._authCurrentUser = {uid:'fixture'}; });
  const heads = async pos => { await page.locator('[data-pmpos="' + pos + '"]').click(); return /RISK/.test(await page.locator('#pmThead').innerText()); };
  expect(await heads('RB')).toBe(true);
  expect(await heads('WR')).toBe(false);
  expect(errors).toEqual([]);
});
