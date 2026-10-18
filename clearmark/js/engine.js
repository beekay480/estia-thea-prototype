// ClearMark scoring engine. Pure functions: the same code runs in the browser and
// in the regression suite (tests/engine.test.mjs), which encodes the trust rules.
import {
  NICE, COORDINATED, GOODS_SYNONYMS, DESCRIPTIVE_TAILS, LAUDATORY, GEOGRAPHIC, PROTECTED_TERMS,
  DESCRIPTIVE_BY_CLASS, CONCEPTS, LEXICON, MARKETS, SECTORS, sectorCloseness,
} from './data.js';

// All weights and thresholds live here, in one place.
export const WEIGHTS = {
  serious: 0.8, moderate: 0.55, collapse: 0.3, nearIdentical: 0.92,
  sameClass: 0.75, coordinated: 0.45, unrelated: 0.05, textBonusSame: 0.25, textBonusCoord: 0.2, textOnly: 0.3,
  status: { Registered: 1, Pending: 0.65, Opposed: 0.55 },
  descriptiveRight: 0.7, familyBoost: 0.12, crowdStart: 3, crowdStep: 0.025, crowdMax: 0.2,
  coexistMin: 3, coexistBand: 0.03, hitFloor: 0.6,
  web: { sign: 0.45, market: 0.35, established: 0.2, strong: 0.72, some: 0.5, minSign: 0.72 },
  confidence: { register: 0.45, freshness: 0.2, goods: 0.2, channels: 0.15 },
  madridCap: 0.6, cost: { crawlQuery: 0.04, companyLookup: 0.15, model: 0 },
};

export const TIERS = ['Low', 'Medium', 'High', 'Not registrable', 'Knock-out'];
export const TIER_ACTION = {
  'Knock-out': 'Stop, do not spend legal budget',
  'Not registrable': 'Refused regardless of who holds what',
  High: 'Resolve it or rename',
  Medium: 'Worth twenty minutes of counsel',
  Low: 'Ready for legal clearance',
};
const rank = (t) => TIERS.indexOf(t);
export const worstTier = (tiers) => tiers.reduce((w, t) => (rank(t) > rank(w) ? t : w), 'Low');
const LIVE = new Set(['Registered', 'Pending', 'Opposed']);
export const isLive = (m) => LIVE.has(m.status);

// ---------------------------------------------------------------- strings

export function normalize(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
    .replace(/&/g, ' AND ').replace(/[^A-Z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}
export function tokens(s) { return normalize(s).split(' ').filter(Boolean); }

export function dominant(s) {
  let t = tokens(s);
  if (t[0] === 'THE' && t.length > 1) t = t.slice(1);
  while (t.length > 1 && DESCRIPTIVE_TAILS.includes(t[t.length - 1])) t = t.slice(0, -1);
  return t.join('');
}

export function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}
export const editSim = (a, b) => (a || b ? 1 - levenshtein(a, b) / Math.max(a.length, b.length) : 0);

function trigrams(s) {
  const p = `  ${s.toLowerCase()} `;
  const set = new Set();
  for (let i = 0; i < p.length - 2; i++) set.add(p.slice(i, i + 3));
  return set;
}
// pg_trgm-style similarity.
export function trigramSim(a, b) {
  const A = trigrams(a), B = trigrams(b);
  let inter = 0;
  A.forEach((g) => { if (B.has(g)) inter++; });
  return inter / (A.size + B.size - inter);
}

// Phonetic keys under each target language's rules rather than English ones.
const PHON = {
  en: [[/PH/g, 'F'], [/GH/g, 'G'], [/CK/g, 'K'], [/QU/g, 'KW'], [/Q/g, 'K'], [/X/g, 'KS'], [/C(?=[EIY])/g, 'S'], [/C/g, 'K'],
    [/Z/g, 'S'], [/WR/g, 'R'], [/KN/g, 'N'], [/TH/g, 'T'], [/EE|EA|IE/g, 'I'], [/OO|OU/g, 'U'], [/Y/g, 'I'], [/(?<=.{3})E$/, '']],
  de: [[/SCH/g, 'S'], [/CH/g, 'K'], [/PH/g, 'F'], [/EI|AI/g, 'AI'], [/IE/g, 'I'], [/EU/g, 'OI'], [/V/g, 'F'], [/W/g, 'V'],
    [/Z/g, 'TS'], [/QU/g, 'KV'], [/CK/g, 'K'], [/C/g, 'K'], [/Y/g, 'I'], [/TH/g, 'T'], [/DT|D$/g, 'T'], [/X/g, 'KS']],
  fr: [[/EAU|AU/g, 'O'], [/OU/g, 'U'], [/OI/g, 'UA'], [/QU/g, 'K'], [/PH/g, 'F'], [/CH/g, 'S'], [/C(?=[EIY])/g, 'S'], [/C/g, 'K'],
    [/G(?=[EI])/g, 'J'], [/GN/g, 'NI'], [/^H/, ''], [/(?<=[AEIOU])S(?=[AEIOU])/g, 'Z'], [/(ER|EZ|ET)$/, 'E'], [/[TDSXZP]$/, ''],
    [/AI|EI/g, 'E'], [/Y/g, 'I'], [/W/g, 'V']],
  nl: [[/IJ/g, 'EI'], [/OE/g, 'U'], [/UI/g, 'OI'], [/SCH/g, 'SX'], [/CH/g, 'X'], [/G/g, 'X'], [/PH/g, 'F'], [/QU/g, 'KV'],
    [/C(?=[EIY])/g, 'S'], [/C/g, 'K'], [/V/g, 'F'], [/W/g, 'V'], [/Y/g, 'I'], [/Z/g, 'S'], [/D$/, 'T']],
  es: [[/CH/g, '%'], [/LL/g, 'I'], [/Y/g, 'I'], [/H/g, ''], [/%/g, 'CH'], [/QU/g, 'K'], [/J/g, 'H'], [/G(?=[EI])/g, 'H'],
    [/V/g, 'B'], [/Z/g, 'S'], [/C(?=[EI])/g, 'S'], [/C/g, 'K'], [/W/g, 'U'], [/X/g, 'KS']],
  it: [[/CH/g, 'K'], [/GH/g, 'G'], [/GLI/g, 'LI'], [/GN/g, 'NI'], [/SC(?=[EI])/g, 'S'], [/C(?=[EI])/g, '%'], [/C/g, 'K'],
    [/G(?=[EI])/g, '&'], [/H/g, ''], [/QU/g, 'KU'], [/Z/g, 'TS'], [/Y/g, 'I'], [/W/g, 'V'], [/J/g, 'I'], [/%/g, 'C'], [/&/g, 'J']],
};
export function phoneticKey(s, lang = 'en') {
  let w = dominant(s).replace(/[^A-Z]/g, '');
  for (const [re, rep] of PHON[lang] || PHON.en) w = w.replace(re, rep);
  return w.replace(/(.)\1+/g, '$1');
}
export function phoneticSim(a, b, langs = ['en']) {
  let best = { score: 0, lang: langs[0] };
  for (const lang of langs) {
    const ka = phoneticKey(a, lang), kb = phoneticKey(b, lang);
    const score = ka && kb ? editSim(ka, kb) : 0;
    if (score > best.score) best = { score, lang, keys: [ka, kb] };
  }
  return best;
}

const CONCEPT_OF = new Map(CONCEPTS.flatMap((c) => c.words.map((w) => [w, c.id])));
export function conceptualSim(a, b) {
  const ta = tokens(a).filter((t) => !DESCRIPTIVE_TAILS.includes(t));
  const tb = tokens(b).filter((t) => !DESCRIPTIVE_TAILS.includes(t));
  const ca = ta.map((t) => CONCEPT_OF.get(t)).filter(Boolean);
  const cb = tb.map((t) => CONCEPT_OF.get(t)).filter(Boolean);
  if (!ca.length || !cb.length) return { score: 0 };
  const shared = ca.filter((c) => cb.includes(c));
  if (!shared.length) return { score: 0 };
  const sameWords = ta.join(' ') === tb.join(' ');
  if (sameWords) return { score: 0 };
  const fullA = ca.length === ta.length, fullB = cb.length === tb.length;
  if (fullA && fullB && new Set(ca).size === new Set(cb).size && shared.length === new Set(ca).size)
    return { score: 0.86, concepts: [...new Set(shared)] };
  return { score: shared.length / Math.max(ta.length, tb.length) * 0.7, concepts: [...new Set(shared)] };
}

// Sign similarity, compared the way an examiner compares them.
export function signSimilarity(candidate, mark, langs = ['en']) {
  const a = dominant(candidate), b = dominant(mark);
  const strategies = [];
  if (a && a === b) strategies.push({ strategy: 'exact', score: 1 });
  const [s, l] = a.length <= b.length ? [a, b] : [b, a];
  if (s.length >= 4 && s !== l && l.includes(s)) strategies.push({ strategy: 'containment', score: 0.7 + 0.25 * (s.length / l.length) });
  strategies.push({ strategy: 'edit distance', score: editSim(a, b) });
  strategies.push({ strategy: 'trigram', score: trigramSim(a, b) });
  // Dominant element of a multi-word mark compared on its own.
  const markTokens = tokens(mark).filter((t) => t.length >= 4 && !DESCRIPTIVE_TAILS.includes(t));
  if (markTokens.length > 1) {
    for (const t of markTokens) {
      const sc = Math.max(t === a ? 1 : 0, editSim(a, t)) * 0.95;
      strategies.push({ strategy: `dominant element "${t}"`, score: sc });
    }
  }
  const ph = phoneticSim(candidate, mark, langs);
  strategies.push({ strategy: `phonetic (${ph.lang})`, score: ph.score * 0.95, keys: ph.keys });
  const co = conceptualSim(candidate, mark);
  if (co.score) strategies.push({ strategy: `conceptual (${co.concepts.join(', ')})`, score: co.score });
  const best = strategies.reduce((x, y) => (y.score > x.score ? y : x));
  return { score: round(best.score), strategy: best.strategy, all: strategies.map((x) => ({ ...x, score: round(x.score) })) };
}

// ---------------------------------------------------------------- goods

const SYN_ENTRIES = Object.entries(GOODS_SYNONYMS).flatMap(([concept, words]) => words.map((w) => [w, concept]))
  .sort((x, y) => y[0].length - x[0].length);
export function goodsConcepts(text) {
  let t = ` ${String(text || '').toLowerCase().replace(/[^a-z\- ]/g, ' ')} `;
  const out = new Set();
  for (const [w, c] of SYN_ENTRIES) {
    if (t.includes(` ${w} `)) { out.add(c); t = t.split(` ${w} `).join(' '); }
  }
  return out;
}

export function goodsOverlap(candClasses, candGoods, mark) {
  const cg = goodsConcepts(candGoods);
  let best = { score: 0, reason: 'unrelated goods', textOnly: false };
  let textCovered = true;
  for (const mc of mark.classes) {
    const text = mark.goods?.[mc];
    if (!text) textCovered = false;
    const mgc = goodsConcepts(text);
    const shared = [...cg].filter((c) => mgc.has(c));
    for (const cc of candClasses) {
      let score, reason;
      if (cc === mc) {
        score = WEIGHTS.sameClass + (shared.length ? WEIGHTS.textBonusSame : 0);
        reason = `same class ${mc}${shared.length ? `, goods wording overlaps (${shared.join(', ')})` : ''}`;
      } else if ((COORDINATED[cc] || []).includes(mc)) {
        score = WEIGHTS.coordinated + (shared.length ? WEIGHTS.textBonusCoord : 0);
        reason = `coordinated classes ${cc} and ${mc}${shared.length ? `, goods wording overlaps (${shared.join(', ')})` : ''}`;
      } else if (shared.length) {
        score = WEIGHTS.textOnly; reason = `goods wording overlaps across unrelated classes (${shared.join(', ')})`;
      } else { score = WEIGHTS.unrelated; reason = `class ${cc} vs ${mc}: unrelated goods`; }
      if (score > best.score) best = { score, reason, candClass: cc, markClass: mc };
    }
  }
  return { ...best, score: round(Math.min(1, best.score)), textCovered };
}

// ---------------------------------------------------------------- right strength

export function isDescriptiveFor(word, cls) {
  const w = dominant(word);
  return LAUDATORY.includes(w) || (DESCRIPTIVE_BY_CLASS[cls] || []).includes(w);
}
export function rightStrength(mark) {
  let score = WEIGHTS.status[mark.status] ?? 0;
  const reasons = [`${mark.status.toLowerCase()} right`];
  const words = tokens(mark.mark).filter((t) => !DESCRIPTIVE_TAILS.includes(t));
  const weak = words.length && words.every((w) => mark.classes.some((c) => isDescriptiveFor(w, c)));
  if (weak) { score *= WEIGHTS.descriptiveRight; reasons.push('descriptive word, narrow protection'); }
  return { score: round(score), reason: reasons.join('; ') };
}

// ---------------------------------------------------------------- register-level signals

export function families(register) {
  const byOwner = {};
  register.filter(isLive).forEach((m) => { (byOwner[m.owner] ||= []).push(m); });
  const out = [];
  for (const [owner, marks] of Object.entries(byOwner)) {
    const roots = {};
    marks.forEach((m) => { const r = dominant(m.mark).slice(0, 5); if (r.length === 5) (roots[r] ||= new Set()).add(m.mark); });
    for (const [root, set] of Object.entries(roots)) if (set.size >= 3) out.push({ owner, root, marks: [...set] });
  }
  return out;
}

export function crowding(candidate, cls, register, excludeId) {
  const p = dominant(candidate).slice(0, 3);
  const crowd = register.filter((m) => m.id !== excludeId && isLive(m) && m.classes.includes(cls) && dominant(m.mark).startsWith(p));
  const n = crowd.length;
  const factor = 1 - Math.min(WEIGHTS.crowdMax, Math.max(0, n - WEIGHTS.crowdStart) * WEIGHTS.crowdStep);
  return { prefix: p, count: n, factor: round(factor) };
}

const coexistCache = new WeakMap();
export function coexistencePairs(register, cls) {
  let byClass = coexistCache.get(register);
  if (!byClass) { byClass = {}; coexistCache.set(register, byClass); }
  if (byClass[cls]) return byClass[cls];
  const live = register.filter((m) => isLive(m) && m.status === 'Registered' && m.classes.includes(cls));
  const pairs = [];
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      if (live[i].owner === live[j].owner) continue;
      const s = signSimilarity(live[i].mark, live[j].mark).score;
      if (s >= 0.6) pairs.push({ a: live[i], b: live[j], score: s });
    }
  }
  byClass[cls] = pairs;
  return pairs;
}

export function enforcementSentence(owner) {
  const e = owner?.enforcement;
  if (!e) return { text: 'No opposition activity on file for this owner. This is an absence of data, not a low-risk signal.', active: false };
  return {
    text: `Filed ${e.oppositions} oppositions in ${e.years} years across ${e.classes.length} classes, concluded ${e.won} in their favour, median ${e.medianDays} days after publication. Same firm on file each time: ${e.firm}.`,
    active: e.oppositions / Math.max(1, e.marksHeld) >= 1 && e.won / e.oppositions >= 0.5 && e.medianDays <= 45,
  };
}

// ---------------------------------------------------------------- tiers

export function baseTier(sign, goods, strength, mark, nearSign = sign) {
  if (nearSign >= WEIGHTS.nearIdentical && mark.status === 'Registered' && goods >= WEIGHTS.sameClass) return 'Knock-out';
  if (Math.min(sign, goods, strength) < WEIGHTS.collapse) return 'Low';
  const axes = [sign, goods, strength];
  const serious = axes.filter((x) => x >= WEIGHTS.serious).length;
  const moderate = axes.filter((x) => x >= WEIGHTS.moderate && x < WEIGHTS.serious).length;
  if (serious >= 2) return 'High';
  if (serious >= 1 && moderate >= 1) return 'Medium';
  return 'Low';
}

// ---------------------------------------------------------------- absolute grounds

export function absoluteGrounds(candidate, classes, register) {
  const words = tokens(candidate).filter((t) => !DESCRIPTIVE_TAILS.includes(t));
  const results = [];
  for (const cls of classes) {
    const problems = [];
    for (const w of words) {
      if (LAUDATORY.includes(w)) problems.push({ word: w, ground: 'purely laudatory' });
      else if ((DESCRIPTIVE_BY_CLASS[cls] || []).includes(w)) problems.push({ word: w, ground: `descriptive of ${NICE[cls]?.toLowerCase() || `class ${cls}`} goods` });
      else if (GEOGRAPHIC.includes(w)) problems.push({ word: w, ground: 'geographic indication of origin' });
      const pt = PROTECTED_TERMS.find((p) => (p.suffix ? w.endsWith(p.term) : w === p.term) && (p.classes === 'all' || p.classes.includes(cls)));
      if (pt) problems.push({ word: w, ground: `collides with a protected term (${pt.kind})`, protectedTerm: true });
    }
    const allWeak = words.length > 0 && words.every((w) => problems.some((p) => p.word === w));
    const fails = allWeak || problems.some((p) => p.protectedTerm);
    // Register evidence: live marks in this class containing the term, and refusals with case numbers.
    const evidence = [...new Set(problems.map((p) => p.word))].map((w) => {
      const containing = register.filter((m) => m.classes.includes(cls) && tokens(m.mark).includes(w));
      return {
        word: w,
        live: containing.filter(isLive).map((m) => ({ id: m.id, mark: m.mark })),
        refused: containing.filter((m) => m.status === 'Refused').map((m) => ({ id: m.id, mark: m.mark, case: m.refusal?.case, ground: m.refusal?.ground })),
      };
    });
    results.push({ cls, fails, problems, evidence });
  }
  return results;
}

// ---------------------------------------------------------------- linguistic

export function linguisticScreen(candidate, markets) {
  const langs = [...new Set(markets.flatMap((m) => MARKETS[m]?.languages || []))];
  const toks = tokens(candidate);
  const findings = LEXICON.filter((e) => langs.includes(e.lang) && toks.some((t) => t === e.term || (t.startsWith(e.term) && t.length <= e.term.length + 1)))
    .map((e) => ({ ...e, status: e.severity === 'severe' ? 'Pending native-speaker review before shown as blocking' : 'Shown as advisory' }));
  return { languages: langs, findings, spellability: spellability(candidate) };
}
export function spellability(candidate) {
  const w = dominant(candidate);
  const issues = [];
  if (/PH/.test(w) && /F/.test(w) === false) issues.push('PH could be heard as F');
  if (/[CK]/.test(w)) issues.push('C/K ambiguity');
  if (/Y/.test(w)) issues.push('Y/I ambiguity');
  if (/([B-DF-HJ-NP-TV-Z])\1/.test(w)) issues.push('double consonant');
  if (/KN|WR|GH|MB$/.test(w)) issues.push('silent letter');
  if (/QU|X/.test(w)) issues.push('QU/X spelling choices');
  if (w.length > 10) issues.push('long');
  const score = Math.max(0, 1 - issues.length * 0.12);
  return { score: round(score), rating: score >= 0.8 ? 'easy to spell after hearing once' : score >= 0.6 ? 'some spelling ambiguity' : 'hard to spell after hearing once', issues };
}

// ---------------------------------------------------------------- web presence (phase 1)

export function nameVariants(candidate) {
  const d = dominant(candidate);
  const lower = d.toLowerCase();
  const spelling = new Set([
    lower.replace(/i/g, 'y'), lower.replace(/y/g, 'i'), lower.replace(/c/g, 'k'), lower.replace(/k/g, 'c'),
    lower.replace(/ph/g, 'f'), lower.replace(/f/g, 'ph'), lower.replace(/(.)\1/g, '$1'), lower.replace(/qu/g, 'kw'),
  ]);
  spelling.delete(lower);
  const translated = new Set();
  tokens(candidate).forEach((t) => {
    const c = CONCEPT_OF.get(t);
    if (c) CONCEPTS.find((x) => x.id === c).words.filter((w) => w !== t).forEach((w) => translated.add(normalize(candidate).replace(t, w).toLowerCase()));
  });
  return { exact: [lower], spelling: [...spelling], soundAlike: [phoneticKey(candidate, 'en').toLowerCase()], translated: [...translated] };
}

export function establishment(hit) {
  if (hit.parked) return { score: 0.05, reason: 'parked domain' };
  const age = Math.min(1, hit.domainAgeYears / 8);
  const listings = Math.min(1, Math.log10(1 + hit.listings) / 2);
  const channels = Math.min(1, hit.channels / 4);
  const recent = hit.lastActivityDays <= 30 ? 1 : hit.lastActivityDays <= 180 ? 0.5 : 0.1;
  const firstSeenYears = (Date.now() - Date.parse(hit.firstSeen)) / (365 * 86400000);
  const tenure = Math.min(1, firstSeenYears / 5);
  const score = 0.2 * age + 0.2 * listings + 0.2 * channels + 0.25 * recent + 0.15 * tenure;
  return { score: round(score), reason: `${hit.channels} channel(s), ${hit.listings} listing(s), active ${hit.lastActivityDays} days ago, first seen ${hit.firstSeen}` };
}

export function webPresence(candidate, sector, markets, web, { includeCompanyRegisters = false } = {}) {
  const langs = [...new Set(markets.flatMap((m) => MARKETS[m]?.languages || []))];
  const hits = [];
  for (const h of web) {
    if (h.companyRegister && !includeCompanyRegisters) continue;
    if (!h.markets.some((m) => markets.includes(m))) continue;
    const sign = signSimilarity(candidate, h.name, langs);
    if (sign.score < WEIGHTS.web.minSign) continue;
    const market = sectorCloseness(sector, h.sector);
    const est = establishment(h);
    const score = WEIGHTS.web.sign * sign.score + WEIGHTS.web.market * market + WEIGHTS.web.established * est.score;
    hits.push({ hit: h, sign, market: round(market), established: est, score: round(score) });
  }
  hits.sort((a, b) => b.score - a.score);
  const perMarket = markets.map((m) => {
    const mh = hits.filter((x) => x.hit.markets.includes(m));
    const top = mh[0];
    const rating = !top ? 'No prior use found' : top.score >= WEIGHTS.web.strong && top.market >= 0.6 ? 'Strong prior use'
      : top.score >= WEIGHTS.web.some ? 'Some prior use' : 'No prior use found';
    return { market: m, rating, hits: mh };
  });
  return { hits, perMarket };
}

// ---------------------------------------------------------------- availability

const hash = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);
export const AVAILABILITY_CHANNELS = {
  domains: ['.com', '.eu', '.co.uk', '.de', '.nl', '.co.za'],
  handles: ['Instagram', 'TikTok', 'X', 'LinkedIn'],
  apps: ['App Store', 'Google Play'],
};
// Simulated provider. Deterministic per name and channel. A live RDAP check can replace .com.
export function simulatedAvailability(candidate, web) {
  const d = dominant(candidate).toLowerCase();
  const inWeb = web.some((h) => dominant(h.name).toLowerCase() === d);
  const takenP = Math.max(0.15, 0.85 - d.length * 0.08);
  const out = [];
  for (const [group, list] of Object.entries(AVAILABILITY_CHANNELS)) {
    for (const ch of list) {
      const taken = inWeb && (ch === '.com' || group === 'handles') ? true : (hash(d + ch) % 1000) / 1000 < takenP;
      out.push({ group, channel: ch, name: group === 'domains' ? `${d}${ch}` : group === 'handles' ? `@${d}` : d, status: taken ? 'taken' : 'available', source: 'simulated provider' });
    }
  }
  return out;
}

// ---------------------------------------------------------------- confidence (R4)

export function regionCoverage(market, phase, snapshots, now = Date.now()) {
  const def = MARKETS[market];
  const sources = [];
  if (phase >= 2) def.offices.forEach((o) => sources.push(o));
  if (phase >= 3 && def.madrid) sources.push('WIPO');
  const notes = [];
  let register;
  if (phase < 2) { register = 0; notes.push('No trademark register is checked in phase 1.'); }
  else if (def.offices.length) {
    register = phase >= 3 ? 1 : 0.9;
    if (phase < 3) notes.push('WIPO Madrid designations are not connected yet (phase 3).');
  } else if (phase >= 3) {
    register = WEIGHTS.madridCap;
    notes.push(`${def.label} is covered through Madrid designations only. Marks filed directly at the national office are outside our data, so confidence cannot reach full.`);
  } else { register = 0; notes.push(`No register for ${def.label} is connected in phase ${phase}.`); }
  const ages = sources.map((s) => (now - Date.parse(snapshots[s].fetchedAt)) / 86400000);
  const oldest = ages.length ? Math.max(...ages) : 0;
  const freshness = !sources.length ? 1 : oldest <= 2 ? 1 : oldest <= 7 ? 0.9 : 0.6;
  if (oldest > 7) notes.push(`Stale data: the oldest snapshot is ${Math.round(oldest)} days old, which lowers confidence.`);
  return { sources, register, freshness, oldestDays: round(oldest), notes };
}

export function confidence({ register, freshness, goods, channels, phase }) {
  const W = WEIGHTS.confidence;
  if (phase < 2) {
    // Phase 1 measures web coverage only, and says so.
    return round(0.6 * channels + 0.4 * freshness);
  }
  return round(W.register * register + W.freshness * freshness + W.goods * goods + W.channels * channels);
}

// ---------------------------------------------------------------- a screening run

/**
 * ctx: { register, owners, web, snapshots, phase, now, availability: async (name) => [...] }
 * input: { company, sector, goods, classes, markets, names }
 */
export async function runScreening(input, ctx) {
  const now = ctx.now ?? Date.now();
  const at = () => new Date(now + audit.length).toISOString();
  const audit = [];
  const log = (step, detail, extra = {}) => audit.push({ at: at(), step, detail, ...extra });
  const phase = ctx.phase;
  const owners = Object.fromEntries(ctx.owners.map((o) => [o.id, o]));
  const classes = input.classes.map(Number);
  const goods = input.goods || SECTORS[input.sector]?.goods || '';
  const fams = phase >= 2 ? families(ctx.register) : [];
  let cost = 0;

  log('input', `Company "${input.company}", sector ${SECTORS[input.sector]?.label || input.sector}, classes ${classes.join(', ')}, markets ${input.markets.join(', ')}, ${input.names.length} candidate name(s). Phase ${phase}.`);

  const candidates = [];
  for (const name of input.names) {
    const langs = [...new Set(input.markets.flatMap((m) => MARKETS[m].languages))];
    const result = { name, dominant: dominant(name), regions: [], web: null, availability: [], grounds: null, language: null, channelsFailed: [] };

    // Web crawl, live per run, from phase 1.
    const variants = nameVariants(name);
    const queries = [...variants.exact, ...variants.spelling, ...variants.soundAlike, ...variants.translated];
    cost += queries.length * WEIGHTS.cost.crawlQuery;
    log('crawl', `"${name}": ${queries.length} queries sent to crawl provider (${queries.join(', ')})`, { source: 'CRAWL' });
    result.web = webPresence(name, input.sector, input.markets, ctx.web, { includeCompanyRegisters: phase >= 3 });
    if (phase >= 3) { cost += WEIGHTS.cost.companyLookup * input.markets.length; log('company registers', `"${name}": ${input.markets.length} metered company-register lookups`, { source: 'COMPANIES' }); }
    log('web scoring', `"${name}": ${result.web.hits.length} web hit(s) scored above ${WEIGHTS.web.minSign} sign similarity`);

    // Availability.
    try {
      result.availability = await ctx.availability(name);
      const failed = result.availability.filter((a) => a.status === 'unknown');
      failed.forEach((f) => result.channelsFailed.push(`${f.channel} (${f.source})`));
      log('availability', `"${name}": ${result.availability.length} channels checked, ${failed.length} did not answer`);
    } catch (e) {
      result.channelsFailed.push('availability provider');
      log('availability', `"${name}": provider failed (${e.message}). Confidence lowered.`);
    }
    const channelsTotal = (result.availability.length || 12) + 1;
    const channelsOk = channelsTotal - result.channelsFailed.length;
    const channels = channelsOk / channelsTotal;

    // Registry scoring, from phase 2.
    if (phase >= 2) {
      for (const market of input.markets) {
        const cov = regionCoverage(market, phase, ctx.snapshots, now);
        const def = MARKETS[market];
        const pool = ctx.register.filter((m) =>
          (cov.sources.includes(m.office) && (m.office !== 'WIPO' || m.designations?.includes(def.madrid))));
        // Bounded candidate generation from the indexes.
        const p = dominant(name).slice(0, 3);
        const generated = pool.filter((m) => {
          const d = dominant(m.mark);
          return trigramSim(dominant(name), d) >= 0.2 || d.startsWith(p) || phoneticKey(m.mark) === phoneticKey(name)
            || tokens(m.mark).some((t) => d.length >= 4 && dominant(name).includes(t) && t.length >= 4) || conceptualSim(name, m.mark).score > 0;
        }).slice(0, 200);
        log('candidate generation', `${market}: ${generated.length} of ${pool.length} records from ${cov.sources.join(' + ') || 'no source'} pass the trigram, prefix, phonetic and concept indexes`, { sources: cov.sources });

        const hits = [], setAside = [];
        let goodsTextTotal = 0, goodsTextCovered = 0;
        for (const m of generated) {
          if (!isLive(m)) continue;
          const sign = signSimilarity(name, m.mark, langs);
          if (sign.score < WEIGHTS.hitFloor) continue;
          const family = fams.find((f) => f.owner === m.owner && f.marks.includes(m.mark) && dominant(name).startsWith(f.root.slice(0, 4)));
          let signScore = sign.score;
          if (family) signScore = round(Math.min(0.95, Math.max(signScore, signScore + WEIGHTS.familyBoost)));
          const g = goodsOverlap(classes, goods, m);
          goodsTextTotal++; if (g.textCovered) goodsTextCovered++;
          const st = rightStrength(m);
          const crowd = crowding(name, g.markClass ?? m.classes[0], ctx.register, m.id);
          const adjusted = round(signScore * crowd.factor);
          // Knock-out needs a near-identical sign on its own; a family boost never creates one.
          let tier = baseTier(adjusted, g.score, st.score, m, round(sign.score * crowd.factor));
          const reasons = [];
          if (tier === 'Low' && Math.min(adjusted, g.score, st.score) < WEIGHTS.collapse) {
            setAside.push({ mark: m, sign: adjusted, goods: g, reason: g.score < WEIGHTS.collapse ? g.reason : 'weak right' });
            continue;
          }
          const owner = owners[m.owner];
          const enf = enforcementSentence(owner);
          if (phase >= 3 && enf.active && (tier === 'Low' || tier === 'Medium') && adjusted >= 0.6 && g.score >= 0.45) {
            const raised = TIERS[rank(tier) + 1] === 'Not registrable' ? 'High' : TIERS[rank(tier) + 1];
            reasons.push(`Raised ${tier} → ${raised}: owner enforces actively. ${enf.text}`);
            tier = raised;
          }
          let coexist = null;
          if (phase >= 3 && (tier === 'High' || tier === 'Medium') && g.markClass) {
            const pairs = coexistencePairs(ctx.register, g.markClass).filter((x) => x.score >= adjusted - WEIGHTS.coexistBand);
            coexist = { count: pairs.length, cls: g.markClass, pairs: pairs.slice(0, 6).map((x) => ({ a: x.a.mark, aId: x.a.id, b: x.b.mark, bId: x.b.id, score: x.score })) };
            if (pairs.length >= WEIGHTS.coexistMin) {
              const lowered = TIERS[rank(tier) - 1];
              reasons.push(`Moderated ${tier} → ${lowered}: ${pairs.length} pairs at ${Math.round((adjusted - WEIGHTS.coexistBand) * 100)}% or above coexist live in class ${g.markClass} today.`);
              tier = lowered;
            }
          }
          hits.push({
            mark: m, owner: owner ? { id: owner.id, name: owner.name } : null, tier, reasons,
            sign: { raw: sign.score, family: family ? { root: family.root, marks: family.marks } : null, crowd, adjusted, strategy: sign.strategy, strategies: sign.all },
            goods: g, strength: st, enforcement: phase >= 3 ? enf : null, coexist,
            provenance: { ...ctx.snapshots[m.office], record: m.id },
          });
        }
        hits.sort((a, b) => rank(b.tier) - rank(a.tier) || b.sign.adjusted - a.sign.adjusted);
        const goodsCov = goodsTextTotal ? goodsTextCovered / goodsTextTotal : 1;
        const conf = confidence({ register: cov.register, freshness: cov.freshness, goods: goodsCov, channels, phase });
        const tier = hits.length ? worstTier(hits.map((h) => h.tier)) : 'Low';
        const absence = hits.length ? null
          : `No matches in ${cov.sources.map((s) => `${s} (snapshot ${ctx.snapshots[s].fetchedAt.slice(0, 10)})`).join(' and ') || 'any connected register'} as of ${new Date(now).toISOString().slice(0, 10)}.`;
        log('registry scoring', `${market}: ${hits.length} hit(s) at or above the floor, ${setAside.length} set aside because a leg of the test collapses`);
        result.regions.push({ market, tier, hits, setAside, absence, coverage: { ...cov, goods: round(goodsCov), channels: round(channels) }, confidence: conf });
      }
    }

    // Grounds and language, phase 3.
    if (phase >= 3) {
      result.grounds = absoluteGrounds(name, classes, ctx.register);
      result.language = linguisticScreen(name, input.markets);
      log('absolute grounds', `"${name}": tested per class ${classes.join(', ')}; ${result.grounds.filter((g) => g.fails).length} class(es) fail`);
      log('linguistic screen', `"${name}": deterministic pass over ${result.language.languages.join(', ')}; ${result.language.findings.length} lexicon hit(s)`);
    }

    // Verdict.
    if (phase < 2) {
      result.verdict = { kind: 'web', label: worstWeb(result.web.perMarket), note: 'No trademark register was checked. This is a web presence rating, not a trademark verdict (R9).' };
      result.confidence = confidence({ channels, freshness: 1, phase });
    } else {
      const groundsFail = result.grounds?.some((g) => g.fails);
      const tiers = result.regions.map((r) => r.tier);
      if (groundsFail) tiers.push('Not registrable');
      const label = worstTier(tiers);
      result.verdict = { kind: 'trademark', label, action: TIER_ACTION[label] };
      result.confidence = round(Math.min(...result.regions.map((r) => r.confidence)));
    }
    result.narrative = narrative(result, input, phase);
    candidates.push(result);
  }

  log('report', `Frozen with ${audit.length + 1} audit entries. Narrative: deterministic fallback (model offline).`);
  return {
    id: `RPT-${(now % 1e8).toString(36).toUpperCase()}`,
    createdAt: new Date(now).toISOString(), phase, input: { ...input, goods, classes }, candidates, audit,
    cost: round(cost), snapshots: ctx.snapshots,
  };
}

function worstWeb(perMarket) {
  const order = ['No prior use found', 'Some prior use', 'Strong prior use'];
  return perMarket.reduce((w, p) => (order.indexOf(p.rating) > order.indexOf(w) ? p.rating : w), 'No prior use found');
}

// R3: the narrative layer. A model may write it; this deterministic fallback is used
// when none is available and is badged as such. It only restates sourced signals.
export function narrative(r, input, phase) {
  const lines = [];
  if (phase < 2) {
    lines.push(`"${r.name}" was screened against the web only. ${r.verdict.label} across ${input.markets.join(', ')}.`);
    const top = r.web.hits[0];
    if (top) lines.push(`Closest use: ${top.hit.name} (${top.hit.type.toLowerCase()}, ${top.hit.markets.join('/')}), ${Math.round(top.sign.score * 100)}% similar by ${top.sign.strategy}.`);
    else lines.push('The crawl returned no use of a similar name in these markets.');
    return { text: lines.join(' '), source: 'deterministic' };
  }
  lines.push(`"${r.name}": ${r.verdict.label}. ${r.verdict.action}.`);
  for (const reg of r.regions) {
    const top = reg.hits[0];
    if (top) lines.push(`${reg.market}: ${top.tier}, driven by ${top.mark.mark} (${top.mark.office} ${top.mark.id}, ${top.owner?.name}), sign ${Math.round(top.sign.adjusted * 100)}% by ${top.sign.strategy}, ${top.goods.reason}.`);
    else lines.push(`${reg.market}: ${reg.absence}`);
  }
  const fails = r.grounds?.filter((g) => g.fails) || [];
  if (fails.length) lines.push(`Fails on its own merits in class ${fails.map((f) => f.cls).join(', ')}: ${fails[0].problems.map((p) => `${p.word} is ${p.ground}`).join('; ')}.`);
  return { text: lines.join(' '), source: 'deterministic' };
}

const round = (x) => Math.round(x * 1000) / 1000;
