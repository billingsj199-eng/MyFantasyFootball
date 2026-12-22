// The draft view receives private data only from a mounted admin board. No storage or network requests.
(function () {
  'use strict';
  function node(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }
  function button(label, click, cls) {
    const b = node('button', cls || 'rv-control', label);
    b.type = 'button';
    b.addEventListener('click', click);
    return b;
  }
  function shell(host, kind, title) {
    const box = node('details', 'rv-panel rv-' + kind);
    const top = node('summary', 'rv-summary');
    const info = node('span', 'rv-info');
    const body = node('div', 'rv-body');
    top.append(node('strong', '', title), info);
    box.append(top, body);
    host.append(box);
    return {box, info, body};
  }
  function card(r, slot, stat, sub) {
    const b = button('', r.open, 'rv-player');
    b.append(node('span', 'rv-slot', slot));
    const who = node('span', 'rv-who');
    who.append(node('strong', '', r.name), node('small', '', sub));
    b.append(who, node('span', 'rv-value', stat));
    if (r.rookie) b.classList.add('rv-incoming');
    return b;
  }
  function weekly(host, pack, rows) {
    host.hidden = !rows.length;
    if (!rows.length) { host.replaceChildren(); return; }
    const signature = [pack.year, pack.week, ...rows.map(r => r.name + r.pts)].join('|');
    if (host.firstChild && host.dataset.view === signature) return;
    const wasOpen = host.firstChild?.open;
    host.replaceChildren();
    host.dataset.view = signature;
    const {box, info, body} = shell(host, 'weekly', 'TE start ranks · Week ' + pack.week);
    box.open = !!wasOpen;
    info.textContent = rows.slice(0, 3).map((r, i) => (i + 1) + '. ' + r.name).join('   ·   ');
    body.append(node('p', 'rv-caption', 'Half PPR · In-house projections based on routes, blocking, targets and red-zone usage. This pregame list covers available tight ends with a role forecast. The main table keeps its regular projections.'));
    const grid = node('div', 'rv-grid');
    rows.forEach((r, i) => grid.append(card(r, String(i + 1), r.pts.toFixed(1), r.tm + ' · TE')));
    const missing = pack.missingTeams?.length ? ' No role estimates for ' + pack.missingTeams.join(' or ') + '.' : '';
    body.append(grid, node('p', 'rv-caption', 'Role estimates as of ' + pack.asOf + '.' + missing + ' Players drop off when ruled out or when live scoring begins.'));
  }
  function draft(host, rows, label, isSim) {
    let box = host.querySelector('.rv-draft');
    if (!rows.length) { box?.remove(); return; }
    if (!box) {
      const view = shell(host, 'draft', '2027 draft board');
      box = view.box;
      const controls = node('div', 'rv-controls');
      const size = node('select', 'rv-control');
      size.setAttribute('aria-label', 'Teams per round');
      for (const n of [8, 10, 12, 14, 16]) size.add(new Option(n + ' teams', String(n)));
      size.value = '12';
      const round = node('select', 'rv-control');
      round.setAttribute('aria-label', 'Draft round');
      let rookieOnly = false, blended = false, expanded = false;
      const signed = (x, digits = 1) => (x > 0 ? '+' : '') + x.toFixed(digits);
      const explain = button('Show factors', () => { expanded = !expanded; paint(); });
      const sims = button('Sims', () => { blended = false; paint(); });
      const blend = button('Blend', () => { blended = true; paint(); });
      const modes = node('div', 'rv-modes');
      modes.setAttribute('role', 'group');
      modes.setAttribute('aria-label', 'Draft order');
      modes.append(sims, blend);
      const pos = node('select', 'rv-control');
      pos.setAttribute('aria-label', 'Rookie position');
      for (const p of ['All positions', 'QB', 'RB', 'WR', 'TE']) pos.add(new Option(p, p));
      const rookies = button('Rookies', () => { rookieOnly = !rookieOnly; paint(); });
      const prev = button('‹', () => { round.selectedIndex--; paint(); });
      const next = button('›', () => { round.selectedIndex++; paint(); });
      prev.setAttribute('aria-label', 'Previous round');
      next.setAttribute('aria-label', 'Next round');
      controls.append(modes, size, prev, round, next, pos, rookies, explain);
      const note = node('p', 'rv-caption');
      const grid = node('div', 'rv-grid');
      grid.setAttribute('aria-live', 'polite');
      const guide = node('details', 'rv-guide');
      guide.append(node('summary', '', 'How the board works'));
      for (const text of [
        'Sims ranks projected season points above a replacement player at each position. Team count just regroups the picks. The projection on each card stays the same in both views.',
        'Blend ranks by an experimental overall score in points. Start with value over replacement (VOR), then add the expected points gained above the projection and subtract the expected shortfall. Both averages include zeros on the other side. The adjustment is capped at 15% of projected half-PPR points or 25 points, whichever is lower. It fades out from 75 to 25 projected points.',
        'Production and contract history matter across QB, RB and WR. For RB and WR the model also tests the player’s age, recent scoring, snaps, receiving routes and JM. A second-year player gets six times the JM input of a seventh-year player with the same grade. Missing grades are neutral. Tight ends and rookies keep their Sims values. Their ranges are still shown.',
        'Skill (0–100) summarizes efficiency and workload across three seasons. Recent changes compare the last five team games to earlier games, with less weight for short samples. Usage combines target share, 60% of rush share and a QB passing component. Watch for scoring spikes without more opportunity.',
        'Show factors lists the largest model effects relative to historical averages. Contract dates and possible cap savings are estimates. Savings do not predict a release. The latest injury flags are reminders to check recovery. No automatic points are taken off for a flag.',
        'Risk and upside estimate how often a player falls below 70% or beats 130% of his half-PPR projection. They include missed games, role changes and performance variation. The score uses expected point gains and losses. The percentages describe how often large swings happen.',
        'In a 2019–25 veteran replay, Blend improved average rank correlation in the top 180 but earned less value on the first 60 picks. Keep an eye on both orders, especially in the early rounds.',
        'Pre-draft rookies follow a historical curve for their position. A higher JM score raises expected rookie points. JM already includes draft capital. The model refits each refresh, including players who scored zero. The 10th–90th percentile range uses historical deviations, with more weight on similar scores. Extreme grades have fewer precedents.',
        '1 · Before free agency, veteran roles reflect current usage. 2 · After free agency, updated teams and roles feed the projections. Rookies stay team-neutral in both stages. 3 · After the draft, full simulations can use real picks, destinations and roster competition.'
      ]) guide.append(node('p', 'rv-caption', text));
      view.body.append(controls, note, grid, guide);
      const scoring = node('p', 'rv-caption');
      view.body.append(scoring);
      function paint() {
        const available = isSim && rows.every(r => Number.isFinite(r.blend));
        if (!available) blended = false;
        modes.hidden = !available;
        const scored = available && rows.every(r => Number.isFinite(r.score) && Number.isFinite(r.vor));
        explain.hidden = !blended || !scored || rookieOnly;
        explain.textContent = expanded ? 'Hide factors' : 'Show factors';
        explain.setAttribute('aria-pressed', String(expanded));
        sims.setAttribute('aria-pressed', String(!blended));
        blend.setAttribute('aria-pressed', String(blended));
        const n = +size.value;
        const count = Math.ceil(rows.length / n);
        if (round.length !== count) {
          const start = Math.max(0, round.selectedIndex);
          round.replaceChildren();
          for (let i = 1; i <= count; i++) round.add(new Option('Round ' + i, String(i)));
          round.selectedIndex = Math.min(start, count - 1);
        }
        const at = round.selectedIndex;
        for (const el of [prev, next, round]) el.hidden = rookieOnly;
        pos.hidden = !rookieOnly;
        prev.disabled = at <= 0;
        next.disabled = at + 1 >= count;
        rookies.setAttribute('aria-pressed', String(rookieOnly));
        rookies.textContent = rookieOnly ? 'Back to rounds' : 'Rookies only';
        const batch = node('div');
        const picks = rows.map((r, i) => ({ r, i, original:i }));
        if (blended) {
          picks.sort((a,b) => a.r.blend - b.r.blend);
          picks.forEach((pick, i) => { pick.i = i; });
        }
        const selection = rookieOnly ? picks.filter(x => x.r.rookie && (!pos.selectedIndex || x.r.pos === pos.value)) : picks.slice(at * n, (at + 1) * n);
        for (const {r, i, original} of selection) {
          const slot = (1 + Math.floor(i / n)) + '.' + String(i % n + 1).padStart(2, '0');
          let sub = r.pos + ' · ' + (r.team || 'FA');
          if (r.rookie) {
            const status = r.cls === 'uncertain' ? ' · Entry uncertain' : '';
            sub = r.pos + ' · Rookie · ' + (r.team || [r.school, 'NFL team TBD'].filter(Boolean).join(' · ') + status);
          }
          const b = card(r, slot, Number.isFinite(r.total) ? String(Math.round(r.total)) : '—', sub);
          const who = b.querySelector('.rv-who');
          if (scored) {
            const val = b.querySelector('.rv-value');
            if (blended) {
              val.classList.add('rv-score');
              val.replaceChildren(node('small', '', 'Score'), node('span', '', signed(r.score)));
              who.append(node('small', 'rv-prospect', Math.round(r.total) + ' pts · VOR ' + signed(r.vor)));
            } else {
              val.append(node('small', '', 'VOR ' + signed(r.vor)));
            }
          }
          if (r.rookie) {
            const info = [];
            if (r.jm != null) info.push('JM ' + r.jm.toFixed(1));
            if (r.pick === 'U') info.push('Proj. undrafted');
            else if (r.pick != null) info.push((r.source === 'draft' ? 'Pick #' : 'Proj. #') + r.pick);
            if (info.length) who.append(node('small', 'rv-prospect', info.join(' · ')));
            if (r.low != null && r.high != null) who.append(node('small', '', 'Range ' + Math.round(r.low) + '–' + Math.round(r.high) + ' pts'));
          }
          if (blended) {
            const change = original - i;
            const movement = change > 0 ? '↑' + change : change < 0 ? '↓' + (-change) : '';
            const metrics = node('small', 'rv-metrics');
            if (!r.rookie) metrics.append(node('span', '', 'Skill ' + (r.skill ?? '—')));
            if (r.risk != null) metrics.append(node('span', '', 'Risk ' + r.risk + '%'));
            if (r.upside != null) metrics.append(node('span', '', 'Upside ' + r.upside + '%'));
            who.append(metrics, node('small', change > 0 ? 'rv-up' : change < 0 ? 'rv-down' : '', 'Sims #' + (original+1) + '  ' + movement));
            if (scored && !r.rookie) {
              const c = r.context || {};
              if (r.low != null && r.high != null) who.append(node('small', '', 'Range ' + Math.round(r.low) + '–' + Math.round(r.high) + ' pts'));
              if (c.flag) who.append(node('small', 'rv-watch', c.flag + ' · ' + c.healthAt));
              if (expanded) {
                const line = parts => {
                  const text = parts.filter(Boolean).join(' · ');
                  if (text) who.append(node('small', 'rv-context', text));
                };
                line([r.age != null && 'Age ' + r.age.toFixed(1), c.year && 'Year ' + c.year,
                  c.priorJM != null && 'JM ' + c.priorJM.toFixed(1)]);
                line([c.deal, c.save != null && '$' + c.save.toFixed(2) + 'M saved / $' + c.dead.toFixed(2) + 'M dead']);
                line([c.games && c.games + ' games', c.routes != null && c.routes.toFixed(1) + ' routes/game']);
                line([c.form != null && 'Late ' + signed(c.form) + ' PPG',
                  c.share != null && 'usage ' + signed(c.share) + ' pp', c.snaps != null && 'snaps ' + signed(c.snaps,0) + ' pp']);
                if (c.gain != null && c.loss != null) {
                  line(['Gain ' + c.gain.toFixed(1), 'loss ' + c.loss.toFixed(1), 'net ' + signed(r.tilt)]);
                  line([c.why]);
                } else line(['Sims value retained']);
              }
            }
          }
          b.title = '#' + (i + 1) + ' · ' + r.name + ' · ' + sub;
          batch.append(b);
        }
        grid.replaceChildren(...batch.children);
        grid.scrollTop = 0;
        note.textContent = rookieOnly
          ? selection.length + ' rookies in overall draft order. Picks keep their original round and slot. Pre-draft estimates depend on who declares and where they land.'
          : 'Picks ' + (at * n + 1) + '–' + (at * n + selection.length) + ' · Round and slot on the left, projected season points on the right. Gold marks rookies.';
        if (blended && scored && !rookieOnly) note.textContent = 'Picks ' + (at*n+1) + '–' + (at*n+selection.length) +
          ' · Overall score on the right. Arrows show movement from Sims. Gold marks rookies.';
        note.textContent = (blended ? 'Blend · ' : isSim ? 'Sims · ' : '') + note.textContent;
        scoring.textContent = label + (blended
          ? ' · Experimental. Risk, upside and scoring adjustments use half-PPR outcomes.' +
            (expanded && !rookieOnly && scored ? ' Late changes are per game or percentage points (pp). Cap estimates for 2027 as of ' + (rows.find(r => r.context?.dealAt)?.context.dealAt || 'the last refresh') + '.' : '')
          : isSim ? ' · Original simulation order. Your saved ranks stay separate.' : ' · Edit your order in Jack’s ranks below. Choose Sim model for Sims and Blend.');
      }
      size.addEventListener('change', paint);
      pos.addEventListener('change', paint);
      round.addEventListener('change', paint);
      box.addEventListener('toggle', () => { if (box.open) paint(); });
      box.updateBoard = (players, text, sim) => {
        rows = players;
        label = text;
        isSim = sim;
        if (!isSim) blended = false;
        const waiting = rows.filter(r => r.rookie && !r.team).length;
        view.info.textContent = rows.length + ' players · ' + rows.filter(r => r.rookie).length + ' rookies' +
          (isSim && rows.every(r => Number.isFinite(r.blend)) ? ' · Sims / Blend' : waiting ? ' · ' + waiting + ' awaiting teams' : '');
        if (box.open) {
          const scroll = grid.scrollTop;
          paint();
          grid.scrollTop = scroll;
        }
      };
    }
    box.updateBoard(rows, label, isSim);
  }
  window.MffRankViews = { weekly, draft };
})();
