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
  // This selector belongs to the private panel. It never mutates the global scoring controls.
  function draftSettings(size, repaint) {
    const engine=window.MffDraftFormat;
    const controls=node('div','rv-controls rv-league');
    const source=node('select','rv-control rv-source');
    source.setAttribute('aria-label','Draft league');
    const edit=node('details','rv-edit'),fields=node('div','rv-fields'),summary=node('summary','','Lineup & scoring');
    const description=node('small','rv-context');
    edit.append(summary,fields);
    controls.append(source,edit,description);
    let ctx={},profile=null,latest='',initial=true,custom=null;
    const inputs={};
    const labels={QB:'QB',RB:'RB',WR:'WR',TE:'TE',FLEX:'Flex',SF:'Superflex',WRRB:'RB / WR',WRTE:'WR / TE',BN:'Bench',ppr:'Per catch',tep:'TE extra',passTd:'Pass TD'};
    const field=(title,el)=>{
      const label=node('label','',title);
      el.className='rv-control';
      label.append(el);
      fields.append(label);
    };
    const type=node('select');
    type.add(new Option('Redraft','set'));type.add(new Option('Best ball','best'));
    field('Format',type);
    for(const [k,title] of Object.entries(labels)){
      const input=node('input');
      input.type='number';input.min=engine.limits[k][0];input.max=engine.limits[k][1];
      input.step=['ppr','tep','passTd'].includes(k)?'0.05':'1';
      field(title,input);inputs[k]=input;
    }
    const manual=()=>{
      const s=engine.settings({...Object.fromEntries(Object.entries(inputs).map(([k,x])=>[k,x.value])),bb:type.value==='best',teams:+size.value});
      if(engine.starters(s)) {
        custom=s;source.value='custom';apply(true);
      } else {
        description.textContent='Choose at least one QB, RB, WR, TE or flex slot.';
        return;
      }
    };
    fields.addEventListener('change',manual);
    source.onchange=()=>{
      if(source.value==='custom'){custom={...profile};edit.open=true}
      else edit.open=false;
      apply(true);
    };
    function apply(changed){
      const choice=source.value;
      const base={...engine.standard,SF:ctx.sf?1:0,ppr:({std:0,half:.5,ppr:1})[ctx.scoring]??.5};
      const explicit=ctx.leagues?.find(l=>'lg:'+l.leagueId===choice);
      const league=explicit||(choice==='auto'?ctx.selected:null);
      const vor=choice==='auto'&&ctx.custom;
      const raw=choice==='original'||(choice==='auto'&&!league&&!vor&&!(ctx.sf&&base.ppr!==.5));
      profile=league?engine.fromLeague(league):choice==='bbm'?engine.bbm:choice==='custom'&&custom?custom:
        engine.settings(vor?{...base,...vor,SF:vor.SF||(ctx.sf?1:0)}:base);
      const s=profile;
      const tag=[s.QB+' QB',s.RB+' RB',s.WR+' WR',s.TE+' TE',s.FLEX+' FLEX',s.SF&&s.SF+' SF',
        s.WRRB&&s.WRRB+' RB/WR',s.WRTE&&s.WRTE+' WR/TE',s.BN+' bench'].filter(Boolean).join(' · ');
      const score=[s.ppr===.5?'Half PPR':s.ppr===1?'PPR':s.ppr===0?'Standard':s.ppr+' PPR',s.tep&&'+'+s.tep+' TE premium',s.passTd+' pt pass TD'].filter(Boolean).join(' · ');
      const total=engine.starters(s)+s.BN;
      const title=raw?'Original file':(s.bb?'Best ball':'Redraft')+' · '+score;
      const caption=raw?'File projections · '+total+' offensive rounds for Curve':title+' · '+tag+' · '+total+' offensive rounds';
      description.textContent=caption;
      const token=JSON.stringify([choice,league?.leagueId,s,raw]);
      if(latest!==token||changed){
        size.value=String(s.teams);type.value=s.bb?'best':'set';
        for(const [k,input] of Object.entries(inputs))input.value=s[k];
        latest=token;
      }
      const old=controls.active;
      controls.active={s,raw,title,league,customScore:s.passTd!==4||s.tep!==0||![0,.5,1].includes(s.ppr)};
      if(changed||initial||old?.raw!==raw||old?.s.bb!==s.bb){
        initial=false;repaint(controls.active,changed);
      }
    }
    controls.update=next=>{
      ctx=next||{};
      const options=[['auto',ctx.selected?'Auto · '+(ctx.selected.name||'Rankings league'):ctx.custom?'Auto · VOR settings':'Auto · Rankings'],
        ['bbm','BBM · 12 teams'],['custom','Custom league'],['original','Original file']];
      for(const lg of ctx.leagues||[])options.push(['lg:'+lg.leagueId,lg.name||lg.leagueId]);
      const signature=JSON.stringify(options);
      if(source._signature!==signature){
        const prev=source.value;
        source.replaceChildren(...options.map(([v,n])=>new Option(n,v)));
        if(options.some(([v])=>v===prev))source.value=prev;
        source._signature=signature;
      }
      apply(false);
    };
    controls.resize=()=>{custom={...profile,teams:+size.value};source.value='custom';apply(true)};
    return controls;
  }
  function draft(host, rows, label, isSim, context) {
    let box = host.querySelector('.rv-draft');
    if (!rows.length) { box?.remove(); return; }
    if (!box) {
      const view = shell(host, 'draft', '2027 draft board');
      box = view.box;
      const controls = node('div', 'rv-controls');
      const size = node('select', 'rv-control');
      size.setAttribute('aria-label', 'Teams per round');
      for (let n=2;n<=32;n++) size.add(new Option(n + ' teams', String(n)));
      size.value = '12';
      const round = node('select', 'rv-control');
      round.setAttribute('aria-label', 'Draft round');
      let rookieOnly = false, blended = false, expanded = false;
      const signed = (x, digits = 1) => (x > 0 ? '+' : '') + x.toFixed(digits);
      const explain = button('Show factors', () => { expanded = !expanded; paint(); });
      let curved=false;
      const sims = button('Sims', () => { curved=blended=false; paint(); });
      const blend = button('Blend', () => { curved=false; blended=true; paint(); });
      const curve = button('Curve', () => { curved=blended=true; paint(); });
      const engine=window.MffDraftFormat;
      const setup=engine&&draftSettings(size,(next,changed)=>{
        if(!next.raw || changed) curved=blended=!next.raw;
        if(changed){round.selectedIndex=0;paint()}
      });
      const modes = node('div', 'rv-modes');
      modes.setAttribute('role', 'group');
      modes.setAttribute('aria-label', 'Draft order');
      modes.append(sims, blend, curve);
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
        'Auto follows the league selected in Rankings, then your VOR settings. Choose Original file to compare the published order. A league changes this draft panel only. Your saved ranks and the main table stay separate.',
        'League Sims fills required positions, restricted flex, flex and superflex using projected points. Replacement is the first player left at each position. Rounds count offensive starters and bench spots. Kickers, defenses, IR and taxi slots are excluded.',
        'Curve starts with Sims. At every pick, all remaining players get the same fraction of their Blend adjustment. That fraction is pick squared divided by pick squared plus the midpoint squared. It reaches 50% halfway through the draft. Bench size changes the midpoint.',
        'In best ball, Curve also uses projected games as a small RB and WR tiebreaker. More games create more chances to fill an automatic lineup. The effect grows gradually and stays below two points in either direction. Redraft leaves this adjustment off.',
        'Blend ranks by an experimental overall score in points. Start with value over replacement (VOR), then add the expected points gained above the projection and subtract the expected shortfall. Both averages include zeros on the other side. The adjustment is capped at 15% of projected half-PPR points or 25 points, whichever is lower. It fades out from 75 to 25 projected points.',
        'Production and contract history matter across QB, RB and WR. For RB and WR the model also tests the player’s age, recent scoring, snaps, receiving routes and JM. A second-year player gets six times the JM input of a seventh-year player with the same grade. Missing grades are neutral. Tight ends and rookies keep their Sims values. Their ranges are still shown.',
        'Skill (0–100) summarizes efficiency and workload across three seasons. Recent changes compare the last five team games to earlier games, with less weight for short samples. Usage combines target share, 60% of rush share and a QB passing component. Watch for scoring spikes without more opportunity.',
        'Show factors lists the largest model effects relative to historical averages. Contract dates and possible cap savings are estimates. Savings do not predict a release. The latest injury flags are reminders to check recovery. No automatic points are taken off for a flag.',
        'Risk and upside estimate how often a player falls below 70% or beats 130% of his half-PPR projection. They include missed games, role changes and performance variation. The score uses expected point gains and losses. The percentages describe how often large swings happen.',
        'In a 2019–25 veteran replay, Blend improved average rank correlation in the top 180 but earned less value on the first 60 picks. Keep an eye on both orders, especially in the early rounds.',
        'Pre-draft rookies follow a historical curve for their position. A higher JM score raises expected rookie points. JM already includes draft capital. The model refits each refresh, including players who scored zero. The 10th–90th percentile range uses historical deviations, with more weight on similar scores. Extreme grades have fewer precedents.',
        '1 · Before free agency, veteran roles reflect current usage. 2 · After free agency, updated teams and roles feed the projections. Rookies stay team-neutral in both stages. 3 · After the draft, full simulations can use real picks, destinations and roster competition.'
      ]) guide.append(node('p', 'rv-caption', text));
      if(setup)view.body.append(setup);
      view.body.append(controls, note, grid, guide);
      const scoring = node('p', 'rv-caption');
      view.body.append(scoring);
      function paint() {
        const available = isSim && rows.every(r => Number.isFinite(r.blend));
        if (!available) curved=blended=false;
        modes.hidden = !available;
        const scored = available && rows.every(r => Number.isFinite(r.score) && Number.isFinite(r.vor));
        explain.hidden = !blended || !scored || rookieOnly;
        explain.textContent = expanded ? 'Hide factors' : 'Show factors';
        explain.setAttribute('aria-pressed', String(expanded));
        sims.setAttribute('aria-pressed', String(!blended));
        blend.setAttribute('aria-pressed', String(blended&&!curved));
        curve.setAttribute('aria-pressed', String(curved));
        const config=scored&&setup&&!setup.hidden?setup.active:null;
        curve.hidden=!config;
        const priced=config?engine.price(rows,config.s,config.raw):null;
        if(priced?.error){
          grid.replaceChildren();note.textContent=priced.error;scoring.textContent='';return;
        }
        const n = +size.value;
        const roundsAvailable = Math.ceil((priced?.players.length??rows.length) / n);
        const count = config&&!config.raw ? Math.min(roundsAvailable,engine.starters(config.s)+config.s.BN) : roundsAvailable;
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
        const picks = priced?engine.order(priced,config.s,curved?'curve':blended?'blend':'sims'):rows.map((r, i) => ({ r, i, original:i }));
        if (blended&&!priced) {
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
            if(curved&&config?.s.bb&&Number.isFinite(r.games))metrics.append(node('span','',r.games.toFixed(1)+' proj. games'));
            who.append(metrics, node('small', change > 0 ? 'rv-up' : change < 0 ? 'rv-down' : '', 'Sims #' + (original+1) + '  ' + movement));
            if(curved&&expanded&&r.weight!=null)who.append(node('small','rv-prospect',Math.round(100*r.weight)+'% of Blend adjustment'+(config.s.bb&&['RB','WR'].includes(r.pos)?' · Coverage '+signed(r.coverage,2):'')));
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
                line([c.games && c.games + ' prior games', c.routes != null && c.routes.toFixed(1) + ' routes/game']);
                line([c.form != null && 'Late ' + signed(c.form) + ' PPG',
                  c.share != null && 'usage ' + signed(c.share) + ' pp', c.snaps != null && 'snaps ' + signed(c.snaps,0) + ' pp']);
                if (c.gain != null && c.loss != null) {
                  line(['Gain ' + c.gain.toFixed(1), 'loss ' + c.loss.toFixed(1), (curved?'full Blend ':'net ') + signed(r.tilt)]);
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
        note.textContent = (curved?'Curve · ':blended ? 'Blend · ' : isSim ? 'Sims · ' : '') + note.textContent;
        if(curved&&config&&!rookieOnly)note.textContent+=' Half weight at pick '+(n*(engine.starters(config.s)+config.s.BN)/2)+'.';
        scoring.textContent = (config&&!config.raw?config.title:label) + (blended
          ? ' · Experimental. Risk, upside and scoring adjustments use half-PPR outcomes.' +
            (expanded && !rookieOnly && scored ? ' Late changes are per game or percentage points (pp). Cap estimates for 2027 as of ' + (rows.find(r => r.context?.dealAt)?.context.dealAt || 'the last refresh') + '.' : '')
          : isSim ? (config&&!config.raw?' · League replacement levels.':' · Original simulation order.')+' Your saved ranks stay separate.' : ' · Edit your order in Jack’s ranks below. Choose Sim model for Sims and Blend.');
        if(config?.customScore&&!config.raw)scoring.textContent+=' Custom scoring is estimated from reception projections and passing TD rates.';
      }
      size.addEventListener('change',()=>setup&&!setup.hidden?setup.resize():paint());
      pos.addEventListener('change', paint);
      round.addEventListener('change', paint);
      box.addEventListener('toggle', () => { if (box.open) paint(); });
      box.updateBoard = (players, text, sim, ctx) => {
        rows = players;
        label = text;
        isSim = sim;
        if (!isSim) curved=blended=false;
        if(setup){
          setup.hidden=!(isSim&&rows.every(r=>r.formats&&Number.isFinite(r.vor)&&Number.isFinite(r.score)&&Number.isFinite(r.blend)));
          if(!setup.hidden)setup.update(ctx);
        }
        const waiting = rows.filter(r => r.rookie && !r.team).length;
        view.info.textContent = rows.length + ' players · ' + rows.filter(r => r.rookie).length + ' rookies' +
          (isSim && rows.every(r => Number.isFinite(r.blend)) ? (setup&&!setup.hidden?' · Sims / Blend / Curve':' · Sims / Blend') : waiting ? ' · ' + waiting + ' awaiting teams' : '');
        if (box.open) {
          const scroll = grid.scrollTop;
          paint();
          grid.scrollTop = scroll;
        }
      };
    }
    box.updateBoard(rows, label, isSim, context);
  }
  window.MffRankViews = { weekly, draft };
})();
