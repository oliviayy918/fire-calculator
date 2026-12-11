/* FIRE calculator engine. All money is in today's dollars (real terms). */
(function (root) {
  'use strict';

  function mulberry32(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Standard normal draws, fixed seed so results don't jump between edits.
  function normals(count, seed) {
    const rand = mulberry32(seed || 12345);
    const out = new Float64Array(count);
    for (let i = 0; i < count; i += 2) {
      const u = Math.max(rand(), 1e-12), v = rand();
      const m = Math.sqrt(-2 * Math.log(u));
      out[i] = m * Math.cos(2 * Math.PI * v);
      if (i + 1 < count) out[i + 1] = m * Math.sin(2 * Math.PI * v);
    }
    return out;
  }

  // Real return after fees, measured against an inflation rate (all in %).
  function realRate(nominalPct, feePct, inflPct) {
    return (1 + (nominalPct - feePct) / 100) / (1 + inflPct / 100) - 1;
  }

  function spending(p) {
    const health = p.healthCost * p.people;
    const spend = p.living + health + p.travel + p.other;
    const keep = 1 - p.tax / 100;
    return {
      living: p.living, health: health, travel: p.travel, other: p.other,
      total: spend,
      withdrawBeforeSS: spend / keep,
      withdrawAfterSS: Math.max(0, spend - p.ssAmount) / keep
    };
  }

  function fiNumber(p) {
    return spending(p).withdrawBeforeSS / (p.wr / 100);
  }

  function homeProceeds(p) {
    return p.sellHome ? p.homeEquity * (1 - p.sellCostPct / 100) : 0;
  }

  /*
   * One path of the plan, retiring at age `retireAge`.
   * rets(t, retired) gives the real return for year t (age currentAge + t).
   * Order each year: one-off cost, then (retired) withdrawal, then growth, then (working) savings.
   * Returns balances by age (index 0 = currentAge) and the age money runs out (or null).
   */
  function runPath(p, retireAge, rets) {
    const years = p.planAge - p.currentAge;
    const s = spending(p);
    const bal = new Array(years + 1);
    let b = p.savings, ranOut = null;
    for (let t = 0; t < years; t++) {
      const age = p.currentAge + t;
      if (age === p.oneOffAge) b -= p.oneOffAmount;
      const retired = age >= retireAge;
      if (age === retireAge) b += homeProceeds(p) - p.movingCost;
      if (retired) b -= age >= p.ssAge ? s.withdrawAfterSS : s.withdrawBeforeSS;
      bal[t] = b;
      if (b < 0 && ranOut === null) { ranOut = age; }
      if (ranOut !== null) { b = 0; bal[t] = Math.max(bal[t], 0); continue; }
      b *= 1 + rets(t, retired);
      if (!retired) b += p.annualSavings * Math.pow(1 + p.savingsGrowth / 100, t);
    }
    bal[years] = ranOut !== null ? 0 : b;
    return { balances: bal, ranOutAge: ranOut };
  }

  function rates(p) {
    return { pre: realRate(p.returnPct, p.feePct, p.inflNow), post: realRate(p.returnPct, p.feePct, p.inflCity) };
  }

  // Balance at the start of each age if you keep working (no retirement).
  function workingBalances(p) {
    const r = rates(p);
    return runPath(p, Infinity, () => r.pre).balances;
  }

  /*
   * Fixed-rule FI age: first (fractional) age when invested money, plus home sale
   * proceeds minus moving cost, reaches the FI number. null if never before planAge.
   */
  function ruleFiAge(p) {
    const target = fiNumber(p);
    const extra = homeProceeds(p) - p.movingCost;
    const bal = workingBalances(p);
    let prev = null;
    for (let t = 0; t < bal.length; t++) {
      const have = bal[t] + extra;
      if (have >= target) {
        if (t === 0 || prev === null) return p.currentAge;
        const frac = (target - prev) / (have - prev);
        return p.currentAge + t - 1 + Math.min(1, Math.max(0, frac));
      }
      prev = have;
    }
    return null;
  }

  function expectedPath(p, retireAge) {
    const r = rates(p);
    return runPath(p, retireAge, (t, retired) => (retired ? r.post : r.pre));
  }

  function makeDraws(p) {
    const years = Math.max(1, p.planAge - p.currentAge);
    return { years: years, z: normals(p.sims * years, p.seed || 12345) };
  }

  function chance(p, retireAge, draws) {
    draws = draws || makeDraws(p);
    const r = rates(p), sd = p.volPct / 100, years = draws.years, z = draws.z;
    let ok = 0;
    for (let i = 0; i < p.sims; i++) {
      const off = i * years;
      const res = runPath(p, retireAge, (t, retired) => Math.max(-0.95, (retired ? r.post : r.pre) + sd * z[off + t]));
      if (res.ranOutAge === null) ok++;
    }
    return ok / p.sims;
  }

  // Earliest whole age whose chance of lasting to planAge meets the target.
  function simFiAge(p, draws) {
    draws = draws || makeDraws(p);
    const goal = p.successTarget / 100;
    for (let age = p.currentAge; age < p.planAge; age++) {
      if (chance(p, age, draws) >= goal) return age;
    }
    return null;
  }

  // 10th, 50th and 90th percentile balances by age for a retirement age.
  function bands(p, retireAge, draws) {
    draws = draws || makeDraws(p);
    const r = rates(p), sd = p.volPct / 100, years = draws.years, z = draws.z;
    const cols = [];
    for (let t = 0; t <= years; t++) cols.push(new Float64Array(p.sims));
    for (let i = 0; i < p.sims; i++) {
      const off = i * years;
      const res = runPath(p, retireAge, (t, retired) => Math.max(-0.95, (retired ? r.post : r.pre) + sd * z[off + t]));
      for (let t = 0; t <= years; t++) cols[t][i] = Math.max(0, res.balances[t]);
    }
    const pick = (arr, q) => arr[Math.min(arr.length - 1, Math.floor(q * arr.length))];
    return cols.map((c) => { c.sort(); return { p10: pick(c, 0.1), p50: pick(c, 0.5), p90: pick(c, 0.9) }; });
  }

  function summary(p, opts) {
    opts = opts || {};
    const draws = makeDraws(p);
    const rule = ruleFiAge(p);
    const out = {
      spending: spending(p),
      fiNumber: fiNumber(p),
      ruleFiAge: rule,
      realPre: rates(p).pre, realPost: rates(p).post,
      chanceAtGoal: chance(p, p.goalAge, draws),
      chanceAtRule: rule === null ? null : chance(p, Math.max(p.currentAge, Math.ceil(rule)), draws)
    };
    if (opts.sim !== false) out.simFiAge = simFiAge(p, draws);
    const chartAge = opts.chartAt === 'fi' && rule !== null ? Math.ceil(rule) : p.goalAge;
    out.chartAge = chartAge;
    out.expected = expectedPath(p, chartAge);
    if (opts.bands !== false) out.bands = bands(p, chartAge, draws);
    return out;
  }

  const api = { realRate, spending, fiNumber, homeProceeds, runPath, workingBalances, ruleFiAge, expectedPath, chance, simFiAge, bands, summary, makeDraws };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FIRE = api;
})(this);
