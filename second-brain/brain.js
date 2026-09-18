/*
 * brain.js — retrieval + answer composition for Brian's Second Brain.
 *
 * Design rule: the engine never invents content. It matches the question to
 * entries in knowledge.js, then frames them in Brian's answer structure. If
 * nothing matches well, it says so and hands over the Claude prompt instead of
 * guessing. That honesty is the point — Hege has to be able to trust it.
 */
(function () {
  'use strict';

  var KB = window.BRAIN;

  /* ---------------------------------------------------------------- *
   * Text utilities
   * ---------------------------------------------------------------- */
  var STOP = ('a an and are as at be but by can could do does for from had has have how i if in into is it its like of on or our should so than that the their then there these they this to was we were what when where which who why will with would you your us am are been about').split(' ');
  var STOPSET = {};
  STOP.forEach(function (w) { STOPSET[w] = 1; });

  function norm(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9£$%\s.\-\/]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function tokens(s) {
    // Hyphens and slashes split (low-margin -> low, margin). Currency symbols are
    // stripped so "£100k" tokenises as "100k" and still hits capital keywords.
    var raw = norm(s).replace(/[-\/]/g, ' ').split(' ');
    var out = [];
    raw.forEach(function (w) {
      w = w.replace(/^[£$%]+/, '').replace(/\.$/, '');
      if (w.length > 2 && !STOPSET[w] && out.indexOf(w) === -1) out.push(w);
    });
    return out;
  }

  var MONEY_RE = /[£$€]\s?\d|\b\d+\s?(k|m|bn|000)\b|\bmillion\b|\bthousand\b/i;

  // crude but effective singular/plural + suffix folding
  function stem(w) {
    return w
      .replace(/ies$/, 'y')
      .replace(/(ships|ments|tions|sions)$/, function (m) { return m.slice(0, -1); })
      .replace(/([^s])s$/, '$1');
  }

  function stemSet(list) {
    var out = {};
    list.forEach(function (w) { out[stem(w)] = 1; });
    return out;
  }

  /* ---------------------------------------------------------------- *
   * Intents — each one changes the angle of the answer
   * ---------------------------------------------------------------- */
  var INTENTS = [
    {
      id: 'prioritise',
      label: 'Prioritisation',
      kw: ['priorit', 'focus', 'rank', 'which venture', 'where should', 'next', 'first', 'most important', 'allocate', 'choose', 'pick', 'best use', 'biggest', 'allocat'],
      angle: 'Rank it against cash generation first, then liquidity, then profitability.',
      doctrine: ['north-star', 'speed-to-revenue', 'leverage-test']
    },
    {
      id: 'capital',
      label: 'Capital / investment',
      kw: ['invest', 'capital', 'fund', 'funding', 'raise', 'spend', 'budget', 'cost', 'money', 'buy', 'acquisition', 'acquire', 'afford', 'cash injection', 'fit-out', 'fit out', 'underwrite'],
      angle: 'Capital only moves after validation, and never at the expense of group liquidity.',
      doctrine: ['validate-before-capital', 'asset-light', 'cash-discipline']
    },
    {
      id: 'revenue',
      label: 'Revenue / monetisation',
      kw: ['revenue', 'monetis', 'monetiz', 'earn', 'income', 'sell', 'sales', 'turnover', 'cash', 'invoice', 'make money', 'commercial', 'business model', 'arr', 'mrr', 'churn', 'retention', 'subscri', 'advertis'],
      angle: 'Shortest credible path to an invoice, structured as recurring revenue wherever the customer will accept it.',
      doctrine: ['speed-to-revenue', 'recurring-over-one-off', 'north-star']
    },
    {
      id: 'pricing',
      label: 'Pricing / terms',
      kw: ['price', 'pricing', 'discount', 'margin', 'terms', 'payment', 'credit', 'days', 'cheap', 'rate card', 'quote', 'negotiat', 'gross margin', '90-day', '90 day'],
      angle: 'Protect margin and protect liquidity. A discount must buy a named door, on a named date.',
      doctrine: ['no-low-margin', 'cash-discipline', 'recurring-over-one-off']
    },
    {
      id: 'partnership',
      label: 'Partnership / deal',
      kw: ['partner', 'partnership', 'deal', 'joint venture', 'jv', 'collaborat', 'federation', 'sponsor', 'licen', 'brand owner', 'tenant', 'distributor', 'agreement', 'contract', 'introduc'],
      angle: 'Judge it on the door it opens and whether it compounds across more than one venture.',
      doctrine: ['distribution-first', 'leverage-test', 'brand-owns-nothing']
    },
    {
      id: 'expansion',
      label: 'Market entry / expansion',
      kw: ['expand', 'expansion', 'launch', 'open', 'new market', 'enter', 'territory', 'store', 'site', 'roll out', 'rollout', 'scale up', 'country', 'growth', 'first site', 'new site'],
      angle: 'Asset-light first. Someone else carries the property, the inventory and the payroll until the model is proven.',
      doctrine: ['asset-light', 'validate-before-capital', 'distribution-first']
    },
    {
      id: 'risk',
      label: 'Risk',
      kw: ['risk', 'danger', 'exposure', 'downside', 'worry', 'concern', 'threat', 'fail', 'wrong', 'problem', 'competitor', 'competition', 'protect'],
      angle: 'Name the exposure, size it against liquidity, then decide whether it is priced or mitigated.',
      doctrine: ['cash-discipline', 'complexity-tax', 'validate-before-capital']
    },
    {
      id: 'ops',
      label: 'Operations / hiring',
      kw: ['hire', 'hiring', 'headcount', 'recruit', 'team', 'staff', 'people', 'operation', 'process', 'admin', 'workflow', 'efficien', 'automat', 'system', 'manual', 'headcount'],
      angle: 'Automate before you hire. Complexity in one venture is a tax on all of them.',
      doctrine: ['ai-leverage', 'complexity-tax', 'asset-light']
    },
    {
      id: 'synergy',
      label: 'Portfolio synergy',
      kw: ['synerg', 'together', 'across', 'portfolio', 'combine', 'connect', 'link', 'both', 'cross', 'ecosystem', 'work with each other'],
      angle: 'Real synergy is a shared contract, audience, data set or cost base. Anything else is a story.',
      doctrine: ['leverage-test', 'distribution-first']
    },
    {
      id: 'escalate',
      label: 'Decision rights',
      kw: ['should i', 'can i', 'do i need', 'ask brian', 'approve', 'sign off', 'signoff', 'authority', 'permission', 'decide', 'my call', 'escalate'],
      angle: 'Settled policy you can restate. Anything touching price, capital, licence, partnership, headcount or the public record goes to Brian.',
      doctrine: ['north-star']
    },
    {
      id: 'value',
      label: 'Enterprise value',
      kw: ['valuation', 'enterprise value', 'exit', 'sell the business', 'multiple', 'worth', 'equity', 'investor', 'due diligence', 'long term'],
      angle: 'Recurring, contracted, asset-light revenue is what carries a multiple. One-off revenue is worth its cash and nothing more.',
      doctrine: ['recurring-over-one-off', 'asset-light', 'leverage-test']
    },
    {
      id: 'overview',
      label: 'Briefing',
      kw: ['what is', 'tell me about', 'explain', 'overview', 'brief', 'background', 'summary', 'describe', 'who are', 'status'],
      angle: 'Straight briefing: the model, how it makes money, and where the leverage sits.',
      doctrine: ['north-star']
    }
  ];

  /* ---------------------------------------------------------------- *
   * Matching
   * ---------------------------------------------------------------- */
  // Words that appear inside venture names but identify no venture on their own.
  // Without this, "portfolio gross margin" matches Kloof Street PORTFOLIO, and
  // any question mentioning Africa matches Scout.AFRICA.
  var GENERIC_NAME_WORDS = { portfolio: 1, street: 1, ventures: 1, venture: 1, design: 1, africa: 1, south: 1, group: 1, com: 1, tuition: 1 };

  function blobFor(entity, extra) {
    var parts = [entity.name || entity.title || '', (entity.aliases || []).join(' '), (entity.tags || []).join(' ')];
    if (extra) parts.push(extra);
    return norm(parts.join(' '));
  }

  function scoreTokens(qTokens, entity, opts) {
    var score = 0;

    // Only SINGLE-WORD aliases earn identifying weight. A multi-word alias such as
    // "retail space" must match as a whole phrase, or every retail question would
    // pull in the property portfolio.
    var singles = (entity.aliases || []).filter(function (a) { return a.indexOf(' ') === -1; });
    var nameWords = tokens(entity.name || entity.title || '').filter(function (w) {
      return !GENERIC_NAME_WORDS[w];
    });
    var aliasStems = stemSet(tokens(singles.join(' ')).concat(nameWords));
    var weakStems = stemSet(tokens((entity.name || entity.title || '')).filter(function (w) {
      return GENERIC_NAME_WORDS[w];
    }));
    var tagStems = stemSet(tokens((entity.tags || []).join(' ')));
    var bodyStems = stemSet(tokens(opts.body || ''));

    qTokens.forEach(function (raw) {
      var t = stem(raw);
      if (aliasStems[t]) score += 10;
      else if (tagStems[t]) score += 5;
      else if (weakStems[t]) score += 2;
      else if (bodyStems[t]) score += 1;
    });

    // Whole-phrase alias hit (e.g. "kloof street", "anglo design", "retail space")
    (entity.aliases || []).forEach(function (a) {
      if (a.indexOf(' ') > -1 && opts.q.indexOf(a) > -1) score += 14;
    });
    if (entity.name && opts.q.indexOf(norm(entity.name)) > -1) score += 16;
    return score;
  }

  function matchVentures(q, qTokens) {
    return KB.ventures
      .map(function (v) {
        var body = [v.oneLiner, v.model, (v.revenueLines || []).map(function (r) { return r.name + ' ' + r.note; }).join(' '),
          (v.position || []).map(function (p) { return p.t; }).join(' '),
          (v.defaultPlay || []).join(' '), (v.partners || []).join(' '),
          (v.risks || []).map(function (r) { return r.r; }).join(' ')].join(' ');
        return { item: v, score: scoreTokens(qTokens, v, { q: q, body: body }) };
      })
      .filter(function (r) { return r.score > 0; })
      .sort(function (a, b) { return b.score - a.score; });
  }

  function matchGeneric(list, q, qTokens, bodyFn) {
    return list
      .map(function (x) { return { item: x, score: scoreTokens(qTokens, x, { q: q, body: bodyFn(x) }) }; })
      .filter(function (r) { return r.score > 0; })
      .sort(function (a, b) { return b.score - a.score; });
  }

  function kwHit(k, t) {
    if (t.indexOf(k) === 0) return true;          // licen -> licence / licensing
    if (stem(t) === stem(k)) return true;
    if (k.length >= 4 && t.indexOf(k) > -1) return true; // 100k inside 100k, margin inside gross-margin
    return false;
  }

  function detectIntents(q, qTokens, rawQ) {
    var qn = ' ' + q + ' ';
    var money = MONEY_RE.test(rawQ || q);
    var scored = INTENTS.map(function (intent) {
      var s = 0;
      intent.kw.forEach(function (k) {
        if (k.indexOf(' ') > -1) { if (qn.indexOf(k) > -1) s += 8; }
        else { qTokens.forEach(function (t) { if (kwHit(k, t)) s += 5; }); }
      });
      // A number with a currency or magnitude attached is a capital question,
      // whatever else it looks like.
      if (money && intent.id === 'capital') s += 10;
      // 'overview' is the fallback voice, so it must never outrank a real intent.
      if (intent.id === 'overview') s = Math.min(s, 4);
      return { intent: intent, score: s };
    }).filter(function (r) { return r.score > 0; }).sort(function (a, b) { return b.score - a.score; });
    return scored;
  }

  function findEscalation(q, qTokens) {
    var hits = KB.escalation.filter(function (e) {
      if (!e.tags) return false;
      return e.tags.some(function (t) {
        if (t.indexOf(' ') > -1) return q.indexOf(t) > -1;
        return qTokens.some(function (w) { return stem(w) === stem(t); });
      });
    });
    return hits;
  }

  /* ---------------------------------------------------------------- *
   * Answer composition
   * ---------------------------------------------------------------- */
  var SPEED_ORDER = { fast: 0, medium: 1, slow: 2 };
  var MARGIN_ORDER = { high: 0, medium: 1, low: 2, 'n/a': 3 };

  // Rank 0 is a legitimate value here, so never fall back with `||`.
  function rank(map, key) {
    return map[key] == null ? 9 : map[key];
  }

  function fastestLines(v) {
    return (v.revenueLines || []).slice().sort(function (a, b) {
      return (rank(SPEED_ORDER, a.speed) - rank(SPEED_ORDER, b.speed)) ||
        (rank(MARGIN_ORDER, a.margin) - rank(MARGIN_ORDER, b.margin));
    });
  }

  function answer(question) {
    var q = norm(question);
    var qTokens = tokens(question);

    if (!qTokens.length) {
      return { empty: true, question: question };
    }

    var vHits = matchVentures(q, qTokens);
    // A score of 10+ means the question actually named the venture (alias, name or
    // multi-word hit). Anything below that is incidental body-text overlap, and
    // dragging three unrelated ventures into the answer makes it useless.
    var NAMED = 10;
    var named = vHits.filter(function (h) { return h.score >= NAMED; });
    if (named.length) {
      var top = named[0].score;
      vHits = named.filter(function (h) { return h.score >= top * 0.5; }).slice(0, 3);
    } else {
      vHits = [];
    }
    var portfolioWide = vHits.length === 0;
    var intents = detectIntents(q, qTokens, question);
    var primaryIntent = intents.length ? intents[0].intent : INTENTS[INTENTS.length - 1];

    var docHits = matchGeneric(KB.doctrine, q, qTokens, function (d) { return d.rule + ' ' + d.detail + ' ' + d.title; });
    var playHits = matchGeneric(KB.plays, q, qTokens, function (p) { return p.when + ' ' + p.how.join(' '); });
    var synHits = matchGeneric(KB.synergies, q, qTokens, function (s) { return s.thesis + ' ' + s.value + ' ' + s.action + ' ' + s.members.join(' '); });

    // Doctrine attached to the intent always counts, even without a keyword hit.
    var docById = {};
    KB.doctrine.forEach(function (d) { docById[d.id] = d; });
    var doctrine = [];
    (primaryIntent.doctrine || []).forEach(function (id) {
      if (docById[id]) doctrine.push(docById[id]);
    });
    docHits.forEach(function (h) {
      if (doctrine.indexOf(h.item) === -1 && doctrine.length < 5) doctrine.push(h.item);
    });

    var ventures = vHits.slice(0, 3).map(function (h) { return h.item; });
    // Synergy questions pull in the ventures named in the matched synergy.
    if (primaryIntent.id === 'synergy' && synHits.length) {
      synHits[0].item.members.forEach(function (id) {
        var v = KB.ventures.filter(function (x) { return x.id === id; })[0];
        if (v && ventures.indexOf(v) === -1 && ventures.length < 4) ventures.push(v);
      });
    }

    var plays = [];
    (playHits || []).forEach(function (h) {
      var applies = !ventures.length || h.item.applies.some(function (id) {
        return ventures.some(function (v) { return v.id === id; });
      });
      if (applies && plays.length < 2) plays.push(h.item);
    });
    // If no play matched on keywords, offer the one that fits the intent + venture.
    if (!plays.length) {
      var intentPlayMap = {
        expansion: 'partner-capital', capital: 'pre-sell', revenue: 'recurring-convert',
        partnership: 'anchor-gate', ops: 'internal-proof', pricing: 'liquidity-terms',
        risk: 'kill-date', prioritise: 'kill-date', value: 'recurring-convert'
      };
      var pid = intentPlayMap[primaryIntent.id];
      if (pid) {
        var p = KB.plays.filter(function (x) { return x.id === pid; })[0];
        if (p) plays.push(p);
      }
    }

    var synergies = synHits.slice(0, 2).map(function (h) { return h.item; });
    if (!synergies.length && ventures.length) {
      var ids = {};
      ventures.forEach(function (v) { (v.synergyIds || []).forEach(function (s) { ids[s] = 1; }); });
      KB.synergies.forEach(function (s) {
        if (ids[s.id] && synergies.length < 2) synergies.push(s);
      });
    }

    var escalations = findEscalation(q, qTokens);
    if (!escalations.length) {
      var intentEsc = {
        pricing: 'esc-pricing', capital: 'esc-capital', partnership: 'esc-partnership',
        ops: 'esc-hiring', expansion: 'esc-capital'
      }[primaryIntent.id];
      if (!intentEsc && primaryIntent.id === 'prioritise' && MONEY_RE.test(question)) intentEsc = 'esc-capital';
      if (intentEsc) {
        escalations = KB.escalation.filter(function (e) { return e.id === intentEsc; });
      }
    }
    var needsBrian = escalations.some(function (e) { return e.level === 'brian'; });

    // Actions
    var actions = buildActions(primaryIntent, ventures, plays, escalations);

    // Confidence: how well grounded is this answer?
    // Confidence reflects coverage in the knowledge base, never how confident the
    // phrasing sounds. No venture named and no doctrine/play/synergy keyword hit
    // means the base has nothing on this — say so rather than dress it up.
    var topScore = vHits.length ? vHits[0].score : 0;
    var kbHits = docHits.length + playHits.length + synHits.length;
    var confidence;
    if (topScore >= NAMED && kbHits >= 1) confidence = 'high';
    else if (topScore >= NAMED || kbHits >= 2) confidence = 'medium';
    else if (kbHits === 1) confidence = 'low';
    else confidence = 'none';

    var unknowns = [];
    ventures.forEach(function (v) {
      (v.unknowns || []).forEach(function (u) { if (unknowns.indexOf(u) === -1) unknowns.push(u); });
    });

    // Portfolio-wide cash question: rank the actual revenue lines across every
    // venture rather than answering in generalities.
    var portfolioLines = null;
    if (portfolioWide && ['revenue', 'prioritise', 'capital', 'value'].indexOf(primaryIntent.id) > -1) {
      portfolioLines = [];
      KB.ventures.forEach(function (v) {
        v.revenueLines.forEach(function (r) {
          if (r.speed === 'fast' && (r.margin === 'high' || r.margin === 'medium') && r.capital === 'light') {
            portfolioLines.push({ venture: v.name, line: r });
          }
        });
      });
      portfolioLines.sort(function (a, b) {
        return rank(MARGIN_ORDER, a.line.margin) - rank(MARGIN_ORDER, b.line.margin);
      });
    }

    return {
      question: question,
      intent: primaryIntent,
      portfolioWide: portfolioWide,
      portfolioLines: portfolioLines,
      otherIntents: intents.slice(1, 3).map(function (i) { return i.intent; }),
      ventures: ventures,
      doctrine: doctrine.slice(0, 4),
      plays: plays,
      synergies: synergies,
      escalations: escalations,
      needsBrian: needsBrian,
      actions: actions,
      unknowns: unknowns.slice(0, 6),
      confidence: confidence,
      thin: confidence === 'low' || confidence === 'none',
      uncovered: confidence === 'none'
    };
  }

  function buildActions(intent, ventures, plays, escalations) {
    var out = [];
    var v = ventures[0];

    var byIntent = {
      prioritise: [
        'Rank the options on weeks-to-first-invoice, not on size of the prize.',
        'Kill or park anything with no paying evidence by its stated date.',
        'Check the top-ranked option compounds into at least one other venture.'
      ],
      capital: [
        'Establish what has actually been paid by a customer so far — orders, not interest.',
        'Size the smallest paid pilot that would settle the question, and cap spend to it.',
        'Model the liquidity impact on the group, not just on the venture.'
      ],
      revenue: [
        'List every revenue line available today and sort by weeks to first invoice.',
        'Take the fastest line and remove one step from its path to cash.',
        'Restructure at least one one-off line as a subscription, licence or renewal.'
      ],
      pricing: [
        'Calculate the gross margin at the proposed price before replying to anything.',
        'If a discount is on the table, write down the door it buys and the date it must open.',
        'Counter on terms — deposit, stage payments, annual-in-advance — before conceding on price.'
      ],
      partnership: [
        'Name what the partner controls that we cannot buy: distribution, rights, footfall, brand.',
        'Structure it so we keep the brand, the customer relationship and the data.',
        'Check whether the deal strengthens a second venture as well as the first.'
      ],
      expansion: [
        'Find the partner who already owns the asset and needs our brand or concept.',
        'Structure as licence, revenue share or concession before considering own capital.',
        'Set the evidence and the date that would justify moving from partner-funded to owned.'
      ],
      risk: [
        'Size the exposure in cash and against group liquidity, not in adjectives.',
        'Decide explicitly: mitigate, price it in, or walk away.',
        'Set the trigger that would change the answer, and who is watching for it.'
      ],
      ops: [
        'Baseline the hours the workflow currently consumes — no baseline, no case.',
        'Put it to Thriiv or CIRQ as an automation candidate before approving any hire.',
        'If the hire still stands, write down what the role owns that cannot be automated.'
      ],
      synergy: [
        'Name the shared asset: contract, audience, data set or cost base. If there is none, drop it.',
        'Assign one owner across both ventures — shared initiatives without an owner do not happen.',
        'Put a number on the value to each side before committing either team.'
      ],
      escalate: [
        'Check the decision-rights list below before replying to anyone.',
        'If it is Brian’s call, send him the one-page brief rather than the question.',
        'If it is yours, act and log it so the flow stays visible.'
      ],
      value: [
        'Separate contracted recurring revenue from one-off revenue in the numbers.',
        'Push the recurring share up — it is what carries a multiple.',
        'Check what is actually owned: IP, contracts, data, licences with term remaining.'
      ],
      overview: [
        'Read the venture card below for the model and the revenue lines.',
        'Check the open questions — those are the gaps before any external conversation.',
        'Confirm anything marked as an assumption with Brian before repeating it outside.'
      ]
    };

    (byIntent[intent.id] || byIntent.overview).forEach(function (a) { out.push(a); });

    if (v && v.defaultPlay && v.defaultPlay.length) {
      out.push(v.name + ' default: ' + v.defaultPlay[0]);
    }
    if (escalations.some(function (e) { return e.level === 'brian'; })) {
      out.push('Do not commit — this sits with Brian. Prepare the brief, then put it to him.');
    }
    return out.slice(0, 5);
  }

  /* ---------------------------------------------------------------- *
   * Decision filter — score an opportunity against Brian's criteria
   * ---------------------------------------------------------------- */
  function runFilter(scores) {
    // scores: array of 0..2 matching KB.owner.optimiseFor order
    var total = scores.reduce(function (a, b) { return a + b; }, 0);
    var max = scores.length * 2;
    var pct = Math.round((total / max) * 100);
    var speed = scores[0];
    var capital = scores[1];

    var verdict, line;
    if (speed === 0 && capital === 0) {
      verdict = 'PASS';
      line = 'Slow to revenue and capital-hungry. This is precisely what the framework exists to decline.';
    } else if (pct >= 70) {
      verdict = 'GO';
      line = 'Clears the framework. Move on it — and set the kill date before you start.';
    } else if (pct >= 45) {
      verdict = 'SHAPE';
      line = 'The idea is live but the structure is wrong. Restructure it asset-light, pre-sell it, then bring it back.';
    } else {
      verdict = 'PASS';
      line = 'It does not clear the bar. Say no cleanly and keep the bandwidth for something that does.';
    }

    var weak = [];
    KB.owner.optimiseFor.forEach(function (c, i) {
      if (scores[i] === 0) weak.push(c.k);
    });
    return { verdict: verdict, line: line, pct: pct, weak: weak };
  }

  /* ---------------------------------------------------------------- *
   * Claude prompt export — for anything the local base cannot answer
   * ---------------------------------------------------------------- */
  function buildPrompt(question, res) {
    var L = [];
    L.push('You are answering as Brian’s second brain. Brian is a chairman, strategist and venture builder operating across African football, AI, licensing, media, education, wellness, fashion accessories and property.');
    L.push('');
    L.push('DECISION FRAMEWORK — rank every recommendation by: ' + KB.owner.northStar + '.');
    L.push('Optimise for: ' + KB.owner.optimiseFor.map(function (c) { return c.k; }).join('; ') + '.');
    L.push('Avoid: ' + KB.owner.avoid.join('; ') + '.');
    L.push('');
    L.push('STANDING DOCTRINE:');
    KB.doctrine.forEach(function (d) { L.push('- ' + d.title + ': ' + d.rule); });
    L.push('');
    L.push('PORTFOLIO:');
    KB.ventures.forEach(function (v) {
      L.push('- ' + v.name + ' (' + v.tag + ', ' + v.geography + '): ' + v.oneLiner);
    });
    L.push('');
    if (res && res.ventures && res.ventures.length) {
      L.push('MOST RELEVANT VENTURE DETAIL:');
      res.ventures.forEach(function (v) {
        L.push('');
        L.push('### ' + v.name);
        L.push('Model: ' + v.model);
        L.push('Revenue lines: ' + v.revenueLines.map(function (r) {
          return r.name + ' (speed: ' + r.speed + ', margin: ' + r.margin + ', capital: ' + r.capital + ')';
        }).join('; '));
        L.push('Default play: ' + v.defaultPlay.join(' | '));
        L.push('Key risks: ' + v.risks.map(function (r) { return r.r; }).join('; '));
        L.push('Open questions (unverified): ' + v.unknowns.join('; '));
      });
      L.push('');
    }
    if (res && res.synergies && res.synergies.length) {
      L.push('RELEVANT SYNERGIES:');
      res.synergies.forEach(function (s) { L.push('- ' + s.title + ': ' + s.thesis); });
      L.push('');
    }
    L.push('RESPONSE STYLE: executive-level, commercially grounded, structured and concise, action-oriented, financially aware. Always include revenue implications, liquidity impact, scalability assessment, risks and upside, competitive positioning and partnership opportunities where relevant.');
    L.push('Do not invent financial figures. Where a number is needed and not supplied, say what to pull and from whom.');
    L.push('');
    L.push('QUESTION FROM HEGE: ' + question);
    return L.join('\n');
  }

  window.ENGINE = {
    answer: answer,
    fastestLines: fastestLines,
    runFilter: runFilter,
    buildPrompt: buildPrompt,
    intents: INTENTS,
    tokens: tokens
  };
})();
