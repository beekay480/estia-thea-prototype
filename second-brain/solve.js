/*
 * solve.js — situation in, solution out.
 *
 * Ask mode answers a question. Solve mode takes a situation Brian is actually
 * facing and lays out the options, ranked by his framework, with a
 * recommendation and the moves that follow from it.
 *
 * The options are not invented per-situation. Each intent has a fixed set of
 * structural choices Brian repeatedly faces (partner-funded vs. pre-sold vs.
 * own capital; automate vs. hire; hold price vs. concede terms), built from the
 * plays and doctrine already in the knowledge base and filled in with the named
 * venture's own data. What changes per situation is which set applies, which
 * venture fills it, and what the precedent log says.
 */
(function () {
  'use strict';

  var KB = window.BRAIN;
  var E = window.ENGINE;

  var RANK = { fast: 0, medium: 1, slow: 2, light: 0, heavy: 2, high: 0, low: 2 };

  function v(id) {
    return KB.ventures.filter(function (x) { return x.id === id; })[0];
  }

  function fastestLine(ven) {
    if (!ven) return null;
    var lines = E.fastestLines(ven);
    return lines.length ? lines[0] : null;
  }

  function partnerOf(ven, fallback) {
    return ven && ven.partners && ven.partners.length ? ven.partners[0] : fallback;
  }

  /* ------------------------------------------------------------------ *
   * Option sets — the structural choices, per kind of situation
   * ------------------------------------------------------------------ */
  var OPTION_SETS = {
    expansion: function (ven, ctx) {
      var partner = partnerOf(ven, 'a partner who already owns the asset');
      return [
        {
          label: 'Partner-funded',
          approach: 'Find the party who already owns the site, inventory or footfall — ' + partner +
            ' — and structure it as a licence, revenue share or concession. They carry the capital; we keep the brand, the customer and the data.',
          cash: 'medium', capital: 'light', scale: 'high', stance: 'preferred', play: 'partner-capital',
          why: 'Clears the asset-light rule and puts no group liquidity at risk before the model is proven.'
        },
        {
          label: 'Pre-sold pilot',
          approach: 'Define the smallest sellable version, take it to three named buyers, and take a deposit before anything is built.',
          cash: 'fast', capital: 'light', scale: 'medium', stance: 'preferred', play: 'pre-sell',
          why: 'Cheapest possible way to find out if the demand is real. A deposit is validation; interest is not.'
        },
        {
          label: 'Own capital, own operation',
          approach: 'Fund the site, the stock and the payroll ourselves and run it directly.',
          cash: 'slow', capital: 'heavy', scale: 'low', stance: 'avoid',
          why: 'Capital-heavy expansion without validation. Only after the model is proven at someone else’s cost.'
        }
      ];
    },

    capital: function (ven, ctx) {
      var partner = partnerOf(ven, 'the party asking');
      var out = [
        {
          label: 'Move the capital onto the partner',
          approach: 'Restructure so whoever owns the asset funds it — ' + partner +
            ' — and we contribute the brand, the concept and the operating model against a revenue share or licence fee.',
          cash: 'medium', capital: 'light', scale: 'high', stance: 'preferred', play: 'partner-capital',
          why: 'Being asked to fund it is the moment to test how badly they want it. If the concept is worth having, the party with the asset and the footfall can carry the fit-out.'
        },
        {
          label: 'Do not deploy yet — buy the evidence instead',
          approach: 'Spend a capped amount on the smallest test that would settle the question, with a written kill date.',
          cash: 'fast', capital: 'light', scale: 'high', stance: 'preferred', play: 'kill-date',
          why: 'Validation before capital. The question is what it costs to find out, not what it costs to build.'
        },
        {
          label: 'Stage it against milestones',
          approach: 'Commit in tranches, each released only on evidence the previous tranche produced — a signed order, a measured saving, a live site.',
          cash: 'medium', capital: 'medium', scale: 'medium', stance: 'fallback', play: 'liquidity-terms',
          why: 'Keeps the option open without letting one venture draw down group liquidity in a single decision.'
        },
        {
          label: 'Commit the full amount now',
          approach: 'Deploy against the plan as presented.',
          cash: 'slow', capital: 'heavy', scale: 'low', stance: 'avoid',
          why: 'Only defensible where the evidence already exists and the window genuinely closes.'
        }
      ];
      // Where a counterparty is asking US to put the money in, the structural
      // answer leads. Where it is our own allocation question, evidence leads.
      if (!ctx.askedToFund) { var first = out.shift(); out.splice(1, 0, first); }
      return out;
    },

    revenue: function (ven, ctx) {
      var line = fastestLine(ven);
      return [
        {
          label: line ? 'Push the fastest line: ' + line.name : 'Push the fastest existing line',
          approach: line
            ? line.note + ' Take one step out of its path to cash and sell it harder this quarter.'
            : 'Rank every line available today by weeks to first invoice and remove a step from the fastest one.',
          cash: 'fast', capital: 'light', scale: 'medium', stance: 'preferred',
          why: 'Speed to revenue beats size of revenue. Early cash buys the option to do the bigger deal later on better terms.'
        },
        {
          label: 'Convert one-off revenue to recurring',
          approach: 'Attach a service, data or renewal layer to work that currently ends at delivery, and offer annual-in-advance at a discount.',
          cash: 'medium', capital: 'light', scale: 'high', stance: 'preferred', play: 'recurring-convert',
          why: 'Recurring revenue carries a multiple and the annual-in-advance is a liquidity event in the same move.'
        },
        {
          label: 'Open a new revenue line',
          approach: 'Build something not currently sold.',
          cash: 'slow', capital: 'medium', scale: 'medium', stance: 'fallback',
          why: 'Slower and more expensive than selling what already exists. Only once the existing lines are genuinely maxed.'
        }
      ];
    },

    pricing: function (ven, ctx) {
      return [
        {
          label: 'Hold price, concede on terms',
          approach: 'Keep the headline price and trade elsewhere: deposit, stage payments, annual-in-advance, shorter credit, smaller first order.',
          cash: 'fast', capital: 'light', scale: 'high', stance: 'preferred', play: 'liquidity-terms',
          why: 'Protects margin and liquidity at once. Price concessions are permanent; terms are negotiable again next season.'
        },
        {
          label: 'Discount against a named door',
          approach: 'Concede margin only where it buys a specific relationship — write down which door it opens and the date it must open by.',
          cash: 'fast', capital: 'light', scale: 'medium', stance: 'fallback', play: 'anchor-gate',
          why: 'The one legitimate reason to take a thin deal. Without the door and the date written down, it is just cheap work.'
        },
        {
          label: 'Take the volume at the offered price',
          approach: 'Accept the terms as presented to win the business.',
          cash: 'fast', capital: 'medium', scale: 'low', stance: 'avoid',
          why: 'Low-margin volume is a distraction, not a business — and extended credit funds the customer’s working capital with ours.'
        }
      ];
    },

    partnership: function (ven, ctx) {
      var partner = partnerOf(ven, 'the counterparty');
      return [
        {
          label: 'Anchor deal — win the gate',
          approach: 'Treat ' + partner + ' as the gate to the market, not as one customer. Win it on terms that can be repeated with the next five.',
          cash: 'medium', capital: 'light', scale: 'high', stance: 'preferred', play: 'anchor-gate',
          why: 'Distribution is the scarce asset. A signed gate turns a product into a business overnight.'
        },
        {
          label: 'Revenue share, no fixed commitment',
          approach: 'Structure as share of what the partnership actually produces, keeping brand, customer relationship and data on our side.',
          cash: 'medium', capital: 'light', scale: 'high', stance: 'preferred', play: 'partner-capital',
          why: 'Upside without downside exposure, and it keeps the assets that compound.'
        },
        {
          label: 'Decline it',
          approach: 'Say no cleanly and keep the bandwidth.',
          cash: 'n/a', capital: 'light', scale: 'n/a', stance: 'fallback',
          why: 'Correct whenever the deal opens no door and compounds into no other venture. Complexity without margin is a tax on everything else.'
        }
      ];
    },

    ops: function (ven, ctx) {
      return [
        {
          label: 'Automate it — Thriiv or CIRQ',
          approach: 'Baseline the hours the workflow consumes today, then put it to Thriiv as an automation candidate before any hire is approved.',
          cash: 'fast', capital: 'light', scale: 'high', stance: 'preferred', play: 'internal-proof',
          why: 'Holds central cost flat while revenue grows, and hardens the group AI product on a real problem at the same time.'
        },
        {
          label: 'Fix the process, no new system',
          approach: 'Remove the steps causing the load — standard terms, standard sizes, standard order windows — before building or buying anything.',
          cash: 'fast', capital: 'light', scale: 'medium', stance: 'preferred',
          why: 'Complexity is the tax. Often the workflow is expensive because it was never standardised, not because it lacks software.'
        },
        {
          label: 'Hire for it',
          approach: 'Add headcount to absorb the work.',
          cash: 'slow', capital: 'medium', scale: 'low', stance: 'avoid',
          why: 'Permanent cost against a problem that may be structural. Only once automation and standardisation have both been ruled out — and then write down what the role owns that cannot be automated.'
        }
      ];
    },

    risk: function (ven, ctx) {
      return [
        {
          label: 'Mitigate and continue',
          approach: 'Put the named mitigation in place, set the trigger that would change the answer, and name who watches for it.',
          cash: 'medium', capital: 'light', scale: 'high', stance: 'preferred',
          why: 'Correct where the exposure is real but bounded and the underlying opportunity still clears the framework.'
        },
        {
          label: 'Price it in',
          approach: 'Accept the exposure and charge for it — higher margin, deposit, shorter terms, or a cap on our side.',
          cash: 'fast', capital: 'light', scale: 'medium', stance: 'fallback', play: 'liquidity-terms',
          why: 'Correct where the risk is quantifiable and the counterparty will pay to place it with us.'
        },
        {
          label: 'Walk away',
          approach: 'Exit or decline, and say why in one line.',
          cash: 'n/a', capital: 'light', scale: 'n/a', stance: 'fallback', play: 'kill-date',
          why: 'Correct where the exposure could reach group liquidity. No single venture gets to put the portfolio at risk.'
        }
      ];
    },

    synergy: function (ven, ctx) {
      return [
        {
          label: 'Run it as one shared asset',
          approach: 'Name the contract, audience, data set or cost base both sides share, give it one owner across both ventures, and put a number on the value to each.',
          cash: 'medium', capital: 'light', scale: 'high', stance: 'preferred', play: 'internal-proof',
          why: 'Real synergy compounds. One deal strengthening two businesses is the whole point of holding them together.'
        },
        {
          label: 'Introduce, then leave them separate',
          approach: 'Make the introduction, keep the commercial terms at arm’s length, and judge each side on its own economics.',
          cash: 'fast', capital: 'light', scale: 'medium', stance: 'fallback',
          why: 'Captures the relationship value without entangling two operating teams.'
        },
        {
          label: 'Force the integration',
          approach: 'Build shared systems and shared targets across both ventures.',
          cash: 'slow', capital: 'medium', scale: 'low', stance: 'avoid',
          why: 'If the connection needs a paragraph of explanation it is a story, not a synergy — and the integration cost is real.'
        }
      ];
    },

    value: function (ven, ctx) {
      return [
        {
          label: 'Raise the recurring share',
          approach: 'Separate contracted recurring revenue from one-off revenue in the numbers, then move lines across deliberately.',
          cash: 'medium', capital: 'light', scale: 'high', stance: 'preferred', play: 'recurring-convert',
          why: 'Recurring, contracted, asset-light revenue is what carries a multiple. One-off revenue is worth its cash and nothing more.'
        },
        {
          label: 'Secure the owned assets',
          approach: 'Lock down what is actually owned — IP, contracts, data rights, licences with term remaining — and extend the terms that are short.',
          cash: 'slow', capital: 'light', scale: 'high', stance: 'preferred', play: 'platform-multiply',
          why: 'A buyer or a lender pays for what survives the transaction. Short licence terms discount the whole business.'
        },
        {
          label: 'Grow turnover and worry about the mix later',
          approach: 'Push volume wherever it is available.',
          cash: 'fast', capital: 'medium', scale: 'low', stance: 'avoid',
          why: 'Busy months without margin or contracts build no enterprise value.'
        }
      ];
    }
  };

  OPTION_SETS.prioritise = OPTION_SETS.capital;
  OPTION_SETS.escalate = OPTION_SETS.partnership;
  OPTION_SETS.overview = OPTION_SETS.revenue;

  /* ------------------------------------------------------------------ *
   * Precedent — what Brian has decided before
   * ------------------------------------------------------------------ */
  function precedents(situation, ventures) {
    var toks = E.tokens(situation).map(function (t) { return t.toLowerCase(); });
    var vids = ventures.map(function (x) { return x.id; });
    return (KB.decisions || []).map(function (d) {
      var score = 0;
      if (d.ventureId && vids.indexOf(d.ventureId) > -1) score += 12;
      var hay = ((d.subject || '') + ' ' + (d.decision || '') + ' ' + (d.reasoning || '') + ' ' +
        (d.tags || []).join(' ')).toLowerCase();
      toks.forEach(function (t) { if (hay.indexOf(t) > -1) score += 3; });
      return { d: d, score: score };
    }).filter(function (r) { return r.score >= 6; })
      .sort(function (a, b) { return b.score - a.score; })
      .slice(0, 3)
      .map(function (r) { return r.d; });
  }

  /* ------------------------------------------------------------------ *
   * Scoring — rank options the way Brian ranks them
   * ------------------------------------------------------------------ */
  function score(o) {
    // Cash first, then capital (liquidity), then scalability. Weighted so no
    // amount of scalability outranks a slow, capital-heavy path.
    function r(x) { return RANK[x] == null ? 1.5 : RANK[x]; }
    return r(o.cash) * 4 + r(o.capital) * 2 + r(o.scale);
  }

  function solve(situation, forcedVentureId) {
    var base = E.answer(situation);

    var ventures = base.ventures.slice();
    if (forcedVentureId) {
      var picked = v(forcedVentureId);
      if (picked) ventures = [picked].concat(ventures.filter(function (x) { return x.id !== forcedVentureId; }));
    }
    var ven = ventures[0] || null;

    var ctx = {
      q: String(situation || '').toLowerCase(),
      askedToFund: /\bfund\b|\bfunding\b|fit[- ]?out|pay for|cover the cost|foot the bill|we (?:pay|invest|put in)|our (?:capital|money)|expects? us to/.test(String(situation || '').toLowerCase())
    };

    var builder = OPTION_SETS[base.intent.id] || OPTION_SETS.revenue;
    var options = builder(ven, ctx).map(function (o) {
      var play = o.play ? KB.plays.filter(function (p) { return p.id === o.play; })[0] : null;
      return {
        label: o.label, approach: o.approach, cash: o.cash, capital: o.capital,
        scale: o.scale, stance: o.stance, why: o.why, play: play, rank: score(o)
      };
    });

    // Preferred first, then fallbacks, then what to avoid — keeping the authored
    // order inside each group, which is where the real judgement sits.
    var order = { preferred: 0, fallback: 1, avoid: 2 };
    options = options.map(function (o, i) { return { o: o, i: i }; })
      .sort(function (a, b) {
        return (order[a.o.stance] - order[b.o.stance]) || (a.i - b.i);
      })
      .map(function (x) { return x.o; });

    var recommendation = options.filter(function (o) { return o.stance === 'preferred'; })[0] || options[0];

    var moves = buildMoves(base, ven, recommendation);

    var involve = [];
    if (ven) involve = ven.partners.slice(0, 4);

    return {
      situation: situation,
      base: base,
      venture: ven,
      ventures: ventures,
      options: options,
      recommendation: recommendation,
      precedents: precedents(situation, ventures),
      moves: moves,
      involve: involve
    };
  }

  function buildMoves(base, ven, rec) {
    var now = [];
    var quarter = [];

    now.push(rec.approach);
    if (base.needsBrian) now.push('Do not commit. Prepare the one-page brief and put it to Brian.');
    if (ven) {
      now.push('Pull the figures this brief does not hold: ' + ven.unknowns.slice(0, 2).join('; ') + '.');
    } else {
      now.push('Name the venture this actually sits in before going further — the answer changes with it.');
    }
    now.push('Write the evidence that would prove this and the date it must exist by. Cap the spend to that date.');

    if (ven && ven.defaultPlay.length > 1) quarter.push(ven.defaultPlay[1]);
    if (base.synergies.length) quarter.push(base.synergies[0].action);
    quarter.push('On the kill date: scale it or stop it. No extension on sentiment.');
    if (ven) quarter.push('Review against ' + ven.name + ' KPIs: ' + ven.kpis.slice(0, 2).join('; ') + '.');

    return { now: now.slice(0, 4), quarter: quarter.slice(0, 4) };
  }

  window.SOLVE = { solve: solve, precedents: precedents };
})();
