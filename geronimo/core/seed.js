/**
 * Demo tenants.
 *
 * Three design-partner clubs in three markets, because the "Repeatability" gate is
 * about the same playbook working three times. The data is fictional; the shape is
 * exactly what a real club onboarding produces.
 *
 * The seed is built by *calling the services*, not by hand-writing rows, so seeding
 * exercises the same validation, audit and analytics rails the product uses. If a
 * service rejects something, the seed fails loudly rather than smuggling in a row
 * the application could never have created.
 */

import { emptyDatabase } from './schema.js';
import { defaultFlags } from './flags.js';

export const SUBSCRIPTION_PLANS = [
  {
    key: 'pilot_club',
    label: 'Pilot Club',
    onboardingFeeMinor: 250000,
    annualFeeMinor: 480000,
    currency: 'USD',
    modules: ['Club site', 'CMS', 'Match centre', 'Fan follow', 'Basic sponsor inventory'],
    supportSla: 'Next business day, match-day cover on request',
    obligations: '2 posts per week, fixtures updated within 2 hours of full time',
    reporting: 'Monthly club scorecard',
    overage: 'Change orders billed at platform day rate; reusable modules only'
  },
  {
    key: 'pro_club',
    label: 'Pro Club',
    onboardingFeeMinor: 450000,
    annualFeeMinor: 1200000,
    currency: 'USD',
    modules: ['Everything in Pilot Club', 'Shop-light commerce', 'Full sponsor inventory', 'Analyst seats', 'Video orchestration'],
    supportSla: '4-hour response, guaranteed match-day cover',
    obligations: '3 posts per week, fixtures updated within 1 hour of full time',
    reporting: 'Weekly commercial report and monthly scorecard',
    overage: 'Change orders billed at platform day rate; reusable modules only'
  },
  {
    key: 'sponsor_underwritten',
    label: 'Sponsor-Underwritten Club',
    onboardingFeeMinor: 0,
    annualFeeMinor: 900000,
    currency: 'USD',
    modules: ['Everything in Pro Club', 'Contracted sponsor inventory guarantee'],
    supportSla: '4-hour response, guaranteed match-day cover',
    obligations: 'Club content obligations underwritten by the sponsor agreement',
    reporting: 'Fortnightly sponsor delivery report, contractual',
    overage: 'Sponsor pays the platform fee; club pays for bespoke work'
  }
];

const CLUBS = [
  {
    slug: 'harbour-city-fc',
    name: 'Harbour City FC',
    shortName: 'Harbour City',
    country: 'Ghana',
    territory: 'GH',
    currency: 'GHS',
    timezone: 'Africa/Accra',
    plan: 'pro_club',
    template: 'academy',
    crest: 'HC',
    primaryColour: '#0b6e4f',
    secondaryColour: '#0b1220',
    accentColour: '#f2b705',
    domain: 'harbourcityfc.com',
    stadium: 'Harbour Park',
    stadiumCapacity: 18500,
    founded: 1974,
    sponsorLockupLabel: 'Official partner'
  },
  {
    slug: 'sable-rovers',
    name: 'Sable Rovers',
    shortName: 'Sable',
    country: 'Kenya',
    territory: 'KE',
    currency: 'KES',
    timezone: 'Africa/Nairobi',
    locale: 'sw',
    plan: 'sponsor_underwritten',
    template: 'standard',
    crest: 'SR',
    primaryColour: '#8c1c13',
    secondaryColour: '#111827',
    accentColour: '#e6b800',
    domain: null,
    stadium: 'Rift Valley Ground',
    stadiumCapacity: 12000,
    founded: 1988,
    sponsorLockupLabel: 'Principal partner'
  },
  {
    slug: 'atlas-united',
    name: 'Atlas United',
    shortName: 'Atlas',
    country: 'Morocco',
    territory: 'MA',
    currency: 'MAD',
    timezone: 'Africa/Casablanca',
    locale: 'ar',
    plan: 'pilot_club',
    template: 'standard',
    crest: 'AU',
    primaryColour: '#1d4ed8',
    secondaryColour: '#0f172a',
    accentColour: '#f97316',
    domain: null,
    stadium: 'Stade Atlas',
    stadiumCapacity: 22000,
    founded: 1961,
    sponsorLockupLabel: 'Official partner'
  }
];

const FIRST_NAMES = ['Kofi', 'Musa', 'Yaw', 'Brahim', 'Otieno', 'Samuel', 'Idriss', 'Kwame', 'Tendai', 'Amine', 'Joseph', 'Ali', 'Rashid', 'Emeka', 'Youssef', 'Daniel', 'Baraka', 'Chidi', 'Hakim', 'Nuru', 'Sefu', 'Jabari'];
const LAST_NAMES = ['Mensah', 'Owusu', 'Kimani', 'Benali', 'Achieng', 'Boateng', 'Traoré', 'Nkosi', 'Mwangi', 'El Amrani', 'Osei', 'Diallo', 'Wanjiru', 'Adeyemi', 'Haddad', 'Kamau', 'Ndiaye', 'Sow', 'Zerhouni', 'Baraka', 'Juma', 'Okafor'];
const POSITIONS = [
  ['GK', 2], ['RB', 2], ['CB', 4], ['LB', 2], ['CDM', 2], ['CM', 3], ['CAM', 2], ['RW', 2], ['LW', 2], ['ST', 3]
];

const OPPONENTS = {
  Ghana: ['Ashanti Kings', 'Volta Stars', 'Tema Port FC', 'Kumasi Royals', 'Northern Lions'],
  Kenya: ['Coast Mariners', 'Nairobi Central', 'Lakeside FC', 'Highland Athletic', 'Savannah United'],
  Morocco: ['Rabat Olympique', 'Casablanca Sporting', 'Fès Athletic', 'Tanger FC', 'Agadir Wanderers']
};

const SPONSORS = {
  Ghana: [
    { name: 'Akwaaba Telecom', category: 'telecom', colour: '#0d9488', revenueSharePct: 30 },
    { name: 'Gold Coast Bank', category: 'banking', colour: '#7c2d12', revenueSharePct: 25 }
  ],
  Kenya: [
    { name: 'Rift Energy', category: 'energy', colour: '#b45309', revenueSharePct: 35 },
    { name: 'Serengeti Foods', category: 'fmcg', colour: '#166534', revenueSharePct: 30 }
  ],
  Morocco: [
    { name: 'Atlas Mobile', category: 'telecom', colour: '#1e40af', revenueSharePct: 30 }
  ]
};

const ARTICLES = [
  {
    title: 'Squad announced for the derby',
    standfirst: 'The head coach names a full-strength eighteen for Saturday.',
    body: '<p>The head coach has named a full-strength squad for Saturday, with the captain passed fit after a fortnight of managed training.</p><p>"We have earned the right to go into this game with our best available side," he said. "The supporters have been patient. Now we need a performance that repays them."</p><h2>Team news</h2><p>Two academy graduates travel with the first team for the first time this season, and the medical department has cleared the midfielder who missed the last three fixtures.</p>',
    tags: ['team-news', 'matchday'],
    daysAgo: 2
  },
  {
    title: 'Academy pathway opens for the new intake',
    standfirst: 'Trials open across three regions, with guardian consent handled through the club office.',
    body: '<p>Trials for the new academy intake open next month across three regions. Registration runs through the club office, and every applicant under eighteen needs a signed guardian authority before any performance data is recorded.</p><p>The academy director said the intake would prioritise players already inside the club\'s community programme.</p>',
    tags: ['academy', 'community'],
    daysAgo: 5
  },
  {
    title: 'Ticket office hours extended for the weekend',
    standfirst: 'Counters open earlier on match day, with mobile collection at the north gate.',
    body: '<p>The ticket office will open earlier on match day, with mobile collection available at the north gate from two hours before kick-off.</p><p>Supporters are asked to arrive early. The club has added stewards to the north approach after congestion at the last home fixture.</p>',
    tags: ['tickets', 'matchday'],
    daysAgo: 9
  },
  {
    title: 'Community programme reaches five hundred schools',
    standfirst: 'The club\'s coaching programme has now run sessions in five hundred schools.',
    body: '<p>The club\'s community coaching programme has now run sessions in five hundred schools, reaching an estimated forty thousand children since it began.</p><p>The programme is funded jointly by the club and its principal partner, and the next phase adds a girls\' pathway in two regions.</p>',
    tags: ['community'],
    daysAgo: 14
  }
];

const PRODUCTS = [
  {
    name: 'Home shirt 2026/27',
    description: 'The new home shirt, in club colours, with a breathable mesh back panel.',
    priceMinor: 6500,
    fulfilledBy: 'club',
    variants: [{ label: 'S', stock: 12 }, { label: 'M', stock: 18 }, { label: 'L', stock: 15 }, { label: 'XL', stock: 6 }]
  },
  {
    name: 'Training tee',
    description: 'Lightweight training tee worn by the first team in pre-season.',
    priceMinor: 3200,
    fulfilledBy: 'partner',
    variants: [{ label: 'S', stock: 20 }, { label: 'M', stock: 24 }, { label: 'L', stock: 20 }]
  },
  {
    name: 'Club scarf',
    description: 'Woven scarf, club colours, one size.',
    priceMinor: 1800,
    fulfilledBy: 'club',
    variants: [{ label: 'One size', stock: 60 }]
  }
];

/**
 * Build the demo database.
 *
 * @param store  a Store already constructed on an empty database
 * @param session the platform session used to create tenants
 */
export function seedDemoData(store, session, services) {
  const { tenancy, content, football, commercial, commerce, ops, audience } = services;
  const day = 24 * 3600 * 1000;

  store.global('subscriptionPlans').push(...SUBSCRIPTION_PLANS.map((p) => ({ ...p, id: `plan_${p.key}` })));

  const created = [];
  for (const club of CLUBS) {
    const tenant = tenancy.createTenant(store, session, {
      ...club,
      primaryColour: club.primaryColour,
      secondaryColour: club.secondaryColour,
      accentColour: club.accentColour,
      featureFlags: defaultFlags()
    });
    tenant.stadium = club.stadium;
    tenant.stadiumCapacity = club.stadiumCapacity;
    tenant.founded = club.founded;

    const scope = store.scoped(session, tenant.id);
    const clubSession = { ...session, email: `ops@${club.slug}.geronimo.africa` };

    // --- staff users -------------------------------------------------------
    for (const [role, name] of [
      ['club_admin', 'Club administrator'],
      ['editor', 'Club editor'],
      ['match_operator', 'Match operator'],
      ['commercial_manager', 'Commercial manager'],
      ['analyst', 'Club analyst']
    ]) {
      scope.insert('users', {
        role,
        name: `${club.shortName} ${name}`,
        email: `${role.replace('_', '.')}@${club.slug}.example`,
        mfaEnrolled: ['club_admin', 'commercial_manager'].includes(role),
        state: 'active'
      });
    }

    // --- market compliance, so the club can legally collect fan data -------
    tenancy.completeComplianceReview(store, session, tenant.id, {
      lawfulBasis: 'Consent for marketing purposes; contract for service messages.',
      dataResidency: `Primary storage in-region for ${club.country}; no transfer without an assessed mechanism.`,
      minorsPolicy: 'Guardian authority required below 16. No commercial targeting of minors.',
      notes: 'Reviewed with local counsel during Phase 0 close-out.'
    });

    // --- season, competition, venue, opponents ----------------------------
    const season = scope.insert('seasons', { name: '2026/27', startsAt: '2026-08-01', endsAt: '2027-05-31', current: true });
    const league = scope.insert('competitions', { name: `${club.country} Premier League`, kind: 'league' });
    const cup = scope.insert('competitions', { name: `${club.country} Cup`, kind: 'cup' });
    const venue = scope.insert('venues', { name: club.stadium, capacity: club.stadiumCapacity, city: club.country });
    const opponents = OPPONENTS[club.country].map((name, i) =>
      scope.insert('opponents', { name, shortName: name.split(' ')[0], crest: name.split(' ').map((w) => w[0]).join('').slice(0, 3) })
    );

    // --- squad -------------------------------------------------------------
    const team = scope.find('teams', () => true);
    let shirt = 1;
    let nameIdx = CLUBS.indexOf(club) * 7;
    for (const [position, count] of POSITIONS) {
      for (let i = 0; i < count; i += 1) {
        const first = FIRST_NAMES[nameIdx % FIRST_NAMES.length];
        const last = LAST_NAMES[(nameIdx * 3 + 5) % LAST_NAMES.length];
        nameIdx += 1;
        scope.insert('players', {
          teamId: team.id,
          firstName: first,
          lastName: last,
          shirtNumber: shirt++,
          position,
          nationality: club.country,
          dateOfBirth: `${1996 + ((nameIdx * 3) % 10)}-0${1 + (nameIdx % 9)}-1${nameIdx % 10}`,
          isMinor: false,
          appearances: 4 + ((nameIdx * 5) % 20),
          goals: position === 'ST' ? 3 + (nameIdx % 6) : (nameIdx % 3)
        });
      }
    }
    scope.insert('staff', { name: `${FIRST_NAMES[(nameIdx + 1) % FIRST_NAMES.length]} ${LAST_NAMES[(nameIdx + 2) % LAST_NAMES.length]}`, role: 'Head coach' });
    scope.insert('staff', { name: `${FIRST_NAMES[(nameIdx + 4) % FIRST_NAMES.length]} ${LAST_NAMES[(nameIdx + 6) % LAST_NAMES.length]}`, role: 'Assistant coach' });
    scope.insert('staff', { name: `${FIRST_NAMES[(nameIdx + 8) % FIRST_NAMES.length]} ${LAST_NAMES[(nameIdx + 9) % LAST_NAMES.length]}`, role: 'Academy director' });

    // --- content -----------------------------------------------------------
    for (const article of ARTICLES) {
      const asset = content.addMediaAsset(store, clubSession, tenant.id, {
        kind: 'image',
        url: `gradient:${tenant.theme.primary}`,
        alt: `${club.shortName} supporters at ${club.stadium}`,
        credit: `${club.shortName} media`,
        width: 1600,
        height: 900,
        bytes: 1_240_000
      });
      const item = content.createDraft(store, clubSession, tenant.id, {
        type: 'article',
        title: article.title,
        standfirst: article.standfirst,
        body: article.body,
        heroAssetId: asset.id,
        tags: article.tags,
        authorName: `${club.shortName} media team`
      });
      content.transition(store, clubSession, tenant.id, item.id, 'published');
      // Backdate so the content-cadence metric has a real distribution.
      scope.update('contentItems', item.id, { publishedAt: new Date(store.clock.now() - article.daysAgo * day).toISOString() });
    }
    for (const page of scope.list('contentItems', (c) => c.type === 'page')) {
      content.transition(store, clubSession, tenant.id, page.id, 'published');
    }

    // --- video, with rights evidence --------------------------------------
    scope.insert('videoEmbeds', {
      title: 'Match highlights: last home fixture',
      provider: 'youtube',
      providerRef: 'dQw4w9WgXcQ',
      rights: {
        evidenceRef: `RIGHTS-${club.crest}-2026-014`,
        holder: `${club.name} media rights`,
        territories: [club.territory, 'WORLD'],
        blackoutTerritories: [],
        availableFrom: new Date(store.clock.now() - 3 * day).toISOString(),
        availableUntil: new Date(store.clock.now() + 300 * day).toISOString(),
        minimumAge: 0
      }
    });
    scope.insert('videoEmbeds', {
      title: 'Full match replay (league territory only)',
      provider: 'youtube',
      providerRef: 'league-replay-001',
      rights: {
        evidenceRef: `RIGHTS-${club.crest}-2026-021`,
        holder: `${club.country} Premier League`,
        territories: [club.territory],
        blackoutTerritories: [],
        availableFrom: new Date(store.clock.now() - 1 * day).toISOString(),
        availableUntil: new Date(store.clock.now() + 30 * day).toISOString(),
        minimumAge: 0,
        entitlement: 'league_replay'
      }
    });
    scope.insert('videoEmbeds', {
      title: 'Behind the scenes: pre-season tour',
      provider: 'vimeo',
      providerRef: '76979871',
      rights: null   // deliberately missing — the rights gate must refuse to play it
    });

    // --- fixtures: played, live-ready and upcoming -------------------------
    const fixtures = [];
    for (let i = 0; i < 4; i += 1) {
      fixtures.push(football.createFixture(store, clubSession, tenant.id, {
        seasonId: season.id,
        competitionId: i === 3 ? cup.id : league.id,
        opponentId: opponents[i % opponents.length].id,
        venueId: venue.id,
        homeAway: i % 2 === 0 ? 'home' : 'away',
        kickOff: new Date(store.clock.now() - (28 - i * 7) * day).toISOString()
      }));
    }
    const nextFixture = football.createFixture(store, clubSession, tenant.id, {
      seasonId: season.id,
      competitionId: league.id,
      opponentId: opponents[4].id,
      venueId: venue.id,
      homeAway: 'home',
      kickOff: new Date(store.clock.now() + 2 * 3600 * 1000).toISOString()
    });
    // The rest of the season arrives the way a real club supplies it: as a pasted
    // calendar run through the importer, so the seed exercises that path too.
    const calendar = [
      'Kick-off,Opponent,Home/Away,Competition,Venue',
      ...[1, 2, 3].map((i) => [
        new Date(store.clock.now() + i * 7 * day).toISOString().slice(0, 16).replace('T', ' '),
        opponents[i % opponents.length].name,
        i % 2 === 0 ? 'home' : 'away',
        league.name,
        i % 2 === 0 ? venue.name : ''
      ].join(', '))
    ].join('\n');
    const imported = ops.runAutomation(store, clubSession, tenant.id, 'fixture_calendar_import', { calendar });
    if (imported.units !== 3) {
      throw new Error(`Seed expected 3 fixtures from the calendar import, got ${imported.units}: ${imported.summary}`);
    }

    // Play out the historic fixtures so results, compliance and stats are real.
    const squad = scope.list('players');
    const starting = squad.slice(0, 11).map((p) => p.id);
    const bench = squad.slice(11, 18).map((p) => p.id);
    fixtures.forEach((fixture, index) => {
      football.confirmSquads(store, clubSession, tenant.id, fixture.id, { starting, bench });
      scope.update('fixtures', fixture.id, { state: 'live' });
      const clubGoals = [2, 1, 3, 0][index];
      const oppGoals = [1, 1, 0, 2][index];
      for (let g = 0; g < clubGoals; g += 1) {
        football.recordMatchEvent(store, clubSession, tenant.id, fixture.id, {
          type: 'goal', minute: 12 + g * 21 + index, side: 'club', playerId: starting[(9 + g) % 11]
        });
      }
      for (let g = 0; g < oppGoals; g += 1) {
        football.recordMatchEvent(store, clubSession, tenant.id, fixture.id, {
          type: 'goal', minute: 30 + g * 25, side: 'opponent', opponentPlayerName: 'Opposition forward'
        });
      }
      football.recordMatchEvent(store, clubSession, tenant.id, fixture.id, { type: 'full_time', minute: 90 });
      // Atlas United is still in onboarding and logs one result late, so the
      // operator-discipline gate shows a real failing club rather than a uniform
      // green board. The other two clubs are compliant.
      const kickOffMs = Date.parse(fixture.kickOff);
      const late = club.slug === 'atlas-united' && index === 2;
      const lockAt = kickOffMs + (late ? 30 : 3) * 3600 * 1000;
      const realNow = store.clock.fixed;
      store.clock.fixed = lockAt;
      football.lockResult(store, clubSession, tenant.id, fixture.id);
      store.clock.fixed = realNow;
    });
    // The next fixture is squad-confirmed and ready for the operator to kick off.
    football.confirmSquads(store, clubSession, tenant.id, nextFixture.id, { starting, bench });

    // --- sponsors, campaigns, creative ------------------------------------
    const placements = scope.list('inventoryPlacements');
    for (const sponsorDef of SPONSORS[club.country]) {
      const sponsor = commercial.createSponsor(store, clubSession, tenant.id, {
        ...sponsorDef,
        contactName: 'Partnership manager',
        contactEmail: `partnerships@${sponsorDef.name.toLowerCase().replace(/\s+/g, '')}.example`
      });
      const campaign = commercial.createCampaign(store, clubSession, tenant.id, {
        sponsorId: sponsor.id,
        name: `${sponsorDef.name} — season launch`,
        startsAt: new Date(store.clock.now() - 20 * day).toISOString(),
        endsAt: new Date(store.clock.now() + 70 * day).toISOString(),
        placementIds: placements.slice(0, 3).map((p) => p.id),
        impressionCap: 250000,
        frequencyCapPerSession: 3,
        contractedValueMinor: 1_200_000,
        currency: 'USD'
      });
      const creative = commercial.uploadCreative(store, clubSession, tenant.id, {
        campaignId: campaign.id,
        headline: `${sponsorDef.name} backs ${club.shortName}`,
        body: 'Proud partner of the club and the community programme.',
        callToAction: 'See the partnership',
        clickUrl: 'https://example.com/partnership',
        alt: `${sponsorDef.name} sponsor message`,
        background: sponsorDef.colour,
        foreground: '#ffffff'
      });
      commercial.reviewCreative(store, clubSession, tenant.id, creative.id, 'approved', 'Category and claims reviewed.');

      // A second creative left pending, so the approval queue is not empty and
      // the "serves only approved creative" rule is visibly doing work.
      commercial.uploadCreative(store, clubSession, tenant.id, {
        campaignId: campaign.id,
        headline: `${sponsorDef.name} match-day offer`,
        body: 'Offer detail awaiting commercial sign-off.',
        callToAction: 'Learn more',
        clickUrl: 'https://example.com/offer',
        alt: `${sponsorDef.name} match-day offer`,
        background: '#111827',
        foreground: '#ffffff'
      });
    }
    const firstSponsor = scope.list('sponsors')[0];
    if (firstSponsor) {
      const t = store.tenantById(tenant.id);
      t.sponsorLockup = { label: club.sponsorLockupLabel, sponsorId: firstSponsor.id };
    }

    // --- shop --------------------------------------------------------------
    const source = scope.insert('inventorySources', {
      name: club.slug === 'sable-rovers' ? 'Partner fulfilment (Nairobi)' : `${club.shortName} club store`,
      kind: club.slug === 'sable-rovers' ? 'partner' : 'club',
      exportFormat: 'csv'
    });
    for (const product of PRODUCTS) {
      commerce.createProduct(store, clubSession, tenant.id, {
        ...product,
        currency: club.currency,
        inventorySourceId: source.id
      });
    }

    // --- onboarding progress and booked labour ----------------------------
    const tasks = scope.list('onboardingTasks');
    const doneCount = club.slug === 'atlas-united' ? tasks.length - 3 : tasks.length;
    tasks.slice(0, doneCount).forEach((task) => ops.completeOnboardingTask(store, clubSession, tenant.id, task.id, 'done'));

    ops.runAutomation(store, clubSession, tenant.id, 'onboarding_content_seed');
    ops.runAutomation(store, clubSession, tenant.id, 'weekly_sponsor_report');
    ops.runAutomation(store, clubSession, tenant.id, 'content_prompt_pack');
    ops.runAutomation(store, clubSession, tenant.id, 'matchday_readiness_check');
    ops.runAutomation(store, clubSession, tenant.id, 'support_triage');
    ops.logSupportHours(store, clubSession, tenant.id, { hours: club.slug === 'atlas-united' ? 6.5 : 3, category: 'onboarding', note: 'Migration and training' });
    ops.logSupportHours(store, clubSession, tenant.id, { hours: 1.5, category: 'matchday', note: 'Operator cover for first fixture' });

    // Harbour City and Sable are live. Atlas is deliberately left in draft so the
    // launch-blocker checklist has something to show in the admin console.
    if (club.slug !== 'atlas-united') {
      tenancy.verifyDomainIfAny(store, session, tenant.id);
      tenancy.publishTenant(store, session, tenant.id);
    }

    created.push({ tenant, clubSession, nextFixture });
  }

  return created;
}

export function freshDatabase() {
  return emptyDatabase();
}
