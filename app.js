{
const KEY = 'fire-calc-v3';
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const CITY = Object.fromEntries(window.CITIES.map((c) => [c.id, c]));
const TIER_NAME = { low: 'Low', mid: 'Mid', high: 'High' };
// Lifestyle multiplies the city's typical local living cost (livingcost.org).
const LIFE = { local: 1, expat: 1.4, premium: 2 };
const LIFE_NAME = { local: 'Local', expat: 'Comfortable Expat', premium: 'Premium' };
const cityLiving = (s, c) => Math.round(c.living * (s.people === 2 ? 1.6 : 1) * (LIFE[s.lifestyle] || 1) / 100) * 100;
const NUM_KEYS = ['currentAge', 'goalAge', 'planAge', 'savings', 'annualSavings', 'savingsGrowth', 'homeEquity', 'sellCostPct', 'returnPct', 'feePct', 'volPct', 'inflNow', 'inflCity', 'wr', 'tax', 'living', 'healthCost', 'travel', 'other', 'ssAmount', 'ssAge', 'movingCost', 'oneOffAmount', 'oneOffAge', 'successTarget'];

const BASE = {
  name: 'My Plan', currentAge: 35, goalAge: 50, planAge: 90, savings: 250000, annualSavings: 40000, savingsGrowth: 0,
  homeEquity: 0, sellHome: false, sellCostPct: 6, returnPct: 7, feePct: 0.2, volPct: 15, inflNow: 3, wr: 3.5,
  successTarget: 90, tax: 10, city: 'lisbon', people: 1, lifestyle: 'expat', inflCity: 1.9, living: 33000, healthTier: 'mid',
  healthTiers: { low: 800, mid: 2000, high: 5500 }, healthCost: 2000, travel: 8000, other: 0,
  ssAmount: 0, ssAge: 67, movingCost: 10000, oneOffAmount: 0, oneOffAge: 0
};

function applyCity(s, id) {
  const c = CITY[id];
  if (!c) { s.city = 'custom'; return; }
  s.city = id;
  s.inflCity = c.infl;
  s.living = cityLiving(s, c);
  s.healthTiers = { low: c.health[0], mid: c.health[1], high: c.health[2] };
  s.healthCost = s.healthTiers[s.healthTier];
}
function preset(id, name, city, tier, extra, lifestyle) {
  const s = Object.assign({}, BASE, { id: id, name: name, healthTier: tier, lifestyle: lifestyle || 'expat' });
  applyCity(s, city);
  return Object.assign(s, extra);
}
function defaults() {
  return [preset('s1', 'My Plan', 'lisbon', 'mid', {})];
}
// Older versions started with three sample scenarios. Rename "Base" and drop the
// two samples only if they were never edited, so nobody loses their own numbers.
const OLD_SAMPLES = { Lean: () => preset('s2', 'Lean', 'chiangmai', 'low', { travel: 6000 }, 'local'), Comfort: () => preset('s3', 'Comfort', 'valencia', 'high', { travel: 12000, returnPct: 6 }, 'premium') };
function sameAs(a, b) { return Object.keys(b).every((k) => k === 'id' || JSON.stringify(a[k]) === JSON.stringify(b[k])); }
function migrate(st) {
  if (st.v >= 5) return st;
  if (st.v === 4) { for (const s of st.scenarios) if (s.name === 'My plan') s.name = 'My Plan'; st.v = 5; return st; }
  st.scenarios = st.scenarios.filter((s) => !(OLD_SAMPLES[s.name] && sameAs(s, OLD_SAMPLES[s.name]())));
  if (!st.scenarios.length) st.scenarios = defaults();
  for (const s of st.scenarios) if (s.name === 'Base') s.name = 'My Plan';
  st.compare = (st.compare || []).filter((id) => st.scenarios.some((s) => s.id === id));
  if (!st.scenarios.some((s) => s.id === st.active)) st.active = st.scenarios[0].id;
  st.v = 5;
  return st;
}

let state;
try { state = JSON.parse(localStorage.getItem(KEY)); } catch (e) { state = null; }
if (!state || !Array.isArray(state.scenarios) || !state.scenarios.length) {
  state = { v: 5, scenarios: defaults(), active: 's1', compare: ['s1'], chartAt: 'goal' };
}
state = migrate(state);
state.scenarios = state.scenarios.map((s) => Object.assign({}, BASE, s, { healthTiers: Object.assign({}, BASE.healthTiers, s.healthTiers) }));
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage may be off */ } }
const cur = () => state.scenarios.find((s) => s.id === state.active) || state.scenarios[0];

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
function params(s) {
  const p = Object.assign({}, BASE, s);
  for (const k of NUM_KEYS) { p[k] = Number(p[k]); if (!isFinite(p[k])) p[k] = Number(BASE[k]) || 0; }
  p.currentAge = clamp(Math.round(p.currentAge), 16, 95);
  p.planAge = clamp(Math.round(p.planAge), p.currentAge + 1, 115);
  p.goalAge = clamp(Math.round(p.goalAge), p.currentAge, p.planAge - 1);
  p.ssAge = Math.round(p.ssAge); p.oneOffAge = Math.round(p.oneOffAge);
  p.wr = clamp(p.wr, 0.5, 20); p.tax = clamp(p.tax, 0, 80); p.volPct = clamp(p.volPct, 0, 60);
  p.people = p.people === 2 ? 2 : 1; if (!LIFE[p.lifestyle]) p.lifestyle = 'expat'; p.sellHome = !!p.sellHome; p.sims = 1000;
  return p;
}

/* ---------- formatting ---------- */
const money = (v) => (v < 0 ? '-$' : '$') + Math.round(Math.abs(v)).toLocaleString('en-US');
const short = (v) => v >= 1e6 ? '$' + (v / 1e6).toFixed(2) + 'M' : v >= 1e3 ? '$' + Math.round(v / 1e3) + 'k' : '$' + Math.round(v);
const fmtAge = (a) => (Math.round(a * 10) / 10).toFixed(1).replace(/\.0$/, '');
const pct = (x) => Math.round(x * 100) + '%';

/* ---------- form ---------- */
const citySel = $('city');
citySel.innerHTML = window.CITIES.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('') + '<option value="custom">My own numbers</option>';

function fillForm() {
  const s = cur();
  for (const el of document.querySelectorAll('#plan [data-k]')) {
    const k = el.dataset.k;
    if (el.type === 'checkbox') el.checked = !!s[k];
    else if (el.dataset.money) el.value = fmtMoneyInput(s[k]);
    else el.value = s[k] === undefined ? '' : s[k];
  }
  $('returnOut').textContent = s.returnPct + '%';
  for (const b of document.querySelectorAll('[data-seg]')) b.setAttribute('aria-pressed', String(String(s[b.dataset.seg]) === b.dataset.v));
  renderCitySrc(s);
  renderChips();
}

function renderCitySrc(s) {
  const el = $('citySrc');
  if (!el) return;
  const c = CITY[s.city];
  if (!c) { el.textContent = 'You are using your own numbers.'; return; }
  const src = window.CITY_SOURCES || {};
  const tiers = ['low', 'mid', 'high'];
  const join = (a) => a.length < 3 ? a.join(' and ') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const groups = {};
  const est = [];
  tiers.forEach((t, i) => { const id = c.hs && c.hs[i]; if (id) (groups[id] = groups[id] || []).push(t); else est.push(t); });
  const parts = Object.keys(groups).map((id) => join(groups[id]) + ' from ' + src[id].name.split(',')[0]);
  if (est.length) parts.push(est.length === 3 ? 'all three tiers estimated' : join(est) + ' estimated');
  const hText = 'healthcare ' + parts.join(', ');
  el.textContent = 'Sources for ' + c.name + ': living cost from livingcost.org (updated June 21, 2026), inflation from the IMF projection for 2031 (October 2026), ' + hText + '. Full list under Sources on the Results page.';
}

function renderChips() {
  $('chips').innerHTML = state.scenarios.map((s) => `<button type="button" class="chip" data-id="${esc(s.id)}" aria-pressed="${s.id === state.active}">${esc(s.name || 'Unnamed Plan')}</button>`).join('') +
    '<button type="button" class="chip add" data-add="1">+ New Plan</button>';
}

function newScenario() {
  const s = Object.assign({}, cur(), { id: 's' + Date.now().toString(36), name: 'Plan ' + (state.scenarios.length + 1) });
  s.healthTiers = Object.assign({}, s.healthTiers);
  state.scenarios.push(s);
  state.active = s.id;
  if (state.compare.length < 3) state.compare.push(s.id);
  fillForm(); schedule();
}
function editName() { const el = $('name'); el.focus(); el.select(); }
$('rename').addEventListener('click', editName);

// Only one explanation is open at a time. It closes on a tap anywhere else,
// on typing in any field, on Escape and when you switch tabs.
function closeInfo(except) {
  for (const b of document.querySelectorAll('.info[data-info]')) {
    if (b === except) continue;
    b.setAttribute('aria-expanded', 'false');
    $(b.dataset.info).hidden = true;
  }
}
document.querySelectorAll('.info[data-info]').forEach((btn) => btn.addEventListener('click', () => {
  const open = btn.getAttribute('aria-expanded') !== 'true';
  closeInfo(btn);
  btn.setAttribute('aria-expanded', String(open));
  $(btn.dataset.info).hidden = !open;
}));
document.addEventListener('pointerdown', (e) => {
  if (e.target.closest('.info[data-info]') || e.target.closest('.kpiInfo')) return;
  closeInfo();
});
document.addEventListener('focusin', (e) => { if (e.target.matches('input, select, textarea')) closeInfo(); });
document.addEventListener('input', () => closeInfo());
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { const o = document.querySelector('.info[aria-expanded=true]'); closeInfo(); if (o) o.focus(); }
});
window.addEventListener('hashchange', () => closeInfo());
$('chips').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.add) { newScenario(); return; }
  state.active = b.dataset.id; fillForm(); schedule();
});

$('plan').addEventListener('input', onField);
$('plan').addEventListener('change', onField);
// Money fields show commas as you type; the stored value stays a plain number.
function fmtMoneyInput(v) {
  const n = Number(v);
  return v === undefined || v === '' || !isFinite(n) ? '' : Math.round(n).toLocaleString('en-US');
}
function parseMoney(text) {
  const t = String(text).replace(/[^0-9.\-]/g, '');
  return t === '' || t === '-' ? NaN : parseFloat(t);
}
function reformatMoney(el) {
  const caret = el.selectionStart === null ? el.value.length : el.selectionStart;
  const digitsBefore = el.value.slice(0, caret).replace(/[^0-9]/g, '').length;
  const v = parseMoney(el.value);
  el.value = isNaN(v) ? '' : fmtMoneyInput(v);
  let pos = 0, seen = 0;
  while (pos < el.value.length && seen < digitsBefore) { if (/[0-9]/.test(el.value[pos])) seen++; pos++; }
  if (document.activeElement === el && el.setSelectionRange) el.setSelectionRange(pos, pos);
  return v;
}
function onField(e) {
  const el = e.target, k = el.dataset && el.dataset.k; if (!k) return;
  const s = cur();
  if (el.type === 'checkbox') s[k] = el.checked;
  else if (k === 'name') { s.name = el.value; renderChips(); }
  else if (k === 'city') { if (e.type !== 'change') return; applyCity(s, el.value); fillForm(); }
  else {
    const v = el.dataset.money ? reformatMoney(el) : parseFloat(el.value);
    if (isNaN(v)) { if (e.type === 'change') fillForm(); return; }
    s[k] = v;
    if (k === 'healthCost') s.healthTiers[s.healthTier] = v;
    if (k === 'returnPct') $('returnOut').textContent = v + '%';
  }
  schedule();
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-seg],[data-chart]'); if (!b) return;
  const s = cur();
  if (b.dataset.chart) { state.chartAt = b.dataset.chart; schedule(); return; }
  const k = b.dataset.seg, v = b.dataset.v;
  if (k === 'people') {
    s.people = Number(v);
    if (CITY[s.city]) s.living = cityLiving(s, CITY[s.city]);
  } else if (k === 'lifestyle') {
    s.lifestyle = v;
    if (CITY[s.city]) s.living = cityLiving(s, CITY[s.city]);
  } else if (k === 'healthTier') {
    s.healthTier = v; s.healthCost = s.healthTiers[v];
  }
  fillForm(); schedule();
});

$('saveNew').addEventListener('click', newScenario);
$('resetOne').addEventListener('click', () => {
  const s = cur();
  const d = defaults().find((x) => x.name === s.name) || preset(s.id, s.name, 'lisbon', 'mid', {});
  Object.assign(s, d, { id: s.id, name: s.name });
  fillForm(); schedule();
});
let delArmed = 0;
$('delOne').addEventListener('click', () => {
  const note = $('delNote');
  if (state.scenarios.length < 2) { note.textContent = 'Keep at least one plan.'; return; }
  if (Date.now() - delArmed > 4000) { delArmed = Date.now(); $('delOne').textContent = 'Tap Again to Delete'; setTimeout(() => { $('delOne').textContent = 'Delete This Plan'; }, 4000); return; }
  const id = state.active;
  state.scenarios = state.scenarios.filter((s) => s.id !== id);
  state.compare = state.compare.filter((x) => x !== id);
  state.active = state.scenarios[0].id;
  delArmed = 0; $('delOne').textContent = 'Delete This Plan'; note.textContent = 'Plan deleted.';
  fillForm(); schedule();
});

/* ---------- chart ---------- */
function niceStep(raw) {
  const pow = Math.pow(10, Math.floor(Math.log10(raw))), n = raw / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * pow;
}
const charts = new Map();
function drawChart(svg, cfg) {
  if (cfg) charts.set(svg, cfg); else cfg = charts.get(svg);
  if (!cfg) return;
  const W = svg.clientWidth || 340, H = svg.clientHeight || 220;
  const L = 48, R = 12, T = 22, B = 26;
  const a0 = cfg.from, a1 = cfg.to;
  let max = cfg.hline ? cfg.hline.v : 0;
  for (const ln of cfg.lines) for (const v of ln.vals) if (v > max) max = v;
  if (cfg.band) for (const v of cfg.band.hi) if (v > max) max = v;
  max = Math.max(max * 1.08, 1000);
  const x = (a) => L + (a - a0) / Math.max(1, a1 - a0) * (W - L - R);
  const y = (v) => T + (1 - Math.max(0, v) / max) * (H - T - B);
  let out = '';
  const step = niceStep(max / 4);
  for (let v = 0; v <= max; v += step) {
    out += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/>`;
    out += `<text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${short(v)}</text>`;
  }
  const ticks = [a0];
  for (let a = Math.ceil((a0 + 3) / 10) * 10; a <= a1 - 4; a += 10) ticks.push(a);
  ticks.push(a1);
  out += `<text x="${L - 12}" y="${H - 6}" text-anchor="end" font-weight="600">Age</text>`;
  for (const a of ticks) out += `<text x="${x(a)}" y="${H - 6}" text-anchor="middle">${a}</text>`;
  if (cfg.band) {
    const b = cfg.band, n = b.hi.length;
    let d = '';
    for (let i = 0; i < n; i++) d += (i ? 'L' : 'M') + x(b.start + i) + ' ' + y(b.hi[i]);
    for (let i = n - 1; i >= 0; i--) d += 'L' + x(b.start + i) + ' ' + y(b.lo[i]);
    out += `<path d="${d}Z" fill="var(--sageBg)" stroke="var(--sageLine)" stroke-width="1"/>`;
  }
  if (cfg.hline) out += `<line x1="${L}" x2="${W - R}" y1="${y(cfg.hline.v)}" y2="${y(cfg.hline.v)}" stroke="var(--peach)" stroke-width="1.5" stroke-dasharray="5 4"/>`;
  if (cfg.vline) {
    const vx = x(cfg.vline.age);
    out += `<line x1="${vx}" x2="${vx}" y1="${T - 6}" y2="${H - B}" stroke="currentColor" stroke-width="1" stroke-dasharray="2 3"/>`;
    const anchor = vx > (L + W) / 2 ? 'end' : 'start';
    out += `<text x="${Math.min(W - R, Math.max(L, vx + (anchor === 'start' ? 5 : -5)))}" y="${T - 8}" text-anchor="${anchor}" font-weight="600" fill="var(--sageInk)">${esc(cfg.vline.label)}</text>`;
  }
  for (const ln of cfg.lines) {
    const pts = ln.vals.map((v, i) => x(ln.start + i).toFixed(1) + ',' + y(v).toFixed(1)).join(' ');
    out += `<polyline points="${pts}" fill="none" stroke="${ln.color}" stroke-width="${ln.width || 2.5}" stroke-linejoin="round" stroke-linecap="round"${ln.dash ? ` stroke-dasharray="${ln.dash}"` : ''}/>`;
  }
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = out;
}
const ro = new ResizeObserver((entries) => { for (const en of entries) drawChart(en.target); });
ro.observe($('chart')); ro.observe($('cmpChart'));
for (const id of ['chart', 'cmpChart']) { $(id).style.color = 'var(--mute)'; $(id).style.fontSize = '11px'; }

/* ---------- results ---------- */
function renderResults(p, r) {
  const rule = r.ruleFiAge;
  const sim = r.simFiAge;
  $('sFin').textContent = short(r.fiNumber);
  $('sInfo').innerHTML = `<p>The safe age is the first age where your money lasts to age ${p.planAge} in at least ${p.successTarget} of 100 simulations of good and bad market years.</p>` + (sim === null ? `<p>No age reaches ${p.successTarget} of 100 here. Try saving more or spending less.</p>` : `<p><b>Example:</b> retire at age ${sim} and your money lasts in ${Math.round(FIRE.chance(p, sim) * 100)} of 100.` + (sim > p.currentAge ? ` Retire at age ${sim - 1} and it lasts in only ${Math.round(FIRE.chance(p, sim - 1) * 100)}.</p>` : '</p>'));
  $('sAge').textContent = sim === null ? 'Not yet' : 'Age ' + sim;
  $('sChanceLab').textContent = `Chance If You Retire at Age ${p.goalAge}`;
  $('sChanceInfo').innerHTML = `<p>If you stop working at age ${p.goalAge}, your money lasts to age ${p.planAge} in ${Math.round(r.chanceAtGoal * 100)} of 100 simulations of good and bad market years.</p>`;
  $('sChance').textContent = pct(r.chanceAtGoal);

  $('rFin').textContent = money(r.fiNumber);
  $('rFinHow').textContent = `${money(r.spending.withdrawBeforeSS)} a year ÷ ${p.wr}% withdrawal`;

  $('rSimLab').textContent = 'Safe Retirement Age';
  $('rSim').textContent = sim === null ? `Not by age ${p.planAge}` : 'Age ' + sim;
  $('rSimHow').textContent = sim === null ? `No age lasts to ${p.planAge} yr old in ${p.successTarget} of 100 simulations` : `Money lasts to ${p.planAge} yr old in ${p.successTarget} of 100 simulations`;

  $('rAge').textContent = rule === null ? `Not by age ${p.planAge}` : 'Age ' + fmtAge(rule);
  if (rule === null) $('rAgeHow').textContent = 'Try saving more or spending less';
  else $('rAgeHow').textContent = 'If every year earns the average return';

  const n100 = (x) => Math.round(x * 100);
  if (sim === null) {
    $('simInfo').innerHTML = `<p>The safe age is the first age where your money lasts to age ${p.planAge} in at least ${p.successTarget} of 100 simulations. Each simulation is a random run of good and bad market years around your ${p.returnPct}% return.</p><p>No age reaches ${p.successTarget} of 100 here. Try saving more or spending less.</p>`;
  } else {
    const here = n100(FIRE.chance(p, sim));
    const before = sim > p.currentAge ? n100(FIRE.chance(p, sim - 1)) : null;
    $('simInfo').innerHTML = `<p>The safe age is the first age where your money lasts to age ${p.planAge} in at least ${p.successTarget} of 100 simulations. Each simulation is a random run of good and bad market years around your ${p.returnPct}% return.</p>` +
      `<p><b>Example:</b> retire at age ${sim} and the money lasts in ${here} of 100.` + (before === null ? '</p>' : ` Retire at age ${sim - 1} and it lasts in only ${before}.</p>`);
  }
  if (rule === null) {
    $('ruleInfo').innerHTML = `<p>This is the age your savings would reach your savings goal if the market earned exactly ${p.returnPct}% every year. Here, even that doesn't happen by age ${p.planAge}.</p>`;
  } else {
    const ra = Math.max(p.currentAge, Math.ceil(rule));
    $('ruleInfo').innerHTML = `<p>This is the age your savings reach your savings goal of ${short(r.fiNumber)} if the market earns exactly ${p.returnPct}% every year, with no bad years. Real markets swing, so treat it as a best case.</p>` +
      `<p><b>Example:</b> retiring at age ${ra} works in ${n100(r.chanceAtRule)} of 100 simulations.</p>`;
  }
  const cg = n100(r.chanceAtGoal);
  $('chanceInfo').innerHTML = `<p>If you stop working at age ${p.goalAge}, this is how often your money lasts to age ${p.planAge} across 100 simulations of good and bad market years.</p>` +
    `<p><b>Example:</b> ${cg}% means the money lasts in ${cg} of 100 and runs out early in ${100 - cg}.</p>`;
  $('rChanceLab').textContent = `If You Retire at Age ${p.goalAge}`;
  $('rChance').textContent = pct(r.chanceAtGoal);
  $('rChanceHow').textContent = `Chance your money lasts to age ${p.planAge}`;

  for (const b of document.querySelectorAll('[data-chart]')) b.setAttribute('aria-pressed', String(b.dataset.chart === state.chartAt));
  const out = r.expected.ranOutAge;
  $('rLasts').textContent = out === null ? `Lasts past age ${p.planAge} at the expected return` : `Runs out at age ${out} at the expected return`;
  const lo = r.bands.map((b) => b.p10), mid = r.bands.map((b) => b.p50);
  drawChart($('chart'), {
    from: p.currentAge, to: p.planAge,
    lines: [{ start: p.currentAge, vals: lo, color: 'var(--sky)', width: 2.5 }, { start: p.currentAge, vals: mid, color: 'var(--sage)' }],
    hline: { v: r.fiNumber }, vline: { age: r.chartAge, label: 'Retire at Age ' + r.chartAge }
  });
  $('chart').setAttribute('aria-label', `Portfolio by age, retiring at age ${r.chartAge}. ` + (out === null ? `Money lasts past age ${p.planAge} at the expected return.` : `Money runs out at age ${out} at the expected return.`));

  const sp = r.spending;
  const parts = [
    ['Living, Rent Included', sp.living, '#A9C9B5'],
    [`Healthcare, ${TIER_NAME[p.healthTier]} Tier` + (p.people === 2 ? ', Two People' : ''), sp.health, '#9DBCD6'],
    ['Travel', sp.travel, '#EBC3A6'],
    ['Other', sp.other, '#CFCBD8']
  ].filter((x) => x[1] > 0);
  $('rWithdraw').textContent = money(sp.withdrawBeforeSS);
  const ssLine = p.ssAmount > 0 && p.ssAge < p.planAge ? ` Drops to ${money(sp.withdrawAfterSS)} from age ${p.ssAge}, when your Social Security or pension starts.` : '';
  $('rWithdrawHow').textContent = (p.tax > 0 ? `Your ${money(sp.total)} spending plus ${p.tax}% tax.` : 'Your spending, with no tax set.') + ssLine;
  $('spendBar').innerHTML = parts.map((x) => `<div style="width:${(x[1] / sp.total * 100).toFixed(1)}%;background:${x[2]}"></div>`).join('');
  $('spendBar').setAttribute('aria-label', parts.map((x) => `${x[0]} ${Math.round(x[1] / sp.total * 100)}%`).join(', '));
  $('spendList').innerHTML = parts.map((x) => `<div class="row"><span style="color:var(--mute)"><span class="dot" style="background:${x[2]}"></span>${esc(x[0])}</span><span>${money(x[1])}</span></div>`).join('') +
    `<div class="row subtot"><span>Spending</span><span>${money(sp.total)}</span></div>` +
    (p.tax > 0 ? `<div class="row"><span style="color:var(--mute)">Tax at ${p.tax}%</span><span>${money(sp.withdrawBeforeSS - sp.total)}</span></div>` : '');
  const yrs = Math.max(0, p.goalAge - p.currentAge);
  $('savInfo').innerHTML = `<p>You add this every year until you retire, then it stops. Each result stops it at its own age: the safe age, the earliest age or your goal age.</p>` +
    `<p>It's in today's dollars, so it keeps up with inflation on its own. Use the next box only if you expect to save more than that, for example from raises.</p>` +
    `<p><b>Example:</b> saving ${money(p.annualSavings)} a year from age ${p.currentAge} and retiring at age ${p.goalAge} counts ${yrs} year${yrs === 1 ? '' : 's'} of saving.</p>`;
  $('wrInfo').innerHTML = `<p>The share of your savings you take out each year in retirement. Your savings goal is your yearly withdrawal divided by this rate, so a lower rate means a bigger goal and a safer plan. It sets the savings goal and the best-case age; the safe age comes from the simulations.</p>` +
    `<p><b>Common picks:</b></p><ul><li>4%: the classic rule for a 30-year retirement, like retiring at age 65</li><li>3.5%: about 40 years, like retiring at age 50</li><li>3 to 3.25%: 50 years or more, like retiring in your 30s or early 40s</li></ul>` +
    `<p><b>Example:</b> at ${p.wr}%, withdrawing ${money(sp.withdrawBeforeSS)} a year needs ${money(r.fiNumber)}.</p>`;
  $('taxInfo').innerHTML = `<p>The average share of your withdrawals that goes to tax, across all your accounts. The app takes out enough to cover your spending plus this tax.</p>` +
    `<p><b>What it covers:</b> the money you take out of savings and investments to pay for your yearly spending. Enter Social Security or a pension as what you keep after tax, because it isn't taxed again here.</p>` +
    `<p><b>Rough guide for US accounts:</b></p><ul><li>Roth IRA or HSA: 0%</li><li>Regular brokerage account: often 0 to 10%, since only the gain is taxed, at 0% or 15% federal for most people</li><li>Traditional 401(k) or IRA: often 8 to 15% on $60,000 to $100,000 a year</li><li>A mix of accounts: often 5 to 15%</li></ul>` +
    `<p>Add your state's tax, or the tax of the country you move to. US citizens and green card holders still file US tax when living abroad.</p>` +
    `<p><b>Example:</b> at ${p.tax}%, spending ${money(sp.total)} means withdrawing ${money(sp.withdrawBeforeSS)}.</p>`;

  const tierUp = p.healthTier === 'high' ? 'mid' : p.healthTier === 'mid' ? 'high' : 'mid';
  const variants = [
    ['Return 1% Higher', { returnPct: p.returnPct + 1 }],
    ['Spend $5k Less a Year', { living: Math.max(0, p.living - 5000) }],
    [`Healthcare at ${TIER_NAME[tierUp]} Tier`, { healthCost: p.healthTiers[tierUp] }],
    ['Inflation Now 1% Higher', { inflNow: p.inflNow + 1 }],
    [`Withdrawal Rate ${Math.round((p.wr + 0.5) * 10) / 10}%`, { wr: p.wr + 0.5 }]
  ];
  $('sens').innerHTML = variants.map(([label, change]) => {
    const v = FIRE.ruleFiAge(Object.assign({}, p, change));
    let txt, cls;
    if (v === null && rule === null) { txt = 'Still not reached'; cls = ''; }
    else if (v === null) { txt = 'Not reached'; cls = 'bad'; }
    else if (rule === null) { txt = 'Reached at age ' + fmtAge(v); cls = 'good'; }
    else {
      const d = v - rule;
      if (Math.abs(d) < 0.05) { txt = 'No change'; cls = ''; }
      else if (d < 0) { txt = `${fmtAge(-d)} years sooner`; cls = 'good'; }
      else { txt = `${fmtAge(d)} years later`; cls = 'bad'; }
    }
    return `<div class="srow"><span class="slab" title="${esc(label)}">${esc(label)}</span><span class="sval ${cls}">${txt}</span></div>`;
  }).join('');
}

/* ---------- compare ---------- */
const STYLES = [{ color: 'var(--sage)', dash: '', css: 'solid', ink: 'var(--sageInk)' }, { color: 'var(--sky)', dash: '7 4', css: 'dashed', ink: 'var(--skyInk)' }, { color: 'var(--peach)', dash: '2 5', css: 'dotted', ink: 'var(--peachInk)' }];
function renderCompare() {
  state.compare = state.compare.filter((id) => state.scenarios.some((s) => s.id === id)).slice(0, 3);
  const one = state.scenarios.length < 2;
  $('cmpEmpty').hidden = !one;
  for (const id of ['cmpPickCard', 'cmpChartCard', 'cmpTableCard']) $(id).hidden = one;
  if (one) return;
  $('picks').innerHTML = state.scenarios.map((s) => {
    const on = state.compare.includes(s.id);
    return `<label class="check"><input type="checkbox" data-pick="${esc(s.id)}"${on ? ' checked' : ''}${!on && state.compare.length >= 3 ? ' disabled' : ''}>${esc(s.name || 'Unnamed Plan')}</label>`;
  }).join('');
  const list = state.compare.map((id) => state.scenarios.find((s) => s.id === id));
  if (!list.length) { $('cmpTable').innerHTML = ''; drawChart($('cmpChart'), { from: 30, to: 90, lines: [] }); $('cmpLegend').innerHTML = ''; return; }
  const rows = list.map((s) => { const p = params(s); return { s: s, p: p, r: FIRE.summary(p, { bands: false, chartAt: 'fi' }) }; });
  const from = Math.min(...rows.map((x) => x.p.currentAge)), to = Math.max(...rows.map((x) => x.p.planAge));
  drawChart($('cmpChart'), { from: from, to: to, lines: rows.map((x, i) => ({ start: x.p.currentAge, vals: x.r.expected.balances.map((v) => Math.max(0, v)), color: STYLES[i].color, dash: STYLES[i].dash })) });
  $('cmpLegend').innerHTML = rows.map((x, i) => `<span><i style="border-top:3px ${STYLES[i].css} ${STYLES[i].color}"></i>${esc(x.s.name || 'Unnamed Plan')}</span>`).join('');
  const cityName = (p) => CITY[p.city] ? CITY[p.city].name.split(',')[0] : 'Own numbers';
  const lines = [
    ['City', (x) => esc(cityName(x.p))],
    ['Lifestyle', (x) => LIFE_NAME[x.p.lifestyle]],
    ['Healthcare', (x) => TIER_NAME[x.p.healthTier]],
    ['Return', (x) => x.p.returnPct + '%'],
    ['Spend a Year', (x) => short(x.r.spending.total)],
    ['Savings Goal', (x) => short(x.r.fiNumber)],
    ['Safe Age', (x) => x.r.simFiAge === null ? '–' : `<b>Age ${x.r.simFiAge}</b> <span class="small">(${x.p.successTarget}%)</span>`],
    ['Earliest Age, Best Case', (x) => x.r.ruleFiAge === null ? '–' : 'Age ' + fmtAge(x.r.ruleFiAge) + ` <span class="small">(${pct(x.r.chanceAtRule)})</span>`],
    ['Chance Money Lasts If You Retire at Goal Age', (x) => pct(x.r.chanceAtGoal) + ` <span class="small">(age ${x.p.goalAge})</span>`],
    ['Money Lasts To', (x) => x.r.expected.ranOutAge === null ? `Past age ${x.p.planAge}` : `Age ${x.r.expected.ranOutAge}`]
  ];
  const w = Math.floor(66 / rows.length);
  $('cmpTable').innerHTML = `<thead><tr><th scope="col" style="width:34%"><br></th>${rows.map((x, i) => `<th scope="col" style="width:${w}%;color:${STYLES[i].ink}">${esc(x.s.name || 'Unnamed Plan')}</th>`).join('')}</tr></thead><tbody>` +
    lines.map(([lab, f]) => `<tr><th scope="row">${lab}</th>${rows.map((x) => `<td>${f(x)}</td>`).join('')}</tr>`).join('') + '</tbody>';
}
$('cmpAdd').addEventListener('click', () => {
  newScenario();
  location.hash = 'plan';
  setTimeout(editName, 50);
});
$('picks').addEventListener('change', (e) => {
  const id = e.target.dataset.pick; if (!id) return;
  if (e.target.checked) { if (state.compare.length < 3) state.compare.push(id); }
  else state.compare = state.compare.filter((x) => x !== id);
  save(); renderCompare();
});

/* ---------- views ---------- */
let view = 'plan';
function show(v) {
  if (!['plan', 'results', 'compare'].includes(v)) v = 'plan';
  view = v;
  for (const s of document.querySelectorAll('section[data-view]')) s.classList.toggle('on', s.dataset.view === v);
  for (const a of document.querySelectorAll('[data-nav]')) { if (a.dataset.nav === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
  $('strip').classList.toggle('off', v === 'plan');
  $('title').textContent = { plan: 'Your Plan', results: 'Your Results', compare: 'Compare Plans' }[v];
  if (v === 'compare') renderCompare();
  for (const id of ['chart', 'cmpChart']) drawChart($(id));
}
window.addEventListener('hashchange', () => { show(location.hash.slice(1)); window.scrollTo(0, 0); });

let timer = 0;
function schedule() { clearTimeout(timer); timer = setTimeout(run, 120); }
function run() {
  const p = params(cur());
  renderResults(p, FIRE.summary(p, { chartAt: state.chartAt }));
  if (view === 'compare') renderCompare();
  save();
}

/* ---------- first-visit tour ---------- */
const TOUR_KEY = 'fire-calc-tour';
const TOUR = [
  { v: 'plan', t: '1. Your Plan', d: 'Enter your age, savings, what you save each year and where you want to retire. Every box starts with an example you can change.' },
  { v: 'results', t: '2. Your Results', d: 'See your savings goal and the age you can safely retire. Tap the "i" on a box to see how it is worked out.' },
  { v: 'compare', t: '3. Compare Plans', d: 'Copy your plan, change a few numbers and see up to three plans side by side. Your plans stay only in this browser.' }
];
let tourAt = 0, tourFrom = null;
function tourShow(i) {
  tourAt = i;
  const st = TOUR[i];
  location.hash = st.v;
  $('tourStep').textContent = 'Step ' + (i + 1) + ' of 3';
  $('tourTitle').textContent = st.t;
  $('tourText').textContent = st.d;
  document.querySelectorAll('#tour .dots i').forEach((d, k) => d.classList.toggle('on', k === i));
  $('tourBack').hidden = i === 0;
  $('tourNext').textContent = i === TOUR.length - 1 ? 'Start planning' : 'Next';
  $('tourTitle').focus();
}
function tourOpen() { tourFrom = document.activeElement; $('tour').hidden = false; tourShow(0); }
function tourClose() {
  $('tour').hidden = true;
  try { localStorage.setItem(TOUR_KEY, 'done'); } catch (e) { /* storage may be off */ }
  location.hash = 'plan';
  if (tourFrom && tourFrom.focus) tourFrom.focus();
}
$('tourSkip').addEventListener('click', tourClose);
$('tourBack').addEventListener('click', () => tourShow(Math.max(0, tourAt - 1)));
$('tourNext').addEventListener('click', () => { if (tourAt < TOUR.length - 1) tourShow(tourAt + 1); else tourClose(); });
$('tour').addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { tourClose(); return; }
  if (e.key !== 'Tab') return;
  const f = [...$('tour').querySelectorAll('button')].filter((b) => !b.hidden);
  if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
  else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
});

fillForm();
show(location.hash.slice(1));
run();
let seen = null;
try { seen = localStorage.getItem(TOUR_KEY); } catch (e) { seen = 'done'; }
if (!seen) tourOpen();
}
