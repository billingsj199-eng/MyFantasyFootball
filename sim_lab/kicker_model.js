// Kicker model for 2026. The legacy projection already contains its original prop adjustment.
// The opportunity fit halves the two direct total coefficients at fit export (never again here).
(function (root) {
  'use strict';
  const weights = Object.freeze({legacy: .14, dedicated: .65, opportunity: .21});
  const points = [3, 3, 4, 5, 5, 5]; // <30, 30-39, 40-49, 50-54, 55-59, 60+
  const clip = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  function project(data, p, wk, slot, legacyRaw, available) {
    if (!data || wk <= data.through || data.season !== 2026 || !slot || !(legacyRaw > 0) || !(available > 0)) return null;
    const team = data.teams[p.tm], opp = data.teams[slot.opp];
    if (!team || !opp) return null;
    const wx = data.forecasts[slot.gameKey] || {dome: data.indoor[slot.home ? p.tm : slot.opp] || 0};
    const key = p.name.toLowerCase().replace(/[^a-z]/g, '');
    const profile = (team.profiles[key] || team.profiles[''])[wx.dome];
    const x = {...team.off, ...opp.defense, home: +slot.home, dome: wx.dome,
      center: slot.implied - data.avg.line, game: slot.total - 2 * data.avg.line,
      spread_size: Math.abs(2 * slot.implied - slot.total)};
    const v = {};
    for (const [k, fit] of Object.entries(data.models)) {
      let value = data.avg[k] + fit.intercept;
      for (const field in fit.coef) value += x[field] * fit.coef[field];
      v[k] = clip(value, ...fit.limits);
    }

    // Only outdoor games. Wind fades with forecast lead between 5 and 7 days.
    const wind = wx.wind == null ? 0 : clip((wx.wind - 8) / 10, 0, 1.5) * clip(3.5 - wx.days / 2, 0, 1);
    const cold = wx.temp == null ? 0 : clip((37 - wx.temp) / 15, 0, 1.4);
    const severity = wx.dome ? 0 : wind + .65 * cold;
    const mix = profile.mix.map((q,i) => q * Math.exp(-severity * [0,0,.01,.04,.11,.24][i]));
    const kept = mix.reduce((a,b) => a+b, 0);
    const distance = mix.map(q => q / kept);
    const accuracy = profile.accuracy.map((q,i) => q * Math.exp(-severity * [.003,.009,.03,.05,.085,.14][i]));
    const fgPoints = distance.reduce((sum,q,i) => sum + q * accuracy[i] * points[i], 0);
    const pat = (1 - profile.goTwo) * profile.pat * Math.exp(-.008 * severity);
    const active = Math.min(1, available);
    function game(drives, attempts, td) {
      const fg = attempts * kept * Math.max(.85, 1 - .035 * severity);
      if (!(fg >= 0 && td >= 0 && drives >= fg + td)) throw Error('Bad kicker volumes for ' + p.tm);
      return {drives, fg, td, mean: active * (fg * fgPoints + td * pat)};
    }
    const dedicated = game(v.drives, v.fg, v.tries);
    const insideTD = v.reach * v.finish;
    const opportunity = game(v.trips, (v.reach - insideTD) * v.choice35 + v.outside + v.latefg, insideTD + v.other);
    // The study's legacy input was the one-decimal pregame row, before any new blend.
    const legacy = Math.round(legacyRaw * 10) / 10;
    const mean = weights.legacy * legacy + weights.dedicated * dedicated.mean + weights.opportunity * opportunity.mean;
    if (!Number.isFinite(mean)) throw Error('Bad kicker mean for ' + p.tm);
    return {mean, legacyRaw, legacy, active, dedicated, opportunity, distance, accuracy, pat};
  }

  // Selecting a component per game preserves the component distributions. Each
  // potential possession is either empty, a FG try, or a TD with a possible PAT.
  // Folding the drive and scoring probabilities together gives exactly the same
  // law as binomial(ceil(drives+4.5), drives/ceil(...)) then a categorical draw.
  function sample(k, legacyDraw, rand, scale) {
    const choice = rand();
    if (choice < weights.legacy) return legacyDraw * k.legacy / k.legacyRaw;
    if (k.active < 1 && rand() >= k.active) return 0;
    const game = choice < weights.legacy + weights.dedicated ? k.dedicated : k.opportunity;
    const n = Math.ceil(game.drives + 4.5);
    let score = 0;
    for (let i = 0; i < n; ++i) {
      const u = rand() * n;
      if (u < game.fg) {
        let b = 0, r = rand();
        while (b < 5 && r >= k.distance[b]) r -= k.distance[b++];
        if (rand() < k.accuracy[b]) score += points[b];
      } else if (u < game.fg + game.td && rand() < k.pat) score++;
    }
    return score * scale;
  }
  root.KickerSim = {project, sample, weights};
})(window);
