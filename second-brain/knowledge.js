/*
 * knowledge.js — Brian's Second Brain knowledge base.
 *
 * This file is the asset. The engine (brain.js) is just retrieval and framing.
 * Everything Hege gets back is composed from entries below — nothing is invented
 * at answer time.
 *
 * PROVENANCE — every claim carries a source marker so Hege knows what she can
 * repeat as Brian's position and what still needs his sign-off:
 *   src: 'brian'    -> stated by Brian in his operating brief. Repeat as policy.
 *   src: 'doctrine' -> the direct consequence of a rule Brian set. Safe default.
 *   src: 'inferred' -> a sensible strategic default, NOT yet confirmed. Flag it.
 *
 * NUMBERS: this file deliberately contains no revenue, margin or valuation
 * figures. Nobody has supplied them. Where a question needs one, the venture's
 * `unknowns` list names exactly what to pull and from whom.
 *
 * TO EXTEND: add to `ventures`, `doctrine`, `plays`, `synergies` or `escalation`.
 * No engine changes needed — matching is driven by `tags` and `aliases`.
 */

window.BRAIN = {
  meta: {
    version: '1.0',
    updated: '2026-09-18',
    owner: 'Brian Katzen',
    primaryUser: 'Hege',
    purpose:
      "Answer questions the way Brian would, so Hege can move without waiting for him — and know precisely when she must wait for him."
  },

  owner: {
    name: 'Brian',
    role: 'Chairman, strategist, venture builder',
    thinksIn: ['systems', 'leverage', 'monetisation', 'partnerships', 'scalability', 'long-term enterprise value'],
    lenses: [
      'Football executive',
      'AI venture capitalist',
      'Licensing strategist',
      'Media owner',
      'Brand architect',
      'Turnaround operator',
      'Property investor'
    ],
    markets: ['Africa (24 territories)', 'United Kingdom', 'Europe'],
    northStar: 'CASH GENERATION → LIQUIDITY → PROFITABILITY',
    optimiseFor: [
      { k: 'Speed to revenue', q: 'How many weeks until the first invoice is raised?' },
      { k: 'Capital efficiency', q: 'What does it cost to find out if this works?' },
      { k: 'Scalability', q: 'Does the second unit cost less than the first?' },
      { k: 'Margin expansion', q: 'Does this raise portfolio gross margin or dilute it?' },
      { k: 'Asset-light growth', q: 'Can someone else own the inventory, the building, the payroll?' },
      { k: 'Strategic leverage', q: 'Does one deal unlock several others?' },
      { k: 'Long-term enterprise value', q: 'Does this build a saleable asset or just a busy month?' }
    ],
    avoid: [
      'Operational complexity',
      'Capital-heavy expansion without validation',
      'Slow monetisation cycles',
      'Low-margin distractions'
    ]
  },

  /* ------------------------------------------------------------------ *
   * DOCTRINE — the standing rules. These drive most answers.
   * ------------------------------------------------------------------ */
  doctrine: [
    {
      id: 'north-star',
      title: 'Cash first, then liquidity, then profit',
      rule: 'Every recommendation is ranked by cash generation, then liquidity, then profitability — in that order.',
      detail:
        'A profitable-on-paper plan that consumes cash for nine months loses to a lower-margin plan that invoices in six weeks. Profit is the third question, not the first. When two options tie on cash, liquidity breaks the tie; when they tie on liquidity, margin does.',
      tags: ['priority', 'cash', 'decision', 'framework', 'revenue', 'profit', 'liquidity'],
      src: 'brian'
    },
    {
      id: 'speed-to-revenue',
      title: 'Speed to revenue beats size of revenue',
      rule: 'Prefer the smaller deal that invoices this quarter over the larger deal that invoices next year.',
      detail:
        'Early cash buys the option to do the big deal later on better terms. Late cash means raising, discounting or conceding equity. Ask of any proposal: what is the shortest credible path to a signed order, and can we shorten it further by narrowing scope?',
      tags: ['revenue', 'speed', 'cash', 'priority', 'deal', 'pipeline'],
      src: 'brian'
    },
    {
      id: 'asset-light',
      title: 'Asset-light by default',
      rule: 'Licence, partner or franchise before you buy, build or hire. Own the brand, the contract and the data — not the inventory, the building or the payroll.',
      detail:
        "This is the through-line across the portfolio: Umbro is a licence, Anglo is a licence, Rejoov activates inside someone else's hospitality box, CIRQ and Thriiv sell systems rather than headcount. Capital goes into things that compound (IP, contracts, distribution), not things that depreciate.",
      tags: ['capital', 'asset-light', 'licensing', 'expansion', 'build', 'buy', 'partner', 'ops'],
      src: 'brian'
    },
    {
      id: 'validate-before-capital',
      title: 'No capital-heavy expansion without validation',
      rule: 'Prove demand with a paid pilot before committing capital. A signed order is validation; interest is not.',
      detail:
        'Sequence is always: pre-sell → small paid pilot → capital. The test of validation is cash received, not letters of intent, not a busy pipeline, not a federation saying they like it. If the customer will not pay for a pilot, they will not pay at scale.',
      tags: ['capital', 'validation', 'pilot', 'risk', 'expansion', 'launch', 'invest', 'funding'],
      src: 'brian'
    },
    {
      id: 'complexity-tax',
      title: 'Operational complexity is a tax on every other venture',
      rule: 'Reject work that adds moving parts without adding margin. Complexity in one venture slows all of them.',
      detail:
        'The portfolio runs on a small central team across multiple countries. Anything that needs bespoke daily human attention — custom builds, one-off logistics, non-standard terms — is priced as a cost to the whole group, not just to the venture requesting it.',
      tags: ['ops', 'complexity', 'avoid', 'hiring', 'process', 'scale'],
      src: 'brian'
    },
    {
      id: 'no-low-margin',
      title: 'Low-margin volume is a distraction, not a business',
      rule: 'Decline low-margin volume unless it buys distribution, data or a strategic relationship that is worth more than the margin given away.',
      detail:
        'There is one legitimate reason to take a thin deal: it opens a door that cannot be opened another way — a federation, a retailer, an anchor logo. Write down which door, and the date by which it must open. If that is not written down, it is just cheap work.',
      tags: ['margin', 'pricing', 'discount', 'avoid', 'deal', 'volume'],
      src: 'brian'
    },
    {
      id: 'leverage-test',
      title: 'One deal should strengthen several businesses',
      rule: 'Where it is genuinely relevant, prefer the option that compounds across the portfolio. Do not force synergy that is not there.',
      detail:
        'Real synergy shows up as a shared contract, a shared audience, shared data or a shared cost base. If the connection needs a paragraph of explanation, it is a story, not a synergy — judge the deal on its own economics instead.',
      tags: ['synergy', 'leverage', 'portfolio', 'strategy', 'partnership'],
      src: 'brian'
    },
    {
      id: 'ai-leverage',
      title: 'AI replaces process, not people-first',
      rule: 'Before adding headcount anywhere in the portfolio, ask whether CIRQ or Thriiv can automate the workflow instead.',
      detail:
        'Every venture is a candidate customer for the group AI capability. This does two things: it holds central costs flat while revenue grows, and it hardens the CIRQ and Thriiv product against real operational problems before selling it externally. Internal deployment is the product proving ground.',
      tags: ['ai', 'automation', 'hiring', 'headcount', 'ops', 'cirq', 'thriiv', 'cost'],
      src: 'brian'
    },
    {
      id: 'distribution-first',
      title: 'Distribution before product',
      rule: 'Secure the route to the customer before deepening the product. Distribution is the scarce asset; features are not.',
      detail:
        'Federations, clubs, retailers, schools, hotel groups — these are the gates. A signed gate turns a product into a business overnight. A better product without a gate is a cost centre. This is why federation and anchor-partner deals are ranked above feature roadmaps.',
      tags: ['distribution', 'product', 'roadmap', 'partnership', 'retail', 'federation', 'growth'],
      src: 'brian'
    },
    {
      id: 'recurring-over-one-off',
      title: 'Recurring revenue is worth a multiple; one-off revenue is worth its cash',
      rule: 'Structure deals as subscriptions, licences, royalties or memberships wherever the customer will accept it.',
      detail:
        'One-off project revenue funds the month. Contracted recurring revenue builds the enterprise value that makes the portfolio saleable or bankable. Where a customer insists on a one-off, attach a service, data or renewal layer to it.',
      tags: ['revenue', 'recurring', 'subscription', 'licensing', 'valuation', 'enterprise value', 'pricing'],
      src: 'brian'
    },
    {
      id: 'brand-owns-nothing',
      title: 'Licensing is leverage: rent the brand, own the operation',
      rule: 'A licence converts someone else’s brand equity into your cash flow without your balance sheet carrying the brand-building cost.',
      detail:
        'Umbro and Anglo Design both run this model. The strategic work is therefore twofold: defend and extend the licences already held (territory, category, term), and add new brands into the same operating platform, because the second licence costs far less to run than the first.',
      tags: ['licensing', 'brand', 'umbro', 'anglo', 'strategy', 'expansion'],
      src: 'brian'
    },
    {
      id: 'cash-discipline',
      title: 'Protect liquidity before pursuing opportunity',
      rule: 'Never let an opportunity compromise the cash position that keeps the rest of the portfolio moving.',
      detail:
        'Practical form: stage payments forward, negotiate deposits, push supplier terms out, avoid funding customer working capital, and never let a single venture draw down group liquidity for an unvalidated bet.',
      tags: ['liquidity', 'cash', 'risk', 'working capital', 'terms', 'finance'],
      src: 'doctrine'
    }
  ],

  /* ------------------------------------------------------------------ *
   * VENTURES
   * ------------------------------------------------------------------ */
  ventures: [
    {
      id: 'umbro',
      name: 'Umbro South Africa',
      tag: 'Sport · Licensing · Teamwear',
      geography: 'South Africa, operating across 24 African territories',
      oneLiner:
        'Licensed Umbro operation across Africa — federations, clubs, teamwear manufacturing, distribution and retail.',
      model:
        'Brand licence converted into cash through teamwear supply, federation and club partnerships, wholesale distribution, sub-licensing and retail expansion. Asset-light at the brand layer, with manufacturing and distribution as the operating engine.',
      aliases: ['umbro', 'teamwear', 'kit', 'kits', 'federation', 'federations', 'club deal', 'psl', 'caf', 'apparel', 'jersey', 'jerseys', 'sportswear'],
      tags: ['football', 'licensing', 'retail', 'apparel', 'africa', 'distribution', 'brand', 'sport', 'manufacturing'],
      revenueLines: [
        { name: 'Federation kit & teamwear supply', speed: 'medium', margin: 'medium', capital: 'medium', note: 'Long cycles, large orders, enormous brand halo. The anchor asset.' },
        { name: 'Club and academy teamwear', speed: 'fast', margin: 'medium', capital: 'medium', note: 'Repeatable, seasonal, cash-generative. The volume base.' },
        { name: 'Wholesale & distribution', speed: 'fast', margin: 'low', capital: 'medium', note: 'Working-capital hungry. Only worth it where it buys shelf presence.' },
        { name: 'Retail (own and partner doors)', speed: 'medium', margin: 'high', capital: 'heavy', note: 'Highest margin, heaviest capital. Partner-operated doors preferred.' },
        { name: 'Sub-licensing into territories', speed: 'medium', margin: 'high', capital: 'light', note: 'The purest expression of the asset-light rule. Most scalable line.' },
        { name: 'Replica & fan product', speed: 'medium', margin: 'medium', capital: 'medium', note: 'Needs the federation/club halo first. Sells through Geronimo.' }
      ],
      position: [
        { t: 'Umbro is the portfolio’s distribution and credibility asset in African football.', src: 'brian' },
        { t: 'Reach spans 24 territories, which makes territory-by-territory sub-licensing the natural scaling route rather than owned operations in each market.', src: 'brian' },
        { t: 'Federation deals are the gate: one federation legitimises every club and retail conversation in that market.', src: 'doctrine' }
      ],
      defaultPlay: [
        'Win or defend anchor federation deals first — they are the distribution gate for everything else in the territory.',
        'Convert federation credibility into club and academy teamwear volume, which is faster to invoice and repeats seasonally.',
        'Expand territories through sub-licence and partner-operated retail, not owned stores and owned inventory.',
        'Keep manufacturing capacity flexible; do not carry inventory risk that a partner or a pre-order can carry instead.',
        'Feed every federation, club and academy relationship into Scout.Africa and Geronimo — the relationship is worth more than the order.'
      ],
      kpis: [
        'Federations and clubs under contract, and term remaining on each',
        'Teamwear order book by season, and repeat rate',
        'Territories live vs. licensed-but-dormant',
        'Gross margin by revenue line (kit vs. wholesale vs. retail)',
        'Inventory held, and days of stock cover',
        'Licence term remaining and renewal milestones'
      ],
      risks: [
        { r: 'Inventory and working capital absorbing group liquidity', m: 'Pre-order and deposit structures; partner-held stock; no speculative wholesale buys.' },
        { r: 'Licence term, territory or category limits constraining expansion', m: 'Track renewal dates as board-level milestones; negotiate extensions from a position of delivered performance.' },
        { r: 'Federation deals lost on price to a global brand with deeper pockets', m: 'Compete on service, local manufacturing speed and ecosystem value (Scout, Geronimo), not on price.' },
        { r: 'Currency and import exposure across 24 territories', m: 'Local manufacturing where viable; price in hard currency where not.' },
        { r: 'Retail expansion pulling the business capital-heavy', m: 'Partner-operated or concession doors before owned doors.' }
      ],
      upside: [
        'Sub-licensing turns 24 territories into a royalty stream with almost no incremental operating cost.',
        'Federation relationships are the cheapest possible customer acquisition channel for Scout.Africa.',
        'Owning teamwear plus media (Geronimo) plus scouting data (Scout) is a defensible ecosystem position no pure apparel competitor holds.'
      ],
      partners: ['National federations', 'PSL and top-tier clubs', 'Academies', 'Regional retailers and distributors', 'Local manufacturers', 'Territory sub-licensees'],
      unknowns: [
        'Current licence term, territory list and category scope — get from the licence agreement',
        'Order book and inventory position — get from Umbro SA finance',
        'Which of the 24 territories are actually trading vs. nominal',
        'Gross margin by revenue line'
      ],
      synergyIds: ['umbro-scout', 'umbro-geronimo', 'umbro-cirq', 'umbro-anglo']
    },

    {
      id: 'cirq',
      name: 'CIRQ Ventures',
      tag: 'AI venture studio',
      geography: 'Group-wide, Africa / UK / Europe',
      oneLiner: 'AI venture studio running Idea → Prove → Build → Scale, and the group’s AI infrastructure layer.',
      model:
        'Venture studio: originates and builds AI ventures through a staged pipeline, while supplying AI infrastructure and automation to the rest of the portfolio. Value accrues as equity in ventures built plus reduced operating cost across the group.',
      aliases: ['cirq', 'venture studio', 'studio', 'ai infrastructure', 'idea prove build scale', 'incubator'],
      tags: ['ai', 'automation', 'venture', 'studio', 'technology', 'build', 'infrastructure', 'equity'],
      revenueLines: [
        { name: 'Equity in ventures built', speed: 'slow', margin: 'high', capital: 'medium', note: 'The real prize. Long-dated, highest enterprise value.' },
        { name: 'Internal automation (cost saved, not revenue)', speed: 'fast', margin: 'n/a', capital: 'light', note: 'Shows up as margin, not turnover. Holds central cost flat.' },
        { name: 'AI infrastructure as a shared service', speed: 'fast', margin: 'high', capital: 'light', note: 'Charge ventures internally to make the economics visible.' },
        { name: 'External build engagements', speed: 'fast', margin: 'medium', capital: 'light', note: 'Funds the studio, but watch the services-trap: it is not scalable.' }
      ],
      position: [
        { t: 'CIRQ runs a four-stage pipeline: Idea → Prove → Build → Scale.', src: 'brian' },
        { t: 'It is the group’s AI capability, not a standalone agency — every portfolio company is both a customer and a proving ground.', src: 'brian' },
        { t: 'The Prove gate is where capital discipline is enforced: nothing advances to Build without evidence.', src: 'doctrine' }
      ],
      defaultPlay: [
        'Deploy inside the portfolio first — Scout, Estia, Geronimo, Umbro, Anglo. Internal wins de-risk the external pitch.',
        'Hold a hard gate at Prove: paying pilot or measured cost saving before any Build capital is committed.',
        'Take equity over fees wherever the counterparty will accept it — fees pay the month, equity builds the enterprise.',
        'Cap external services work; it is cash today but it caps scalability if it becomes the main business.',
        'Standardise the stack so the second venture is materially cheaper to build than the first.'
      ],
      kpis: [
        'Ventures at each stage (Idea / Prove / Build / Scale)',
        'Cost to get a venture through Prove — and whether it is falling',
        'Group operating cost avoided through automation',
        'Equity positions held and their carrying logic',
        'Ratio of equity-linked to pure-fee work'
      ],
      risks: [
        { r: 'Becoming a services agency instead of a studio', m: 'Cap the share of revenue from pure fee work; insist on equity or recurring licence in new engagements.' },
        { r: 'Too many ventures at Idea, too few reaching Scale', m: 'Enforce stage limits and kill dates; a venture with no Prove evidence by its date is closed, not carried.' },
        { r: 'Building bespoke systems per venture — the complexity tax', m: 'One shared stack, configured per venture, never rebuilt per venture.' },
        { r: 'Key-person dependency on a small technical team', m: 'Document and productise; automate the studio’s own workflow first.' }
      ],
      upside: [
        'Every portfolio company becomes a reference customer, which is the cheapest credible proof an AI studio can have.',
        'Automation compounds: the same workflow solved once is deployed across ventures at near-zero marginal cost.',
        'Equity stakes create enterprise value that never shows up in revenue but dominates a future valuation.'
      ],
      partners: ['Portfolio companies (internal)', 'Cloud and model providers', 'Co-investors for spin-outs', 'Domain operators as venture co-founders'],
      unknowns: [
        'Current pipeline: how many ventures at each stage and their kill dates',
        'Cost base of the studio and its runway',
        'Which internal automations have measured savings vs. anecdotal ones',
        'Equity terms on ventures already built'
      ],
      synergyIds: ['cirq-all', 'umbro-cirq', 'estia-cirq', 'scout-cirq']
    },

    {
      id: 'scout',
      name: 'Scout.Africa',
      tag: 'Football SaaS · Scouting & analytics',
      geography: 'Africa, Europe, UK',
      oneLiner:
        'AI-powered football scouting and analytics SaaS for clubs, academies, agents and federations.',
      model:
        'B2B SaaS subscription. High gross margin, low marginal cost per customer, with a proprietary data asset (African player data) that strengthens with every academy and federation onboarded.',
      aliases: ['scout', 'scout.africa', 'scouting', 'analytics', 'saas', 'player data', 'talent id', 'recruitment', 'agents'],
      tags: ['football', 'saas', 'ai', 'data', 'subscription', 'africa', 'europe', 'scouting', 'recurring'],
      revenueLines: [
        { name: 'Club & federation subscriptions', speed: 'medium', margin: 'high', capital: 'light', note: 'Anchor logos. Slow to sign, very sticky once signed.' },
        { name: 'Academy subscriptions', speed: 'fast', margin: 'high', capital: 'light', note: 'Lower ticket, far faster cycle, and the data-supply engine.' },
        { name: 'Agent / intermediary seats', speed: 'fast', margin: 'high', capital: 'light', note: 'Fastest cash. Individually small, volume-driven.' },
        { name: 'European club data access', speed: 'medium', margin: 'high', capital: 'light', note: 'Highest willingness to pay. Needs depth of African data first.' },
        { name: 'Transfer/placement participation', speed: 'slow', margin: 'high', capital: 'light', note: 'High upside, unpredictable timing. Never model as base revenue.' }
      ],
      position: [
        { t: 'Serves clubs, academies, agents and federations across Africa, Europe and the UK.', src: 'brian' },
        { t: 'The moat is the data, not the interface: African player data at depth is scarce and European buyers value it.', src: 'doctrine' },
        { t: 'Umbro’s federation and club relationships are Scout’s lowest-cost route to market.', src: 'brian' }
      ],
      defaultPlay: [
        'Land academies first — fast to sign, they supply the data, and they prove the product before you pitch a federation.',
        'Use Umbro federation and club relationships as warm entry; never cold-sell into a market where Umbro already has the relationship.',
        'Price European access at European levels; do not export African pricing into European markets.',
        'Make the data asset the moat — every onboarded academy should deepen it, so the product improves without new engineering.',
        'Sell annual contracts paid in advance where possible: it is SaaS revenue and a liquidity event in one.'
      ],
      kpis: [
        'ARR and net revenue retention',
        'Academies, clubs, federations and agent seats under contract',
        'Players under active coverage (the data moat)',
        'CAC by channel — especially Umbro-warm vs. cold',
        'Share of contracts paid annually in advance'
      ],
      risks: [
        { r: 'Long federation sales cycles starving near-term cash', m: 'Run academies and agent seats as the cash line while federations mature.' },
        { r: 'Data rights and player consent across jurisdictions', m: 'Get the consent and data-rights framework right before scaling into Europe — GDPR exposure is real.' },
        { r: 'Well-funded European incumbents entering African data', m: 'Move faster on depth and exclusivity; lock federations into multi-year data partnerships.' },
        { r: 'Product built for everyone and bought by no-one', m: 'One buyer profile at a time: academy first, then club, then federation.' }
      ],
      upside: [
        'Recurring, high-margin, asset-light — structurally the best enterprise-value asset in the portfolio.',
        'The African data asset is genuinely defensible and appreciates as coverage deepens.',
        'Sits naturally alongside Umbro and Geronimo: kit, media and data across the same football ecosystem.'
      ],
      partners: ['Academies', 'National federations', 'PSL and European clubs', 'Licensed intermediaries', 'Umbro-introduced relationships', 'Geronimo player directory'],
      unknowns: [
        'Current ARR, customer count and churn',
        'Pricing tiers actually in market today',
        'Data rights position and consent framework',
        'Engineering roadmap and burn'
      ],
      synergyIds: ['umbro-scout', 'scout-geronimo', 'scout-cirq']
    },

    {
      id: 'estia',
      name: 'Estia Tuition',
      tag: 'EdTech · UK subscription',
      geography: 'United Kingdom',
      oneLiner:
        'UK EdTech subscription platform: AI-powered learning, tutoring, student diagnostics and academic performance systems.',
      model:
        'Consumer subscription (parent-paid), with AI personalisation lowering the cost of delivery and tutoring available as a higher-ticket layer. Recurring revenue, high gross margin once the content and diagnostic engine exist.',
      aliases: ['estia', 'tuition', 'edtech', 'thea', 'diagnostic', 'tutoring', 'students', 'parents', 'learning', 'study skills', 'gcse'],
      tags: ['edtech', 'subscription', 'uk', 'ai', 'education', 'recurring', 'consumer', 'personalisation'],
      revenueLines: [
        { name: 'Parent subscription', speed: 'fast', margin: 'high', capital: 'light', note: 'The core. Recurring, high margin, marketing-cost sensitive.' },
        { name: 'Tutoring layer', speed: 'fast', margin: 'low', capital: 'light', note: 'Higher ticket but people-delivered. Margin-dilutive at scale.' },
        { name: 'Diagnostics / assessment', speed: 'fast', margin: 'high', capital: 'light', note: 'The wedge: cheap to deliver, and it sells the subscription.' },
        { name: 'School & MAT licensing', speed: 'slow', margin: 'high', capital: 'light', note: 'Slow cycle, but B2B contracts beat consumer churn on enterprise value.' },
        { name: 'Study-skills / course products', speed: 'fast', margin: 'high', capital: 'light', note: 'Already built. Sell it — content already paid for is pure margin.' }
      ],
      position: [
        { t: 'UK-based subscription platform combining AI learning, tutoring, diagnostics and personalisation.', src: 'brian' },
        { t: 'The Thea diagnostic is the acquisition wedge: it produces the parent-visible proof that justifies the subscription.', src: 'doctrine' },
        { t: 'Study-skills course content and video scripts already exist in this repository — built cost is sunk, so monetising it is the fastest cash line available.', src: 'doctrine' }
      ],
      defaultPlay: [
        'Lead with the diagnostic. It converts, it is cheap to deliver, and it produces the parent-facing proof that retains the subscription.',
        'Keep AI personalisation as the margin engine; keep human tutoring as a premium upsell, never as the default delivery model.',
        'Monetise the study-skills content that already exists before commissioning anything new.',
        'Treat churn as the primary metric, not acquisition — consumer subscription lives or dies on retention.',
        'Open the school/MAT channel in parallel: slower, but B2B contracts are worth a multiple that consumer churn is not.'
      ],
      kpis: [
        'MRR, churn and lifetime value',
        'CAC and payback period (must be inside one term)',
        'Diagnostic-to-subscription conversion rate',
        'Share of delivery that is AI vs. human tutor (margin driver)',
        'Weekly active students — the true retention leading indicator'
      ],
      risks: [
        { r: 'Consumer subscription churn — UK parents cancel after exam season', m: 'Year-round value: progress reporting, study skills, next-stage content. Annual plans at a discount.' },
        { r: 'CAC exceeding lifetime value in a crowded UK tutoring market', m: 'Diagnostic-led acquisition and school channels rather than paid-social bidding wars.' },
        { r: 'Tutoring layer quietly becoming the business and destroying margin', m: 'Price tutoring as premium; measure AI-delivered share monthly.' },
        { r: 'Safeguarding, data protection and AI-in-education scrutiny', m: 'Get the compliance posture right early; it is also a sales advantage into schools.' }
      ],
      upside: [
        'AI personalisation is the margin lever that traditional tuition agencies structurally cannot match.',
        'Diagnostics give a defensible, data-backed parent narrative — the thing parents actually pay for is visible progress.',
        'A proven UK personalisation engine is directly portable to African education markets where Umbro and Geronimo already have reach.'
      ],
      partners: ['Schools and multi-academy trusts', 'Tutor networks', 'Exam boards and curriculum bodies', 'Parent communities and school associations', 'CIRQ for the AI layer'],
      unknowns: [
        'Current subscriber count, MRR and churn',
        'CAC by channel and payback period',
        'Whether the study-skills product is live and selling',
        'Product build status beyond the prototype in this repository'
      ],
      synergyIds: ['estia-cirq', 'estia-africa']
    },

    {
      id: 'geronimo',
      name: 'Geronimo.Africa',
      tag: 'Football media ecosystem',
      geography: 'Africa',
      oneLiner:
        'African football media ecosystem: live scores, news, fan engagement, marketplace, competitions and player directories.',
      model:
        'Audience-first media platform monetised through advertising and sponsorship, commerce/marketplace take, competitions and data. Audience is the asset; commerce and data are how it is converted to cash.',
      aliases: ['geronimo', 'media', 'fans', 'fan engagement', 'live scores', 'marketplace', 'news', 'audience', 'content', 'competitions', 'directory'],
      tags: ['media', 'africa', 'football', 'audience', 'advertising', 'commerce', 'marketplace', 'sponsorship', 'data'],
      revenueLines: [
        { name: 'Marketplace / commerce take', speed: 'fast', margin: 'medium', capital: 'light', note: 'Fastest credible cash line. Umbro product is the natural first inventory.' },
        { name: 'Sponsorship & brand partnerships', speed: 'medium', margin: 'high', capital: 'light', note: 'Needs audience proof. Highest margin once the numbers stand up.' },
        { name: 'Programmatic advertising', speed: 'fast', margin: 'medium', capital: 'light', note: 'Low African CPMs. Volume game — treat as a floor, not a plan.' },
        { name: 'Competitions & fan engagement', speed: 'fast', margin: 'medium', capital: 'light', note: 'Sponsorable, data-generative, engagement-driving.' },
        { name: 'Player directory / data licensing', speed: 'medium', margin: 'high', capital: 'light', note: 'Feeds Scout.Africa. Data captured once, sold twice.' }
      ],
      position: [
        { t: 'Covers live scores, news, fan engagement, marketplace, competitions and player directories.', src: 'brian' },
        { t: 'Media assets monetise through commerce and sponsorship far better than through African programmatic CPMs alone.', src: 'doctrine' },
        { t: 'The player directory is a shared asset with Scout.Africa — the same data serves a fan product and a paid B2B product.', src: 'doctrine' }
      ],
      defaultPlay: [
        'Build audience on the free utilities — live scores and news are the habit-forming hook.',
        'Monetise through commerce and sponsorship before leaning on programmatic; African CPMs will not carry the business.',
        'Make Umbro product the anchor inventory in the marketplace — owned margin instead of a third-party take rate.',
        'Run competitions as sponsorable, data-generating events, not as a cost line.',
        'Route directory data into Scout.Africa so the same capture funds two businesses.'
      ],
      kpis: [
        'Monthly active users and return frequency',
        'Marketplace GMV and take rate',
        'Sponsorship revenue and contracted vs. spot',
        'Cost per engaged user',
        'Directory records captured, and how many feed Scout'
      ],
      risks: [
        { r: 'Audience without monetisation — the classic media trap', m: 'Commerce and sponsorship first; hold a revenue-per-user target from day one.' },
        { r: 'Low African advertising CPMs capping the model', m: 'Do not build the plan on programmatic. Brand partnerships and marketplace take carry it.' },
        { r: 'Content cost scaling linearly with audience', m: 'AI-assisted content via CIRQ; user-generated and federation-supplied content.' },
        { r: 'Rights issues on scores, fixtures and imagery', m: 'Licence data properly; use federation relationships from Umbro to secure rights cheaply.' }
      ],
      upside: [
        'Owning the African football audience makes every other football asset in the portfolio more valuable.',
        'Marketplace plus Umbro product is vertical integration: the audience, the brand and the margin in one place.',
        'A directory that feeds Scout means one data-capture cost funding two revenue models.'
      ],
      partners: ['Federations and leagues (rights and content)', 'Telcos (distribution and billing)', 'Consumer brands (sponsorship)', 'Umbro (commerce inventory)', 'Scout.Africa (data)'],
      unknowns: [
        'Current audience size and engagement',
        'Whether the marketplace is live and transacting',
        'Rights position on scores and fixture data',
        'Content cost base'
      ],
      synergyIds: ['umbro-geronimo', 'scout-geronimo']
    },

    {
      id: 'anglo',
      name: 'Anglo Design',
      tag: 'Licensed fashion accessories',
      geography: 'UK, Europe, South Africa',
      oneLiner:
        'Licensed fashion accessories — hats, scarves, gloves, sunglasses — across the UK, Europe and South Africa. Licenses the accessories category from global brands, and is actively seeking new brands.',
      model:
        'Takes the accessories category licence from global brands and runs design, sourcing, and distribution into retail. The operating platform — design, sourcing, compliance, retail relationships — is the asset; each additional brand licence rides on it at low marginal cost.',
      aliases: ['anglo', 'anglo design', 'accessories', 'hats', 'scarves', 'gloves', 'sunglasses', 'fashion', 'licence', 'license', 'brands', 'wholesale'],
      tags: ['licensing', 'fashion', 'retail', 'accessories', 'uk', 'europe', 'south africa', 'brand', 'wholesale', 'sourcing'],
      revenueLines: [
        { name: 'Wholesale to retail chains', speed: 'medium', margin: 'medium', capital: 'medium', note: 'Seasonal order book. Working-capital sensitive.' },
        { name: 'New brand licences on the same platform', speed: 'medium', margin: 'high', capital: 'light', note: 'The scaling move. Second licence far cheaper to run than the first.' },
        { name: 'Direct-to-consumer', speed: 'fast', margin: 'high', capital: 'medium', note: 'Higher margin, but marketing-cost and inventory exposed.' },
        { name: 'Territory sub-licensing', speed: 'medium', margin: 'high', capital: 'light', note: 'Asset-light route into markets you will not operate directly.' }
      ],
      position: [
        { t: 'Sells hats, scarves, gloves and sunglasses across the UK, Europe and South Africa.', src: 'brian' },
        { t: 'Licenses the accessories category from global brands — and is actively looking for new brands to work with.', src: 'brian' },
        { t: 'The platform, not any single brand, is the asset: adding licences multiplies revenue over a largely fixed cost base.', src: 'doctrine' }
      ],
      defaultPlay: [
        'Add brands to the existing platform — this is the single highest-leverage move in the business and the one Brian has explicitly flagged.',
        'Target brands with strong recognition but no in-house accessories capability; that is exactly the gap this platform fills.',
        'Lead a pitch with retail relationships and speed to shelf, not with design capability — brands can buy design anywhere, they cannot buy your doors.',
        'Keep inventory risk down: pre-book against confirmed retail orders wherever terms allow.',
        'Use Umbro as a live proof point of running a global brand licence well in multiple territories.'
      ],
      kpis: [
        'Brand licences held, and term remaining on each',
        'Revenue per licence and contribution over platform cost',
        'Retail doors and accounts by territory',
        'Sell-through rate and inventory turn',
        'New brand pipeline: pitched / in negotiation / signed'
      ],
      risks: [
        { r: 'Over-dependence on a single brand licence', m: 'This is the core reason to add brands — concentration risk is the strategic problem, and diversification is the answer.' },
        { r: 'Seasonal inventory tying up cash (hats, scarves and gloves are winter-weighted)', m: 'Pre-book against retail orders; counter-seasonal territories (South Africa) and sunglasses balance the calendar.' },
        { r: 'Retail consolidation squeezing terms', m: 'Build DTC as a margin and pricing-power hedge.' },
        { r: 'Licence renewal risk on performance or minimums', m: 'Track minimum guarantees and renewal dates as board milestones.' }
      ],
      upside: [
        'Every new brand licence is near-pure contribution over a fixed platform cost — the clearest margin-expansion move in the portfolio.',
        'Northern and Southern Hemisphere territories together smooth a seasonal category.',
        'Licensing know-how is shared with Umbro; the group is genuinely credible as a licensee to a global brand.'
      ],
      partners: ['Global brand owners seeking an accessories licensee', 'UK and European retail chains', 'South African retail', 'Sourcing and manufacturing partners', 'Territory sub-licensees'],
      unknowns: [
        'Which brands are currently licensed, and on what terms and minimums',
        'Retail account list and concentration',
        'Inventory position and seasonal cash cycle',
        'Live pipeline of new brand conversations'
      ],
      synergyIds: ['umbro-anglo']
    },

    {
      id: 'rejoov',
      name: 'Rejoov',
      tag: 'Wellness · Longevity',
      geography: 'UK / South Africa, hospitality-led',
      oneLiner:
        'Premium wellness and longevity concept: hospitality partnerships, biohacking, anti-ageing, memberships and branded wellness experiences.',
      model:
        'Asset-light wellness brand that activates inside existing hospitality and property estates. Revenue from memberships, treatment and experience packages, and licence or revenue-share arrangements with hotel and property partners.',
      aliases: ['rejoov', 'wellness', 'longevity', 'biohacking', 'spa', 'anti-ageing', 'anti ageing', 'membership', 'hospitality', 'recovery', 'health'],
      tags: ['wellness', 'longevity', 'hospitality', 'membership', 'property', 'premium', 'brand', 'recurring'],
      revenueLines: [
        { name: 'Memberships', speed: 'medium', margin: 'high', capital: 'light', note: 'Recurring and cash-in-advance. The line to build the business on.' },
        { name: 'Hospitality partnership / revenue share', speed: 'medium', margin: 'high', capital: 'light', note: 'Partner owns the space and footfall. The asset-light route.' },
        { name: 'Treatments & experience packages', speed: 'fast', margin: 'medium', capital: 'medium', note: 'Fast cash, but equipment and staff intensive.' },
        { name: 'Brand licensing to operators', speed: 'medium', margin: 'high', capital: 'light', note: 'Most scalable. Requires the brand to be proven somewhere first.' },
        { name: 'Corporate & retreat programmes', speed: 'fast', margin: 'high', capital: 'light', note: 'B2B, bookable in blocks, no consumer marketing spend.' }
      ],
      position: [
        { t: 'Premium concept focused on hospitality partnerships, biohacking, anti-ageing, memberships and branded wellness experiences.', src: 'brian' },
        { t: 'Hospitality-led means the partner carries the property cost and supplies the footfall — this is what keeps it asset-light.', src: 'doctrine' },
        { t: 'Kloof Street is the natural first activation site: owned property, wellness integration already in the plan.', src: 'doctrine' }
      ],
      defaultPlay: [
        'Activate inside hotels and existing property — never build a standalone flagship first. The partner carries the capital.',
        'Prove the concept in one site, instrument it properly, then licence the proven model to operators.',
        'Sell memberships, not visits: recurring revenue paid in advance is both the business model and the liquidity strategy.',
        'Use Kloof Street as the proof site — owned property means no partner negotiation to get started.',
        'Price at the premium end from day one. Repositioning a wellness brand upward later is close to impossible.'
      ],
      kpis: [
        'Members and monthly recurring membership revenue',
        'Revenue per site and per square metre',
        'Partner sites live and in pipeline',
        'Member retention and utilisation rate',
        'Capital deployed per site — the asset-light test'
      ],
      risks: [
        { r: 'Capital-heavy build-out if it becomes a property project rather than a brand', m: 'Partner-funded fit-out and revenue share. Walk away from deals demanding own capital before proof.' },
        { r: 'Regulatory exposure on longevity, biohacking and anti-ageing claims', m: 'Clinical governance and careful claims language from the outset — in both UK and SA regimes.' },
        { r: 'Premium wellness is a crowded category with low switching costs', m: 'Memberships and community create the switching cost; the offer alone will not.' },
        { r: 'Utilisation risk — fixed cost against variable demand', m: 'Corporate blocks and hotel guest flow to fill off-peak.' }
      ],
      upside: [
        'Memberships are recurring, paid in advance, and high margin — genuinely good cash characteristics.',
        'Directly lifts the value and yield of the Kloof Street property assets.',
        'A proven, branded wellness model is licensable internationally with almost no capital.'
      ],
      partners: ['Hotel and hospitality groups', 'Kloof Street property assets', 'Clinical and practitioner partners', 'Equipment and longevity technology suppliers', 'Corporate wellness buyers'],
      unknowns: [
        'Stage: concept, pilot or trading?',
        'Whether a first site is committed, and who funds the fit-out',
        'Clinical governance and regulatory position',
        'Target membership price point'
      ],
      synergyIds: ['rejoov-kloof']
    },

    {
      id: 'thriiv',
      name: 'Thriiv.com',
      tag: 'AI studio · Autonomous agents',
      geography: 'Group-wide, UK / Africa',
      oneLiner:
        'AI studio using autonomous agents to automate business workflows that take too much time to perform.',
      model:
        'Sells workflow automation — agents that take over time-consuming business processes. Supports every portfolio company to perform better and upgrade its technology and systems, while selling the same capability externally.',
      aliases: ['thriiv', 'agents', 'autonomous agents', 'workflow', 'workflows', 'automation', 'ai studio', 'operations', 'efficiency', 'back office'],
      tags: ['ai', 'automation', 'agents', 'workflow', 'saas', 'technology', 'ops', 'efficiency', 'recurring'],
      revenueLines: [
        { name: 'Workflow automation subscriptions', speed: 'fast', margin: 'high', capital: 'light', note: 'The scalable line. Price on hours saved, not on software.' },
        { name: 'Implementation engagements', speed: 'fast', margin: 'medium', capital: 'light', note: 'Fast cash and a land-and-expand wedge. Keep it capped.' },
        { name: 'Internal portfolio deployment', speed: 'fast', margin: 'n/a', capital: 'light', note: 'Cost avoided across the group plus proof for external sales.' },
        { name: 'Vertical agent products', speed: 'medium', margin: 'high', capital: 'light', note: 'Solve one workflow once, resell across an industry.' }
      ],
      position: [
        { t: 'Thriiv assists all the portfolio companies to perform better and enhance technology and systems.', src: 'brian' },
        { t: 'The wedge is time: workflows that take too long to perform are the target, and hours saved is the sales argument.', src: 'brian' },
        { t: 'Portfolio deployment is both a cost saving and the reference case for external sales.', src: 'doctrine' }
      ],
      defaultPlay: [
        'Automate the portfolio first — Umbro order processing, Anglo sourcing admin, Estia parent comms, Geronimo content ops, Scout onboarding.',
        'Price on the hours or headcount saved, not on software seats. The customer buys the outcome.',
        'Productise every workflow solved: one build, many customers, in the same vertical.',
        'Run implementation work as a wedge into subscription, never as the destination.',
        'Stay clearly distinct from CIRQ: Thriiv automates existing workflows; CIRQ originates and builds new ventures. Do not let them compete for the same deal.'
      ],
      kpis: [
        'Recurring automation revenue',
        'Hours or headcount saved per deployed workflow (the whole sales case)',
        'Workflows productised vs. bespoke — the scalability test',
        'Portfolio companies live on Thriiv systems',
        'Implementation-to-subscription conversion rate'
      ],
      risks: [
        { r: 'Overlap and internal confusion with CIRQ', m: 'A hard boundary: CIRQ builds ventures, Thriiv automates workflows. One owner per client conversation.' },
        { r: 'Bespoke builds that never productise', m: 'Every engagement must ship a reusable component; measure the productised share monthly.' },
        { r: 'Customers unable to quantify the time saved, so unable to justify the price', m: 'Baseline the hours before deployment. No baseline, no pricing argument.' },
        { r: 'Fast-moving competitive market for agent tooling', m: 'Compete on domain workflow depth, not on model capability — that is where the defensibility is.' }
      ],
      upside: [
        'Holds portfolio operating costs flat while revenue grows — this is margin expansion across every venture at once.',
        'The portfolio is a free, credible, multi-sector reference set that most AI studios cannot match.',
        'Recurring automation revenue is high-margin and asset-light — strong enterprise-value characteristics.'
      ],
      partners: ['Portfolio companies (internal first)', 'Model and platform providers', 'Systems integrators in target verticals', 'CIRQ (shared stack)'],
      unknowns: [
        'Stage: is Thriiv trading externally or internal-only today?',
        'Which portfolio workflows are live vs. planned',
        'Measured hours saved to date',
        'Team size and cost base'
      ],
      synergyIds: ['thriiv-all', 'cirq-all']
    },

    {
      id: 'kloof',
      name: 'Kloof Street Portfolio',
      tag: 'Property · Cape Town',
      geography: 'Kloof Street, Cape Town, South Africa',
      oneLiner:
        'Strategic Cape Town property assets focused on yield, capital appreciation, hospitality activation, wellness integration, and retail and education opportunities.',
      model:
        'Property held for yield and capital appreciation, with value driven up through activation — putting the right operating concepts into the space rather than simply letting it. Group ventures are candidate tenants and activators.',
      aliases: ['kloof', 'kloof street', 'property', 'cape town', 'real estate', 'yield', 'tenant', 'landlord', 'building', 'retail space', 'hospitality'],
      tags: ['property', 'south africa', 'cape town', 'yield', 'hospitality', 'wellness', 'retail', 'education', 'capital', 'asset'],
      revenueLines: [
        { name: 'Rental yield', speed: 'fast', margin: 'high', capital: 'heavy', note: 'The base. Cash from day one once tenanted.' },
        { name: 'Hospitality activation', speed: 'medium', margin: 'medium', capital: 'heavy', note: 'Lifts yield and valuation — but operator-led, not owner-operated.' },
        { name: 'Wellness integration (Rejoov)', speed: 'medium', margin: 'high', capital: 'medium', note: 'Group venture as anchor tenant: rent plus operating upside.' },
        { name: 'Retail and education lettings', speed: 'medium', margin: 'high', capital: 'light', note: 'Diversifies tenant mix and smooths risk.' },
        { name: 'Capital appreciation', speed: 'slow', margin: 'n/a', capital: 'heavy', note: 'The long game. Activation is what drives the revaluation.' }
      ],
      position: [
        { t: 'Focused on yield generation, capital appreciation, hospitality activation, wellness integration, and retail and education opportunities.', src: 'brian' },
        { t: 'Kloof Street is one of Cape Town’s strongest hospitality and lifestyle strips, which is what makes activation — rather than passive letting — the value driver.', src: 'inferred' },
        { t: 'Property is the one legitimately capital-heavy position in an otherwise asset-light portfolio; it is held for yield and appreciation, not as an operating business.', src: 'doctrine' }
      ],
      defaultPlay: [
        'Drive yield through activation — the right concept in the space is worth more than the best rent review.',
        'Use group ventures as anchor activators (Rejoov for wellness, Estia-style education, retail for Umbro or Anglo) so rent and operating upside both stay in the group.',
        'Keep operations with specialist operators; be the landlord and brand architect, not the hotelier.',
        'Never let property capital calls compete with working capital in the trading businesses.',
        'Underwrite on yield, treat capital appreciation as upside — never the other way round.'
      ],
      kpis: [
        'Net rental yield and occupancy',
        'Rent per square metre vs. Kloof Street benchmark',
        'Valuation movement and loan-to-value',
        'Share of space activated vs. passively let',
        'Debt cost and interest cover'
      ],
      risks: [
        { r: 'Capital tied up in a portfolio that prizes liquidity', m: 'Yield must service the debt without group support. Underwrite conservatively.' },
        { r: 'South African interest rate and currency exposure', m: 'Fix or hedge where economic; keep gearing moderate.' },
        { r: 'Hospitality activation drawing the group into operating a hotel', m: 'Operator agreements and revenue share. Own the asset, not the operation.' },
        { r: 'Tenant concentration, especially with group companies as tenants', m: 'Group tenants pay market rent on arm’s-length terms, or the yield signal is meaningless.' }
      ],
      upside: [
        'Cape Town lifestyle property with genuine hospitality and wellness demand.',
        'Rejoov activation captures both rent and operating margin inside the group.',
        'A bankable, collateralisable asset in a portfolio otherwise composed of contracts and IP — it is what makes debt cheap elsewhere.'
      ],
      partners: ['Hospitality operators', 'Rejoov (anchor wellness tenant)', 'Retail and F&B tenants', 'Education operators', 'SA banks and lenders'],
      unknowns: [
        'Assets held, size and current occupancy',
        'Current yield, gearing and debt terms',
        'Which activation opportunities are live vs. aspirational',
        'Zoning and licensing constraints'
      ],
      synergyIds: ['rejoov-kloof']
    }
  ],

  /* ------------------------------------------------------------------ *
   * SYNERGIES
   * ------------------------------------------------------------------ */
  synergies: [
    {
      id: 'umbro-scout',
      title: 'Umbro South Africa × Scout.Africa',
      members: ['umbro', 'scout'],
      thesis:
        'Umbro’s federation, club and academy relationships are Scout’s warm route to market. The kit conversation opens the door; the data conversation follows.',
      value: 'Cuts Scout’s customer acquisition cost, and makes Umbro’s kit proposition harder to beat on price alone.',
      action: 'Every Umbro federation or club contract should include a Scout introduction as standard practice.',
      src: 'brian'
    },
    {
      id: 'umbro-geronimo',
      title: 'Geronimo × Umbro commerce',
      members: ['geronimo', 'umbro'],
      thesis:
        'Geronimo owns the African football audience; Umbro owns product that audience wants. Putting Umbro product into the Geronimo marketplace keeps the full margin inside the group.',
      value: 'Converts media audience into owned-product commerce instead of a third-party take rate.',
      action: 'Make Umbro the anchor inventory in the Geronimo marketplace; run replica and fan product through it first.',
      src: 'brian'
    },
    {
      id: 'scout-geronimo',
      title: 'Scout.Africa × Geronimo player directory',
      members: ['scout', 'geronimo'],
      thesis:
        'Geronimo’s player directory and Scout’s scouting database are the same capture problem. Collect once, monetise twice — free in the fan product, paid in the B2B product.',
      value: 'Halves the cost of building the data moat, and deepens it faster.',
      action: 'Single data-capture pipeline feeding both products; agree data rights and consent once, for both uses.',
      src: 'doctrine'
    },
    {
      id: 'cirq-all',
      title: 'CIRQ AI systems across all ventures',
      members: ['cirq', 'umbro', 'scout', 'estia', 'geronimo', 'anglo', 'rejoov', 'kloof'],
      thesis:
        'CIRQ’s AI infrastructure is deployed across every portfolio company, so build cost is paid once and used repeatedly.',
      value: 'Holds central cost flat while revenue grows, and creates real reference cases for external CIRQ ventures.',
      action: 'Every venture names its highest-cost manual workflow; CIRQ takes the top three across the group each quarter.',
      src: 'brian'
    },
    {
      id: 'thriiv-all',
      title: 'Thriiv × the whole portfolio',
      members: ['thriiv', 'umbro', 'scout', 'estia', 'geronimo', 'anglo', 'rejoov', 'kloof'],
      thesis:
        'Thriiv assists all the portfolio companies to perform better and enhance technology and systems — automating the workflows that take too much time.',
      value: 'Margin expansion across every venture at once, plus a multi-sector proof set for selling Thriiv externally.',
      action: 'Baseline the hours spent on the top manual workflow in each venture, then automate the most expensive ones first.',
      src: 'brian'
    },
    {
      id: 'rejoov-kloof',
      title: 'Rejoov × Kloof Street hospitality and property',
      members: ['rejoov', 'kloof'],
      thesis:
        'Rejoov needs a proof site without paying for property; Kloof Street needs activation that lifts yield and valuation. Each solves the other’s problem.',
      value: 'Rejoov proves the concept at low capital cost; Kloof captures rent plus valuation uplift plus operating upside.',
      action: 'Kloof Street as Rejoov site one. Arm’s-length market rent so the yield signal stays honest.',
      src: 'brian'
    },
    {
      id: 'umbro-anglo',
      title: 'Anglo Design × licensing expansion',
      members: ['anglo', 'umbro'],
      thesis:
        'Running the Umbro licence well across 24 territories is the credential that wins Anglo the next accessories licence. Same competence, different category.',
      value: 'Turns licensing track record into a repeatable capability — and into new brand licences on a fixed platform.',
      action: 'Build one licensing credentials pack covering both businesses, and pitch it to global brands with no in-house accessories capability.',
      src: 'brian'
    },
    {
      id: 'estia-cirq',
      title: 'Estia Tuition × AI personalisation',
      members: ['estia', 'cirq'],
      thesis:
        'AI personalisation is what lets Estia deliver a tutoring-grade outcome at subscription margin instead of tutor cost.',
      value: 'Directly expands gross margin, and is the structural advantage over traditional tuition agencies.',
      action: 'Measure the AI-delivered share of learning hours monthly; it is the single clearest margin indicator in the business.',
      src: 'brian'
    },
    {
      id: 'estia-africa',
      title: 'Estia × African education markets',
      members: ['estia', 'geronimo', 'umbro'],
      thesis:
        'A UK-proven personalisation engine is portable to African markets where the group already has audience and distribution.',
      value: 'Second market for an engine whose build cost is already sunk.',
      action: 'Not now. Prove UK unit economics first — this is an option to hold, not a project to start.',
      src: 'inferred'
    },
    {
      id: 'scout-cirq',
      title: 'Scout.Africa × CIRQ',
      members: ['scout', 'cirq'],
      thesis: 'Scout is a CIRQ-class AI venture: the studio’s model and data capability is what makes the scouting product defensible.',
      value: 'Shared AI stack lowers Scout’s build cost and gives CIRQ a flagship venture at Scale stage.',
      action: 'Keep Scout on the shared CIRQ stack; resist a bespoke rebuild.',
      src: 'doctrine'
    },
    {
      id: 'umbro-cirq',
      title: 'Umbro × CIRQ / Thriiv operations',
      members: ['umbro', 'cirq', 'thriiv'],
      thesis:
        'Multi-territory teamwear is an operationally complex business — ordering, sizing, production scheduling, distribution. It is the best internal automation target in the portfolio.',
      value: 'Attacks the complexity tax directly in the venture that carries most of it.',
      action: 'Automate order-to-production first; it is the workflow with the most hours and the most errors.',
      src: 'doctrine'
    }
  ],

  /* ------------------------------------------------------------------ *
   * PLAYS — reusable patterns Brian applies
   * ------------------------------------------------------------------ */
  plays: [
    {
      id: 'pre-sell',
      title: 'Pre-sell before you build',
      when: 'Any new product, market, site or category.',
      how: [
        'Define the smallest sellable version.',
        'Take it to three named buyers before any build capital is spent.',
        'Ask for a deposit or a paid pilot, not a letter of intent.',
        'Build only what the paying customer actually bought.'
      ],
      applies: ['scout', 'estia', 'rejoov', 'thriiv', 'cirq', 'anglo'],
      tags: ['validation', 'launch', 'new product', 'market entry', 'pilot', 'build']
    },
    {
      id: 'anchor-gate',
      title: 'Win the gate, not the customer',
      when: 'Entering a market where a small number of institutions control access.',
      how: [
        'Identify the gate: federation, retail chain, MAT, hotel group, telco.',
        'Win one, on terms you can repeat.',
        'Use it as the reference that makes the next five straightforward.',
        'Price the first one for the reference value, not the margin — and write down which door it opens.'
      ],
      applies: ['umbro', 'scout', 'estia', 'anglo', 'rejoov', 'geronimo'],
      tags: ['distribution', 'partnership', 'market entry', 'federation', 'retail', 'growth']
    },
    {
      id: 'platform-multiply',
      title: 'Multiply brands over a fixed platform',
      when: 'You hold an operating platform — design, sourcing, distribution, licensing competence.',
      how: [
        'Identify the fixed cost base that a second brand would ride on.',
        'Target brands with recognition but no in-house capability in your category.',
        'Pitch retail relationships and speed to shelf, not design.',
        'Each additional licence should be near-pure contribution.'
      ],
      applies: ['anglo', 'umbro'],
      tags: ['licensing', 'margin', 'expansion', 'brand', 'scale', 'platform']
    },
    {
      id: 'recurring-convert',
      title: 'Convert one-off revenue into recurring',
      when: 'Any project, order or engagement that would otherwise end at delivery.',
      how: [
        'Attach a service, data, support or renewal layer.',
        'Offer annual-in-advance at a discount — recurring revenue and a liquidity event together.',
        'Move pricing from a deliverable to an outcome or a subscription.',
        'Measure the share of revenue that is contracted and recurring.'
      ],
      applies: ['thriiv', 'cirq', 'scout', 'estia', 'rejoov', 'umbro'],
      tags: ['revenue', 'recurring', 'pricing', 'subscription', 'valuation', 'enterprise value']
    },
    {
      id: 'internal-proof',
      title: 'Deploy internally, then sell externally',
      when: 'Building any group capability — AI, automation, data, media.',
      how: [
        'Solve the problem for a portfolio company first.',
        'Measure the saving or the gain properly, with a pre-deployment baseline.',
        'Turn it into a case study with real numbers.',
        'Sell it externally with the portfolio as the reference.'
      ],
      applies: ['cirq', 'thriiv'],
      tags: ['ai', 'automation', 'proof', 'reference', 'go to market', 'sales']
    },
    {
      id: 'partner-capital',
      title: 'Let the partner carry the capital',
      when: 'Physical expansion — sites, stores, venues, inventory.',
      how: [
        'Find the party who already owns the asset and needs your concept or brand.',
        'Structure as revenue share, management agreement, concession or licence.',
        'Keep the brand, the customer relationship and the data.',
        'Only deploy own capital after the model is proven at someone else’s cost.'
      ],
      applies: ['rejoov', 'umbro', 'anglo', 'kloof'],
      tags: ['capital', 'asset-light', 'expansion', 'retail', 'hospitality', 'sites']
    },
    {
      id: 'kill-date',
      title: 'Every bet gets a kill date',
      when: 'Committing to any unproven initiative.',
      how: [
        'Write the evidence that would prove it, before you start.',
        'Set the date by which that evidence must exist.',
        'Cap the spend to that date.',
        'On the date: scale it or stop it. No extensions on sentiment.'
      ],
      applies: ['cirq', 'thriiv', 'scout', 'estia', 'geronimo', 'rejoov'],
      tags: ['discipline', 'capital', 'risk', 'validation', 'portfolio', 'decision']
    },
    {
      id: 'liquidity-terms',
      title: 'Negotiate the terms, not just the price',
      when: 'Any supply, customer or partnership contract.',
      how: [
        'Deposits and stage payments forward.',
        'Supplier terms pushed out.',
        'Annual-in-advance offered at a discount.',
        'Never fund the customer’s working capital.'
      ],
      applies: ['umbro', 'anglo', 'scout', 'thriiv', 'estia', 'rejoov'],
      tags: ['liquidity', 'cash', 'terms', 'negotiation', 'pricing', 'finance']
    }
  ],

  /* ------------------------------------------------------------------ *
   * ESCALATION — what Hege can answer, and what needs Brian
   * ------------------------------------------------------------------ */
  escalation: [
    {
      id: 'esc-standard',
      scope: 'Restating strategy, portfolio positioning, doctrine, standard next steps',
      level: 'hege',
      note: 'Answer directly. This is settled policy, documented here.'
    },
    {
      id: 'esc-intro',
      scope: 'Routine introductions, meeting scheduling, information requests, sending credentials packs',
      level: 'hege',
      note: 'Proceed. Log it so Brian sees the flow.'
    },
    {
      id: 'esc-pricing',
      scope: 'Pricing, discounts, and any commercial terms on a live deal',
      level: 'brian',
      note: 'Brian decides. Bring him the margin impact and what the discount buys.',
      tags: ['pricing', 'discount', 'terms', 'deal', 'margin']
    },
    {
      id: 'esc-capital',
      scope: 'Any capital commitment, funding decision, or spend beyond agreed budget',
      level: 'brian',
      note: 'Brian decides. Bring the validation evidence and the liquidity impact.',
      tags: ['capital', 'funding', 'investment', 'spend', 'budget', 'raise']
    },
    {
      id: 'esc-licence',
      scope: 'Licence terms, territory, category or renewal negotiations',
      level: 'brian',
      note: 'Brian decides — these define the asset itself.',
      tags: ['licensing', 'licence', 'territory', 'renewal', 'contract']
    },
    {
      id: 'esc-partnership',
      scope: 'New partnerships, federation deals, brand licences, anchor tenants',
      level: 'brian',
      note: 'Brian decides. Hege can run discovery and prepare the brief.',
      tags: ['partnership', 'federation', 'brand', 'deal', 'tenant', 'anchor']
    },
    {
      id: 'esc-hiring',
      scope: 'Headcount and hiring',
      level: 'brian',
      note: 'Brian decides — and the prior question is always whether CIRQ or Thriiv can automate it instead.',
      tags: ['hiring', 'headcount', 'recruit', 'team', 'people']
    },
    {
      id: 'esc-public',
      scope: 'Anything public: press, brand positioning statements, investor communication',
      level: 'brian',
      note: 'Brian signs off. Nothing external goes out on assumed positions.',
      tags: ['press', 'pr', 'investor', 'public', 'media', 'announcement']
    }
  ],

  /* ------------------------------------------------------------------ *
   * DECISIONS — the precedent log.
   *
   * Deliberately empty. These are things Brian has actually decided, and none
   * have been supplied, so none are invented here. Brian logs them in Capture;
   * they persist on his device and export with the rest of the brain.
   *
   * Shape: { id, date, subject, ventureId, decision, reasoning, rule, tags[] }
   * A decision with `rule` set becomes standing doctrine, not just a precedent.
   * ------------------------------------------------------------------ */
  decisions: [],

  /* ------------------------------------------------------------------ *
   * STARTER QUESTIONS
   * ------------------------------------------------------------------ */
  starters: [
    'A retailer wants Umbro product on 90-day terms. What do we say?',
    'Should we open our own Umbro retail store in Nigeria?',
    'Which venture should get the next £100k?',
    'A global brand asked if Anglo Design would take their accessories licence. How do we respond?',
    'How does Scout.Africa get to revenue fastest?',
    'Where should Rejoov open its first site?',
    'Estia churn is rising after exam season. What is the play?',
    'Can Geronimo make money from advertising?',
    'Someone wants to hire two more people in Umbro operations. Approve?',
    'What is the fastest cash in the portfolio right now?',
    'How do Umbro and Scout.Africa work together?',
    'A hotel group wants a Rejoov spa but wants us to fund the fit-out.',
    'What would Brian say about a low-margin volume order?',
    'How do we increase portfolio gross margin?',
    'Which deals should I bring to Brian and which can I handle?'
  ]
};
