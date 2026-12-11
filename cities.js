/*
 * City presets, in US dollars per year (today's dollars). Every value can be edited in the app.
 *
 * living: livingcost.org "cost of living for one person, rent included", monthly figure x 12,
 *   rounded to $100. A typical local budget, not a lavish one. All pages say updated June 21, 2026.
 *   Read December 11, 2026.
 * infl: IMF World Economic Outlook, October 2026, Statistical Appendix tables A6 and A7,
 *   consumer prices, projection for 2031 (the furthest year shown), used as a long-run assumption.
 * health: per person per year, for cover only (premiums or public contributions, not co-pays).
 *   low = public or basic local cover, mid = good private local insurance, high = premium
 *   international plan. A value with an entry in hs (health sources) is backed by that source;
 *   every other health value is an estimate.
 */
window.CITY_SOURCES = {
  living: { name: 'livingcost.org, one person with rent', url: 'https://livingcost.org/', asOf: 'updated June 21, 2026' },
  infl: { name: 'IMF World Economic Outlook, October 2026, projection for 2031', url: 'https://www.imf.org/-/media/files/publications/weo/2026/october/english/tablea.pdf', asOf: 'October 2026' },
  aca: { name: 'KFF, 2026 average Marketplace premiums for a 40-year-old, before subsidies', url: 'https://www.kff.org/affordable-care-act/state-indicator/average-marketplace-premiums-by-metal-tier/', asOf: '2026 plan year' },
  pp: { name: 'Pacific Prime, average individual international health insurance premium, 2025', url: 'https://www.pacificprime.com/cost-of-health-insurance-2026', asOf: '2025 data' },
  es: { name: 'Spain Ministry of Health, special health-care agreement: €60 a month under 65, €157 from 65', url: 'https://www.sanidad.gob.es/servCiudadanos/internacional/convenioEspecial.htm', asOf: 'read Dec 2026, at €1 = $1.0865' },
  tw: { name: 'Taiwan NHI, Category 6 premium NT$826 a month', url: 'https://www.nhi.gov.tw/en/np-201-2.html', asOf: 'since 2021, at about NT$32 = $1' },
  kr: { name: 'Korea NHIS minimum for foreign regional members, ₩158,630 a month (via Banksalad)', url: 'https://www.banksalad.com/articles/%EB%B3%B4%ED%97%98-%EC%99%B8%EA%B5%AD%EC%9D%B8%EB%B3%B4%ED%97%98-%EC%99%B8%EA%B5%AD%EC%9D%B8%EA%B1%B4%EA%B0%95%EB%B3%B4%ED%97%98', asOf: '2026, at ₩1,312 = $1' }
};

// hs: which health tiers have a source, as [low, mid, high] source ids (null = estimate).
window.CITIES = [
  { id: 'lisbon', name: 'Lisbon, Portugal', living: 23600, infl: 1.9, health: [800, 2000, 5500], hs: [null, null, null] },
  { id: 'porto', name: 'Porto, Portugal', living: 19200, infl: 1.9, health: [800, 1800, 5500], hs: [null, null, null] },
  { id: 'valencia', name: 'Valencia, Spain', living: 21700, infl: 2.0, health: [780, 2000, 5500], hs: ['es', null, null] },
  { id: 'barcelona', name: 'Barcelona, Spain', living: 25500, infl: 2.0, health: [780, 2200, 6000], hs: ['es', null, null] },
  { id: 'paris', name: 'Paris, France', living: 29500, infl: 1.8, health: [1500, 3000, 7000], hs: [null, null, null] },
  { id: 'athens', name: 'Athens, Greece', living: 17300, infl: 2.1, health: [900, 1800, 5500], hs: [null, null, null] },
  { id: 'split', name: 'Split, Croatia', living: 19200, infl: 2.5, health: [800, 1600, 5000], hs: [null, null, null] },
  { id: 'budapest', name: 'Budapest, Hungary', living: 19000, infl: 3.0, health: [800, 1500, 5000], hs: [null, null, null] },
  { id: 'prague', name: 'Prague, Czechia', living: 22800, infl: 2.0, health: [900, 1800, 5500], hs: [null, null, null] },
  { id: 'taipei', name: 'Taipei, Taiwan', living: 15000, infl: 1.5, health: [310, 1800, 5000], hs: ['tw', null, null] },
  { id: 'tokyo', name: 'Tokyo, Japan', living: 20100, infl: 2.0, health: [1500, 2500, 7060], hs: [null, null, 'pp'] },
  { id: 'seoul', name: 'Seoul, South Korea', living: 15600, infl: 2.0, health: [1450, 2400, 6000], hs: ['kr', null, null] },
  { id: 'shanghai', name: 'Shanghai, China', living: 13800, infl: 2.0, health: [800, 2000, 7680], hs: [null, null, 'pp'] },
  { id: 'singapore', name: 'Singapore', living: 37300, infl: 2.0, health: [3000, 5000, 8100], hs: [null, null, 'pp'] },
  { id: 'kualalumpur', name: 'Kuala Lumpur, Malaysia', living: 11900, infl: 2.0, health: [600, 1500, 4500], hs: [null, null, null] },
  { id: 'penang', name: 'Penang, Malaysia', living: 9100, infl: 2.0, health: [600, 1400, 4500], hs: [null, null, null] },
  { id: 'chiangmai', name: 'Chiang Mai, Thailand', living: 9000, infl: 2.0, health: [600, 1500, 4500], hs: [null, null, null] },
  { id: 'bangkok', name: 'Bangkok, Thailand', living: 12000, infl: 2.0, health: [700, 1800, 5000], hs: [null, null, null] },
  { id: 'danang', name: 'Da Nang, Vietnam', living: 8400, infl: 3.8, health: [500, 1200, 4500], hs: [null, null, null] },
  { id: 'bali', name: 'Bali, Indonesia', living: 13400, infl: 2.5, health: [600, 1500, 5000], hs: [null, null, null] },
  { id: 'mexicocity', name: 'Mexico City, Mexico', living: 17700, infl: 3.0, health: [800, 2000, 5500], hs: [null, null, null] },
  { id: 'merida', name: 'Mérida, Mexico', living: 14400, infl: 3.0, health: [700, 1800, 5000], hs: [null, null, null] },
  { id: 'medellin', name: 'Medellín, Colombia', living: 13900, infl: 3.0, health: [600, 1500, 5000], hs: [null, null, null] },
  { id: 'panama', name: 'Panama City, Panama', living: 19100, infl: 2.0, health: [1000, 2400, 6000], hs: [null, null, null] },
  { id: 'austin', name: 'Austin, United States', living: 29700, infl: 1.9, health: [5110, 7930, 15500], hs: ['aca', 'aca', 'pp'] },
  { id: 'sanfrancisco', name: 'San Francisco, United States', living: 49300, infl: 1.9, health: [5280, 6840, 15500], hs: ['aca', 'aca', 'pp'] }
];
