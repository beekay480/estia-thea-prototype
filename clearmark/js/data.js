// ClearMark demo data.
// Everything in this file is SYNTHETIC: fictional marks, owners, case numbers and
// web hits, built so the engine can be demonstrated end to end. Nothing here is a
// real register record. Web URLs use the reserved .example TLD for that reason.

export const DATA_NOTICE =
  'Synthetic demo register: fictional marks, owners and case numbers. Not real EUIPO, USPTO or WIPO records.';

export const NICE = {
  1: 'Chemicals', 3: 'Cosmetics and cleaning', 5: 'Pharmaceuticals and supplements', 9: 'Software and electronics',
  12: 'Vehicles and bicycles', 14: 'Jewellery and watches', 16: 'Paper and printed matter', 18: 'Bags and leather goods',
  22: 'Ropes and tents', 24: 'Textiles', 25: 'Clothing, footwear, headgear', 28: 'Games and sporting goods',
  29: 'Meat, dairy, preserved foods', 30: 'Coffee, bakery, confectionery', 32: 'Beers and soft drinks',
  33: 'Wines and spirits', 35: 'Advertising and retail services', 36: 'Financial services', 38: 'Telecommunications',
  39: 'Transport and logistics', 41: 'Education and entertainment', 42: 'Software services and design',
  43: 'Restaurants and hospitality', 44: 'Medical and beauty services',
};

// Coordinated classes: goods that meet in the same market even across class numbers.
export const COORDINATED = {
  3: [5, 35, 44], 5: [3, 44, 35], 9: [42, 38, 35, 41], 12: [28, 35], 14: [25, 18, 35], 16: [41, 35],
  18: [25, 14, 35], 22: [28, 25], 24: [25, 35], 25: [18, 35, 14, 28, 24], 28: [25, 9, 41, 35],
  29: [30, 43], 30: [29, 32, 43], 32: [33, 30, 43], 33: [32, 43], 35: [25, 18, 3, 9, 14],
  38: [9, 42], 41: [9, 16, 38, 42], 42: [9, 38, 41], 43: [29, 30, 32, 33], 44: [3, 5],
};

// Goods wording normalised to market concepts: "athletic footwear", "sports shoes"
// and "trainers" are one market written three ways.
export const GOODS_SYNONYMS = {
  footwear: ['footwear', 'shoes', 'trainers', 'sneakers', 'boots', 'sandals', 'athletic footwear', 'sports shoes', 'running shoes'],
  clothing: ['clothing', 'apparel', 'garments', 'shirts', 't-shirts', 'jackets', 'sportswear', 'outerwear', 'knitwear'],
  headgear: ['headgear', 'hats', 'caps', 'beanies'],
  bags: ['bags', 'backpacks', 'handbags', 'luggage', 'wallets', 'leather goods'],
  accessories: ['scarves', 'gloves', 'sunglasses', 'belts', 'accessories'],
  skincare: ['cosmetics', 'skincare', 'skin care', 'creams', 'serums', 'lotions', 'beauty products', 'make-up'],
  supplements: ['supplements', 'vitamins', 'minerals', 'dietary supplements', 'nutritional supplements'],
  software: ['software', 'apps', 'applications', 'mobile apps', 'saas', 'platforms', 'downloadable software'],
  education: ['education', 'tuition', 'tutoring', 'training', 'courses', 'learning'],
  sportsgoods: ['sporting goods', 'balls', 'sports equipment', 'fitness equipment'],
  drinks: ['beverages', 'soft drinks', 'water', 'juices', 'energy drinks'],
  retail: ['retail', 'online retail', 'retail services', 'store services'],
  bicycles: ['bicycles', 'bikes', 'cycles', 'e-bikes'],
  textiles: ['textiles', 'fabrics', 'bed linen', 'towels'],
  food: ['food', 'snacks', 'bakery', 'confectionery', 'coffee'],
  hospitality: ['restaurants', 'cafes', 'bars', 'hotels', 'catering'],
};

export const DESCRIPTIVE_TAILS = [
  'SHOP', 'STORE', 'GROUP', 'APP', 'APPS', 'LTD', 'LIMITED', 'LLC', 'INC', 'BV', 'GMBH', 'SAS', 'AG', 'CO', 'HQ',
  'OFFICIAL', 'ONLINE', 'STUDIO', 'LABS', 'HOLDINGS', 'INTERNATIONAL', 'GLOBAL', 'COMPANY', 'BRAND', 'BRANDS',
];

export const LAUDATORY = ['PREMIUM', 'ULTRA', 'PRO', 'BEST', 'SUPER', 'TOP', 'PRIME', 'ELITE', 'DELUXE', 'PERFECT'];
export const GEOGRAPHIC = ['PARIS', 'LONDON', 'AFRICA', 'EUROPE', 'AMSTERDAM', 'MILANO', 'MILAN', 'BERLIN', 'CAPE', 'AMERICA', 'SWISS'];
export const PROTECTED_TERMS = [
  { term: 'CHAMPAGNE', kind: 'designation of origin', classes: [33, 32, 43] },
  { term: 'PARMA', kind: 'designation of origin', classes: [29] },
  { term: 'ROQUEFORT', kind: 'designation of origin', classes: [29] },
  { term: 'OLYMPIC', kind: 'protected sporting emblem', classes: 'all' },
  { term: 'REDCROSS', kind: 'state and humanitarian emblem', classes: 'all' },
  { term: 'MAB', kind: 'pharmaceutical INN stem (-mab)', classes: [5], suffix: true },
];
// Terms descriptive or generic for the goods of a class. Zinc is fine for shoes and hopeless for supplements.
export const DESCRIPTIVE_BY_CLASS = {
  3: ['SKIN', 'GLOW', 'SOAP', 'CREAM', 'SERUM', 'BEAUTY', 'CLEAN'],
  5: ['ZINC', 'VITAMIN', 'VITAL', 'HEALTH', 'IRON', 'CALCIUM', 'MAGNESIUM', 'PROTEIN', 'IMMUNE'],
  9: ['SOFT', 'APP', 'DATA', 'CLOUD', 'DIGITAL'],
  25: ['WEAR', 'SHOES', 'FOOTWEAR', 'APPAREL', 'TEES', 'SOCKS'],
  28: ['SPORT', 'BALL', 'FIT', 'GAME'],
  32: ['WATER', 'JUICE', 'FIZZ', 'COLA', 'SODA'],
  41: ['TUITION', 'LEARN', 'ACADEMY', 'SCHOOL', 'TUTOR', 'EDU'],
  42: ['CLOUD', 'CODE', 'SOFTWARE', 'DATA'],
  43: ['CAFE', 'GRILL', 'BISTRO', 'KITCHEN'],
};

// Conceptual equivalents across target-market languages.
export const CONCEPTS = [
  { id: 'wolf', words: ['WOLF', 'LOUP', 'LOBO', 'LUPO', 'WOLFF'] },
  { id: 'black', words: ['BLACK', 'NOIR', 'SCHWARZ', 'NEGRO', 'NERO', 'ZWART'] },
  { id: 'star', words: ['STAR', 'ETOILE', 'STERN', 'ESTRELLA', 'STELLA', 'STER'] },
  { id: 'sun', words: ['SUN', 'SOLEIL', 'SONNE', 'SOL', 'SOLE', 'ZON'] },
  { id: 'lion', words: ['LION', 'LOWE', 'LEON', 'LEONE', 'LEEUW'] },
  { id: 'red', words: ['RED', 'ROUGE', 'ROT', 'ROJO', 'ROSSO', 'ROOD'] },
  { id: 'moon', words: ['MOON', 'LUNE', 'MOND', 'LUNA', 'MAAN'] },
  { id: 'eagle', words: ['EAGLE', 'AIGLE', 'ADLER', 'AGUILA', 'AQUILA', 'AREND'] },
  { id: 'north', words: ['NORTH', 'NORD', 'NORTE', 'NOORD'] },
  { id: 'blue', words: ['BLUE', 'BLEU', 'BLAU', 'AZUL', 'BLU', 'BLAUW'] },
];

// Deterministic lexicon for the linguistic screen. Each entry names a language,
// a word sense and a lexicon id, which is the bar a model finding must also meet.
export const LEXICON = [
  { id: 'LEX-DE-0412', term: 'MIST', lang: 'de', sense: 'dung; rubbish (colloquial)', severity: 'severe' },
  { id: 'LEX-DE-0219', term: 'GIFT', lang: 'de', sense: 'poison', severity: 'severe' },
  { id: 'LEX-NL-0144', term: 'GIFT', lang: 'nl', sense: 'poison', severity: 'severe' },
  { id: 'LEX-NL-0388', term: 'KAK', lang: 'nl', sense: 'excrement (vulgar)', severity: 'severe' },
  { id: 'LEX-ES-0077', term: 'NOVA', lang: 'es', sense: '"no va", read as "does not go"', severity: 'moderate' },
  { id: 'LEX-FR-0291', term: 'PET', lang: 'fr', sense: 'fart (colloquial)', severity: 'moderate' },
  { id: 'LEX-EN-0510', term: 'ROT', lang: 'en', sense: 'decay; to rot', severity: 'moderate' },
  { id: 'LEX-IT-0133', term: 'CAZZO', lang: 'it', sense: 'vulgar expletive', severity: 'severe' },
];

export const MARKETS = {
  EU: { label: 'European Union', languages: ['en', 'de', 'fr', 'nl', 'es', 'it'], offices: ['EUIPO'], madrid: 'EM' },
  US: { label: 'United States', languages: ['en', 'es'], offices: ['USPTO'], madrid: 'US' },
  UK: { label: 'United Kingdom', languages: ['en'], offices: [], madrid: 'GB' },
  ZA: { label: 'South Africa', languages: ['en', 'nl'], offices: [], madrid: 'ZA' },
  CH: { label: 'Switzerland', languages: ['de', 'fr', 'it'], offices: [], madrid: 'CH' },
};

export const SECTORS = {
  apparel: { label: 'Footwear and apparel', classes: [25, 18, 35], goods: 'Clothing; athletic footwear; headgear' },
  accessories: { label: 'Fashion accessories', classes: [25, 18, 14], goods: 'Hats; scarves; gloves; sunglasses; bags' },
  cosmetics: { label: 'Cosmetics and personal care', classes: [3, 44], goods: 'Cosmetics; skincare creams and serums' },
  supplements: { label: 'Nutrition and supplements', classes: [5, 32], goods: 'Dietary supplements; vitamins and minerals' },
  software: { label: 'Software and apps', classes: [9, 42], goods: 'Downloadable software; mobile apps; SaaS platforms' },
  sports: { label: 'Sports equipment', classes: [28, 25], goods: 'Sporting goods; balls; fitness equipment' },
  education: { label: 'Education', classes: [41, 9], goods: 'Education and tutoring services; online courses' },
  food: { label: 'Food and beverage', classes: [30, 32, 43], goods: 'Coffee; snacks; soft drinks' },
  logistics: { label: 'Logistics', classes: [39], goods: 'Transport and logistics services' },
  hospitality: { label: 'Hospitality', classes: [43], goods: 'Restaurants; cafes; hotels' },
};

const SECTOR_RELATED = {
  apparel: { accessories: 0.7, sports: 0.6 }, accessories: { apparel: 0.7 }, cosmetics: { supplements: 0.5 },
  supplements: { cosmetics: 0.5, food: 0.4 }, software: { education: 0.4 }, education: { software: 0.4 },
  sports: { apparel: 0.6 }, food: { hospitality: 0.6, supplements: 0.4 }, hospitality: { food: 0.6 },
};
export function sectorCloseness(a, b) {
  if (!a || !b) return 0.1;
  if (a === b) return 1;
  return SECTOR_RELATED[a]?.[b] ?? 0.1;
}

// ---------------------------------------------------------------- owners

export const OWNERS = [
  { id: 'O-001', name: 'Velora Holdings B.V.', country: 'NL', aliases: ['VELORA HOLDING BV', 'Velora Hldgs B.V.', 'Velora Holdings BV (Amsterdam)'],
    enforcement: { years: 3, oppositions: 43, won: 31, classes: [25, 18, 35, 28, 14, 3], medianDays: 22, firm: 'Haverkamp & Roos IP (fictional)', marksHeld: 6 } },
  { id: 'O-002', name: 'Nordvik Sports AG', country: 'CH', aliases: ['NORDVIK SPORTS AG', 'Nordvik Sport AG'],
    enforcement: { years: 3, oppositions: 9, won: 6, classes: [25, 28], medianDays: 41, firm: 'Keller Brand Counsel (fictional)', marksHeld: 6 } },
  { id: 'O-003', name: 'Lumen & Leaf Cosmetics Ltd', country: 'GB', aliases: [] },
  { id: 'O-004', name: 'Solyx Technologies Inc.', country: 'US', aliases: ['SOLYX TECHNOLOGIES, INC.'],
    enforcement: { years: 3, oppositions: 2, won: 1, classes: [9], medianDays: 70, firm: 'various', marksHeld: 2 } },
  { id: 'O-005', name: 'Maison Loup Noir SAS', country: 'FR', aliases: ['MAISON LOUP NOIR'] },
  { id: 'O-006', name: 'Kwikstep Footwear LLC', country: 'US', aliases: [] },
  { id: 'O-007', name: 'Zincworks Apparel GmbH', country: 'DE', aliases: [] },
  { id: 'O-008', name: 'Vitalis Nutrizione S.p.A.', country: 'IT', aliases: [] },
  { id: 'O-009', name: 'Vellora Beauty S.L.', country: 'ES', aliases: [] },
  { id: 'O-010', name: 'Veloro Cycles Inc.', country: 'US', aliases: [] },
  { id: 'O-011', name: 'Harbour & Pike Foods B.V.', country: 'NL', aliases: [] },
  { id: 'O-012', name: 'Quillmere Publishing Ltd', country: 'GB', aliases: [] },
  { id: 'O-013', name: 'Brightwater Labs Inc.', country: 'US', aliases: [] },
  { id: 'O-014', name: 'Atelier Corvin SARL', country: 'FR', aliases: [] },
  { id: 'O-015', name: 'Kestrel Mobility GmbH', country: 'DE', aliases: [] },
  { id: 'O-016', name: 'Sunfield Beverages LLC', country: 'US', aliases: [] },
  { id: 'O-017', name: 'Marisol Textil S.A.', country: 'ES', aliases: [] },
  { id: 'O-018', name: 'Oakhurst Education Ltd', country: 'GB', aliases: [] },
  { id: 'O-019', name: 'Tidewell Software B.V.', country: 'NL', aliases: [] },
  { id: 'O-020', name: 'Cassio Moda S.r.l.', country: 'IT', aliases: [] },
  { id: 'O-021', name: 'Granite Peak Outdoor Inc.', country: 'US', aliases: [] },
  { id: 'O-022', name: 'Elmwood Cosmetics Ltd', country: 'GB', aliases: [] },
  { id: 'O-023', name: 'Pembe Gida A.S.', country: 'TR', aliases: [] },
  { id: 'O-024', name: 'Ostara Health GmbH', country: 'DE', aliases: [] },
  { id: 'O-025', name: 'Riverstone Media LLC', country: 'US', aliases: [] },
  { id: 'O-026', name: 'Fynbos Naturals (Pty) Ltd', country: 'ZA', aliases: [] },
  { id: 'O-027', name: 'Lumiq Skin B.V.', country: 'NL', aliases: [] },
  { id: 'O-028', name: 'Solaxa Devices Ltd', country: 'GB', aliases: [] },
];

// ---------------------------------------------------------------- register

const G = {
  3: 'Cosmetics; skincare creams; serums; soaps', 5: 'Dietary supplements; vitamins and minerals',
  9: 'Downloadable software; mobile apps; computer hardware', 12: 'Bicycles; e-bikes and parts',
  14: 'Jewellery; watches', 16: 'Printed matter; books; stationery', 18: 'Bags; backpacks; leather goods; wallets',
  22: 'Tents; ropes', 24: 'Textiles; bed linen; towels', 25: 'Clothing; footwear; headgear',
  28: 'Sporting goods; balls; fitness equipment', 29: 'Preserved foods; dairy products', 30: 'Coffee; bakery; confectionery',
  32: 'Soft drinks; water; juices', 33: 'Wines; spirits', 35: 'Retail services; advertising',
  36: 'Financial services', 38: 'Telecommunications', 39: 'Transport and logistics services',
  41: 'Education; tutoring; training; entertainment', 42: 'SaaS platforms; software design', 43: 'Restaurants; cafes; hotels',
  44: 'Beauty services; medical services',
};
const goodsFor = (classes, overrides = {}) => Object.fromEntries(classes.map((c) => [c, overrides[c] ?? G[c]]));

let seq = 0;
function mk(office, mark, owner, classes, status, filed, extra = {}) {
  seq += 1;
  const prefix = { EUIPO: 'DEMO-EU-0', USPTO: 'DEMO-US-9', WIPO: 'DEMO-WO-1' }[office];
  return {
    id: `${prefix}${String(18000000 + seq * 7919).slice(-8)}`,
    office, mark, owner, classes, status, filed,
    goods: extra.goods === null ? {} : goodsFor(classes, extra.goods || {}),
    designations: office === 'WIPO' ? (extra.designations || ['EM', 'US', 'GB']) : undefined,
    history: extra.history || buildHistory(status, filed),
    refusal: extra.refusal,
  };
}
function buildHistory(status, filed) {
  const y = Number(filed.slice(0, 4));
  const pub = new Date(Date.UTC(y, Number(filed.slice(5, 7)) + 2, 1)).toISOString().slice(0, 10);
  const h = [{ date: filed, event: 'Filed' }, { date: pub, event: 'Published' }];
  if (status === 'Registered') h.push({ date: `${y + 1}${filed.slice(4)}`, event: 'Registered' });
  if (status === 'Refused') h.push({ date: `${y + 1}${filed.slice(4)}`, event: 'Refused' });
  if (status === 'Expired') h.push({ date: `${y + 1}${filed.slice(4)}`, event: 'Registered' }, { date: `${y + 11}${filed.slice(4)}`, event: 'Expired (not renewed)' });
  if (status === 'Opposed') h.push({ date: new Date(Date.UTC(y, Number(filed.slice(5, 7)) + 3, 10)).toISOString().slice(0, 10), event: 'Opposition filed' });
  return h;
}

const STORY = [
  // Velora: the collision story.
  mk('EUIPO', 'VELORA', 'O-001', [25, 18, 35], 'Registered', '2016-03-14', { goods: { 25: 'Clothing; athletic footwear; sports shoes; headgear', 35: 'Retail services relating to clothing and footwear' } }),
  mk('USPTO', 'VELORA', 'O-001', [25], 'Registered', '2018-06-02', { goods: { 25: 'Footwear; sneakers; t-shirts' } }),
  mk('WIPO', 'VELORA', 'O-001', [25, 18], 'Registered', '2019-02-20', { designations: ['GB', 'ZA', 'CH', 'CN'] }),
  mk('EUIPO', 'VELORA SPORT', 'O-001', [25, 28], 'Registered', '2021-09-09'),
  mk('EUIPO', 'VELORA KIDS', 'O-001', [25], 'Pending', '2026-05-30'),
  mk('EUIPO', 'VELLORA', 'O-009', [3], 'Registered', '2017-11-05'),
  mk('USPTO', 'VELORO', 'O-010', [12], 'Registered', '2015-04-18', { goods: { 12: 'Bicycles; e-bikes; bicycle frames' } }),
  mk('EUIPO', 'VELOURA', 'O-017', [24], 'Pending', '2026-01-12'),
  // Nordvik: a family of marks.
  mk('EUIPO', 'NORDVIK', 'O-002', [25, 28], 'Registered', '2012-05-10'),
  mk('EUIPO', 'NORDVIK TRAIL', 'O-002', [25], 'Registered', '2017-02-01', { goods: { 25: 'Outdoor clothing; trail running shoes' } }),
  mk('EUIPO', 'NORDVIK PEAK', 'O-002', [25, 22], 'Registered', '2019-08-22'),
  mk('EUIPO', 'NORDVIK AIR', 'O-002', [28], 'Registered', '2021-03-03'),
  mk('USPTO', 'NORDVIK', 'O-002', [25], 'Registered', '2014-10-10'),
  mk('WIPO', 'NORDVIK', 'O-002', [25, 28], 'Registered', '2013-01-15', { designations: ['GB', 'US', 'ZA'] }),
  // LUM-: a crowded space in class 3.
  mk('EUIPO', 'LUMINA', 'O-022', [3], 'Registered', '2011-04-04'),
  mk('EUIPO', 'LUMIA', 'O-003', [3], 'Registered', '2014-07-07'),
  mk('EUIPO', 'LUMEA', 'O-026', [3], 'Registered', '2016-01-19'),
  mk('EUIPO', 'LUMORA SKIN', 'O-003', [3, 44], 'Registered', '2020-10-10'),
  mk('EUIPO', 'LUMIQ', 'O-027', [3], 'Registered', '2019-09-09'),
  mk('EUIPO', 'LUMISSE', 'O-020', [3], 'Registered', '2018-02-14'),
  mk('EUIPO', 'LUMELLA', 'O-024', [3, 5], 'Registered', '2017-06-30'),
  mk('EUIPO', 'LUMIVA', 'O-013', [3], 'Registered', '2021-12-01'),
  mk('EUIPO', 'LUMENZA', 'O-014', [3], 'Registered', '2015-05-05'),
  mk('EUIPO', 'LUMORELLE', 'O-017', [3], 'Pending', '2026-04-02'),
  mk('USPTO', 'LUMINA', 'O-013', [3], 'Registered', '2013-03-03'),
  mk('USPTO', 'LUMEA', 'O-022', [3], 'Registered', '2019-03-21'),
  mk('USPTO', 'LUMIVE', 'O-016', [3], 'Registered', '2020-08-08'),
  mk('EUIPO', 'LUMORA', 'O-011', [30], 'Registered', '2014-11-11'),
  // Solix area in class 9: well-populated coexistence.
  mk('EUIPO', 'SOLYX', 'O-004', [9, 42], 'Registered', '2016-02-02'),
  mk('USPTO', 'SOLYX', 'O-004', [9], 'Registered', '2017-02-02'),
  mk('EUIPO', 'SOLIQ', 'O-019', [9], 'Registered', '2018-04-04'),
  mk('EUIPO', 'SOLIS', 'O-015', [9], 'Registered', '2012-09-09'),
  mk('EUIPO', 'SOLAX', 'O-028', [9], 'Registered', '2015-03-15'),
  mk('EUIPO', 'SOLEX', 'O-025', [9], 'Registered', '2013-07-07'),
  mk('EUIPO', 'SOLIXA', 'O-013', [9, 42], 'Registered', '2020-01-20'),
  mk('USPTO', 'SOLIS', 'O-025', [9], 'Registered', '2016-06-16'),
  mk('USPTO', 'SOLAX', 'O-019', [9], 'Registered', '2019-11-19'),
  // Conceptual: wolf / loup.
  mk('EUIPO', 'LOUP NOIR', 'O-005', [25, 18], 'Registered', '2015-10-01', { goods: { 25: 'Outerwear; jackets; boots' } }),
  mk('WIPO', 'LOUP NOIR', 'O-005', [25], 'Registered', '2016-10-01', { designations: ['GB', 'US', 'CH'] }),
  // Phonetic: kwikstep.
  mk('USPTO', 'KWIKSTEP', 'O-006', [25], 'Registered', '2010-08-15', { goods: { 25: 'Running shoes; sneakers' } }),
  // Zinc: fine for clothing, hopeless for supplements.
  mk('EUIPO', 'ZINC', 'O-007', [25], 'Registered', '2014-02-02'),
  mk('USPTO', 'ZINC STREET', 'O-021', [25], 'Registered', '2016-05-05'),
  mk('EUIPO', 'ZINC CLUB', 'O-020', [25], 'Registered', '2019-09-19'),
  mk('EUIPO', 'ZINC VITAL', 'O-008', [5], 'Refused', '2018-01-10', { refusal: { ground: 'Descriptive (Art. 7(1)(c) EUTMR)', case: 'DEMO-R-2019-0412' } }),
  mk('EUIPO', 'ZINC PLUS', 'O-024', [5], 'Refused', '2020-03-03', { refusal: { ground: 'Descriptive and laudatory', case: 'DEMO-R-2021-0077' } }),
  mk('USPTO', 'ZINC DAILY', 'O-016', [5], 'Refused', '2021-06-06', { refusal: { ground: 'Merely descriptive (§2(e)(1))', case: 'DEMO-R-2022-1180' } }),
  mk('EUIPO', 'ZINCOR', 'O-024', [5], 'Registered', '2017-07-17'),
  // Laudatory refusals.
  mk('EUIPO', 'PREMIUM WEAR', 'O-020', [25], 'Refused', '2019-05-05', { refusal: { ground: 'Laudatory, devoid of distinctive character', case: 'DEMO-R-2020-0310' } }),
  mk('EUIPO', 'BEST TUITION', 'O-018', [41], 'Refused', '2022-02-02', { refusal: { ground: 'Descriptive and laudatory', case: 'DEMO-R-2022-0901' } }),
  // Expired and not live.
  mk('EUIPO', 'QUENDAL', 'O-012', [16], 'Expired', '2004-01-01'),
];

// Deterministic filler so the register looks like a register.
function prng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const PRE = ['AR', 'BRI', 'CA', 'DO', 'EL', 'FA', 'GRA', 'HE', 'IN', 'JO', 'KA', 'MA', 'MI', 'OR', 'PA', 'RO', 'SA', 'TE', 'UL', 'VA', 'WI', 'YO', 'ZE', 'BE', 'TO'];
const MID = ['VA', 'LO', 'RI', 'NE', 'TA', 'MI', 'SO', 'DE', 'KA', 'BE', 'RA', 'TI'];
const END = ['NO', 'RA', 'X', 'LY', 'ON', 'IS', 'A', 'EN', 'IO', 'UM', 'ET', 'O'];
const POP = [3, 5, 9, 25, 18, 28, 30, 32, 35, 41, 42, 43, 14, 16, 12, 24, 36, 39];
const BLOCK = /^(VEL|NOR|LUM|SOL|ZIN|KWI|QUI|QUE|BLA|LOU)/;

function filler() {
  const r = prng(20261012);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const out = [];
  const seen = new Set(STORY.map((m) => m.mark));
  const offices = ['EUIPO', 'EUIPO', 'EUIPO', 'USPTO', 'USPTO', 'WIPO'];
  const statuses = ['Registered', 'Registered', 'Registered', 'Registered', 'Pending', 'Pending', 'Expired', 'Opposed'];
  while (out.length < 232) {
    const name = pick(PRE) + (r() < 0.55 ? pick(MID) : '') + pick(END);
    if (name.length < 4 || seen.has(name) || BLOCK.test(name)) continue;
    seen.add(name);
    const k = r() < 0.6 ? 1 : 2;
    const classes = [...new Set(Array.from({ length: k }, () => pick(POP)))];
    const owner = pick(OWNERS.slice(10)).id;
    const status = pick(statuses);
    const year = status === 'Pending' || status === 'Opposed' ? 2024 + Math.floor(r() * 3)
      : status === 'Expired' ? 2000 + Math.floor(r() * 14) : 2005 + Math.floor(r() * 20);
    const month = String(1 + Math.floor(r() * 9)).padStart(2, '0');
    const designations = ['EM', 'US', 'GB', 'ZA', 'CH'].filter(() => r() < 0.5);
    out.push(mk(pick(offices), name, owner, classes, status, `${year}-${month}-15`, {
      goods: r() < 0.08 ? null : {}, designations: designations.length ? designations : ['GB'],
    }));
  }
  return out;
}

export const REGISTER = [...STORY, ...filler()];

// ---------------------------------------------------------------- sources

const DAY = 86400000;
export function sourceSnapshots(now = Date.now(), staleOffsetDays = 0) {
  const at = (d) => new Date(now - (d + staleOffsetDays) * DAY).toISOString();
  return {
    EUIPO: { connector: 'euipo-bulk', file: 'EUTM_DIFF_daily.zip', ingestRun: 'ING-EU-2026-0291', fetchedAt: at(1), phase: 2 },
    USPTO: { connector: 'uspto-bulk', file: 'apc_daily.zip', ingestRun: 'ING-US-2026-0288', fetchedAt: at(1), phase: 2 },
    WIPO: { connector: 'wipo-madrid-bulk', file: 'romarin_weekly.xml', ingestRun: 'ING-WO-2026-0041', fetchedAt: at(6), phase: 3 },
    CRAWL: { connector: 'crawl-provider', file: 'live', ingestRun: 'per-run', fetchedAt: new Date(now).toISOString(), phase: 1 },
    COMPANIES: { connector: 'company-registers', file: 'metered lookup', ingestRun: 'per-run', fetchedAt: new Date(now).toISOString(), phase: 3 },
  };
}

// ---------------------------------------------------------------- web index

export const WEB_INDEX = [
  { id: 'W-101', name: 'Velora Footwear', type: 'Company website', url: 'https://velorafootwear.example', sector: 'apparel', markets: ['EU', 'UK', 'US'],
    firstSeen: '2016-05-02', domainAgeYears: 10, listings: 140, channels: 4, lastActivityDays: 3,
    inferredFrom: '"Shop the new Velora trail runner, engineered in Amsterdam."', snapshot: 'SNAP-8c41e2' },
  { id: 'W-102', name: 'Veloria Atelier', type: 'Marketplace listing', url: 'https://marketplace.example/shop/veloria-atelier', sector: 'accessories', markets: ['UK'],
    firstSeen: '2023-09-14', domainAgeYears: 0, listings: 12, channels: 1, lastActivityDays: 40,
    inferredFrom: '"Hand-knitted scarves and beanies by Veloria Atelier."', snapshot: 'SNAP-1f09aa' },
  { id: 'W-103', name: 'quindle', type: 'Domain', url: 'https://quindle.example', sector: null, markets: ['US'],
    firstSeen: '2024-02-01', domainAgeYears: 2, listings: 0, channels: 1, lastActivityDays: 400,
    inferredFrom: 'Parked page: "This domain may be for sale."', snapshot: 'SNAP-77b3c0', parked: true },
  { id: 'W-104', name: 'Nordvia Logistics', type: 'Company website', url: 'https://nordvia-logistics.example', sector: 'logistics', markets: ['ZA'],
    firstSeen: '2019-07-07', domainAgeYears: 7, listings: 3, channels: 2, lastActivityDays: 12,
    inferredFrom: '"Cross-border freight between Johannesburg and Maputo."', snapshot: 'SNAP-0e2d91' },
  { id: 'W-105', name: 'Black Wolf Outfitters', type: 'Marketplace listing', url: 'https://marketplace.example/shop/blackwolf', sector: 'apparel', markets: ['US'],
    firstSeen: '2018-03-03', domainAgeYears: 0, listings: 86, channels: 3, lastActivityDays: 6,
    inferredFrom: '"Black Wolf Outfitters: waxed jackets and hunting boots since 2018."', snapshot: 'SNAP-5a6c12' },
  { id: 'W-106', name: '@lumoria.skin', type: 'Social handle', url: 'https://social.example/lumoria.skin', sector: 'cosmetics', markets: ['UK'],
    firstSeen: '2025-01-20', domainAgeYears: 0, listings: 0, channels: 1, lastActivityDays: 2,
    inferredFrom: '"Small-batch serums, made in Bristol. DM to order."', snapshot: 'SNAP-c3d4e5' },
  { id: 'W-107', name: 'Zinc Studio', type: 'App store', url: 'https://apps.example/zinc-studio', sector: 'software', markets: ['EU', 'US', 'UK'],
    firstSeen: '2021-04-04', domainAgeYears: 0, listings: 1, channels: 1, lastActivityDays: 30,
    inferredFrom: '"Zinc Studio: photo editing for creators."', snapshot: 'SNAP-9988aa' },
  { id: 'W-108', name: 'Solix Energy', type: 'Company website', url: 'https://solixenergy.example', sector: 'software', markets: ['EU'],
    firstSeen: '2020-10-10', domainAgeYears: 6, listings: 4, channels: 2, lastActivityDays: 9,
    inferredFrom: '"Solar monitoring software for installers."', snapshot: 'SNAP-ab12cd' },
  // Company registers, phase 3.
  { id: 'C-201', name: 'VELORA RETAIL LTD', type: 'Company register', url: 'https://companies.example/uk/VR000123', sector: 'apparel', markets: ['UK'],
    firstSeen: '2020-02-11', domainAgeYears: 0, listings: 0, channels: 1, lastActivityDays: 60,
    inferredFrom: 'SIC 47721: retail sale of footwear in specialised stores.', snapshot: 'SNAP-cr-71', companyRegister: true },
  { id: 'C-202', name: 'BLACK WOLF TRADING (PTY) LTD', type: 'Company register', url: 'https://companies.example/za/2017-445566', sector: 'apparel', markets: ['ZA'],
    firstSeen: '2017-08-01', domainAgeYears: 0, listings: 0, channels: 1, lastActivityDays: 90,
    inferredFrom: 'Registered objects: wholesale of clothing and footwear.', snapshot: 'SNAP-cr-72', companyRegister: true },
];

export const PRESETS = [
  { label: 'Footwear launch: Velora, Veloria, Quindle', company: 'Stride Collective', sector: 'apparel', markets: ['EU', 'US', 'UK'], names: ['Velora', 'Veloria', 'Quindle'] },
  { label: 'Outerwear: Black Wolf, Nordvia', company: 'Highline Outdoor', sector: 'apparel', markets: ['EU', 'US', 'ZA'], names: ['Black Wolf', 'Nordvia', 'Quickstep'] },
  { label: 'Skincare: Lumoria, Mist Cosmetics', company: 'Fern & Field', sector: 'cosmetics', markets: ['EU', 'UK'], names: ['Lumoria', 'Mist Cosmetics'] },
  { label: 'Supplements: Zinc, Premium Vital', company: 'Daily Element', sector: 'supplements', markets: ['EU', 'US'], names: ['Zinc', 'Premium Vital'] },
  { label: 'Software: Solix', company: 'Gridline', sector: 'software', markets: ['EU', 'US'], names: ['Solix'] },
];
