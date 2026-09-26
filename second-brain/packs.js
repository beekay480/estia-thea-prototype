/*
 * packs.js — turns the brain into something Brian can hand to someone else.
 *
 * A pack is a generated briefing document scoped to an audience and a set of
 * ventures. The important mechanic is the internal/external split:
 *
 *   internal  — everything, including open questions, risk mitigations,
 *               decision rights and unconfirmed assumptions.
 *   external  — none of that. A partner or a lender must never receive our
 *               unknowns, our internal mitigations, or a strategic assumption
 *               Brian has not confirmed.
 *
 * The filter is enforced here rather than left to whoever is copying, because
 * the failure mode — pasting internal risk language into a partner email — is
 * exactly the kind of thing a tool like this should make impossible.
 */
(function () {
  'use strict';

  var KB = window.BRAIN;

  var AUDIENCES = [
    {
      id: 'team',
      label: 'New venture head or team member',
      blurb: 'Full internal context so someone joining can operate without re-asking. Includes decision rights and open questions.',
      scope: 'internal',
      sections: ['purpose', 'framework', 'portfolio', 'venture-full', 'doctrine', 'decisions', 'escalation', 'unknowns']
    },
    {
      id: 'chief',
      label: 'Hege / chief of staff',
      blurb: 'Everything, weighted towards acting on Brian’s behalf: what she can decide, what she must escalate, and what to chase.',
      scope: 'internal',
      sections: ['purpose', 'framework', 'escalation', 'portfolio', 'venture-full', 'doctrine', 'decisions', 'unknowns']
    },
    {
      id: 'partner',
      label: 'Partner or counterparty',
      blurb: 'What we bring and what we are looking for. Internal risks, open questions and unconfirmed assumptions are stripped out.',
      scope: 'external',
      sections: ['purpose', 'positioning', 'venture-external', 'whatwebring', 'partners', 'synergy-external']
    },
    {
      id: 'investor',
      label: 'Investor or lender',
      blurb: 'Portfolio shape and the enterprise-value logic: what is recurring, what is asset-light, what is actually owned.',
      scope: 'external',
      sections: ['purpose', 'positioning', 'portfolio', 'value-logic', 'venture-external', 'synergy-external']
    },
    {
      id: 'ai',
      label: 'An AI assistant',
      blurb: 'The complete operating context as a prompt, so any AI answers as Brian would rather than generically.',
      scope: 'internal',
      sections: ['ai-preamble', 'framework', 'doctrine', 'portfolio', 'venture-full', 'decisions', 'synergy-internal', 'ai-style']
    }
  ];

  function byId(id) {
    return AUDIENCES.filter(function (a) { return a.id === id; })[0] || AUDIENCES[0];
  }

  /* External packs never carry an unconfirmed strategic assumption. */
  function confirmed(entry) { return entry.src !== 'inferred'; }

  function line(L, s) { L.push(s); }
  function blank(L) { L.push(''); }

  var SECTIONS = {
    purpose: function (L, ctx) {
      line(L, '# ' + ctx.title);
      blank(L);
      if (ctx.purpose) { line(L, '_' + ctx.purpose + '_'); blank(L); }
      line(L, 'Prepared ' + ctx.date + ' · ' + ctx.audience.label +
        (ctx.audience.scope === 'external' ? ' · shareable' : ' · internal'));
      blank(L);
    },

    'ai-preamble': function (L, ctx) {
      line(L, '# ' + ctx.title);
      blank(L);
      line(L, 'You are answering as Brian’s second brain. Brian is a chairman, strategist and venture builder operating across African football, AI, licensing, media, education, wellness, fashion accessories and property. Answer as he would, using the framework and doctrine below.');
      blank(L);
      if (ctx.purpose) { line(L, 'Immediate context: ' + ctx.purpose); blank(L); }
    },

    framework: function (L) {
      line(L, '## Decision framework');
      blank(L);
      line(L, 'Rank every recommendation by **' + KB.owner.northStar + '** — in that order. Profit is the third question, never the first.');
      blank(L);
      line(L, '**Optimise for**');
      KB.owner.optimiseFor.forEach(function (c) { line(L, '- ' + c.k + ' — ' + c.q); });
      blank(L);
      line(L, '**Avoid**');
      KB.owner.avoid.forEach(function (a) { line(L, '- ' + a); });
      blank(L);
    },

    positioning: function (L) {
      line(L, '## Who we are');
      blank(L);
      line(L, 'A group of ' + KB.ventures.length + ' businesses operating across ' + KB.owner.markets.join(', ') +
        ', built around licensing, football, AI and property. The group is deliberately asset-light: we own brands, contracts, data and IP, and partner for inventory, property and headcount.');
      blank(L);
    },

    portfolio: function (L) {
      line(L, '## The portfolio');
      blank(L);
      KB.ventures.forEach(function (v) {
        line(L, '- **' + v.name + '** (' + v.tag + ', ' + v.geography + ') — ' + v.oneLiner);
      });
      blank(L);
    },

    'venture-full': function (L, ctx) {
      ctx.ventures.forEach(function (v) {
        line(L, '## ' + v.name);
        blank(L);
        line(L, v.oneLiner);
        blank(L);
        line(L, '**Model.** ' + v.model);
        blank(L);
        line(L, '**Position**');
        v.position.forEach(function (p) {
          line(L, '- ' + p.t + (p.src === 'inferred' ? ' _(assumption — unconfirmed)_' : ''));
        });
        blank(L);
        line(L, '**Revenue lines** (speed to cash / margin / capital)');
        window.ENGINE.fastestLines(v).forEach(function (r) {
          line(L, '- ' + r.name + ' — ' + r.speed + ' / ' + r.margin + ' / ' + r.capital + '. ' + r.note);
        });
        blank(L);
        line(L, '**Default play**');
        v.defaultPlay.forEach(function (p, i) { line(L, (i + 1) + '. ' + p); });
        blank(L);
        line(L, '**Risks**');
        v.risks.forEach(function (r) { line(L, '- ' + r.r + ' — mitigation: ' + r.m); });
        blank(L);
        line(L, '**Track**');
        v.kpis.forEach(function (k) { line(L, '- ' + k); });
        blank(L);
      });
    },

    'venture-external': function (L, ctx) {
      ctx.ventures.forEach(function (v) {
        line(L, '## ' + v.name);
        blank(L);
        line(L, v.oneLiner);
        blank(L);
        line(L, '**Model.** ' + v.model);
        blank(L);
        line(L, '**Position**');
        v.position.filter(confirmed).forEach(function (p) { line(L, '- ' + p.t); });
        blank(L);
        line(L, '**What the business sells**');
        window.ENGINE.fastestLines(v).forEach(function (r) { line(L, '- ' + r.name); });
        blank(L);
        line(L, '**Where the upside is**');
        v.upside.forEach(function (u) { line(L, '- ' + u); });
        blank(L);
      });
    },

    whatwebring: function (L, ctx) {
      line(L, '## What we bring');
      blank(L);
      var seen = {};
      ctx.ventures.forEach(function (v) {
        v.upside.forEach(function (u) { if (!seen[u]) { seen[u] = 1; line(L, '- ' + u); } });
      });
      if (!Object.keys(seen).length) {
        KB.ventures.forEach(function (v) { line(L, '- ' + v.name + ': ' + v.oneLiner); });
      }
      blank(L);
      line(L, '## What we are looking for');
      blank(L);
      line(L, 'Partners who control distribution, property, footfall or brand equity we cannot buy — and who need what we operate. We structure as licence, revenue share or concession: the partner carries the capital, we carry the brand, the customer relationship and the data.');
      blank(L);
    },

    partners: function (L, ctx) {
      var seen = {};
      ctx.ventures.forEach(function (v) { v.partners.forEach(function (p) { seen[p] = 1; }); });
      var list = Object.keys(seen);
      if (!list.length) return;
      line(L, '## Who we work with');
      blank(L);
      list.forEach(function (p) { line(L, '- ' + p); });
      blank(L);
    },

    'value-logic': function (L) {
      line(L, '## How value is built here');
      blank(L);
      ['recurring-over-one-off', 'asset-light', 'brand-owns-nothing', 'leverage-test'].forEach(function (id) {
        var d = KB.doctrine.filter(function (x) { return x.id === id; })[0];
        if (d) { line(L, '**' + d.title + '.** ' + d.rule); blank(L); }
      });
      line(L, 'In practice that means the group is weighted towards subscriptions, licences, royalties and memberships rather than one-off project revenue, and towards owning IP, contracts and data rather than inventory, buildings and payroll.');
      blank(L);
    },

    doctrine: function (L, ctx) {
      line(L, '## Standing doctrine');
      blank(L);
      KB.doctrine.forEach(function (d) {
        if (ctx.audience.scope === 'external' && !confirmed(d)) return;
        line(L, '**' + d.title + '.** ' + d.rule);
        line(L, d.detail);
        blank(L);
      });
    },

    decisions: function (L, ctx) {
      var ds = KB.decisions || [];
      if (ctx.ventures.length) {
        var ids = ctx.ventures.map(function (v) { return v.id; });
        var scoped = ds.filter(function (d) { return !d.ventureId || ids.indexOf(d.ventureId) > -1; });
        if (scoped.length) ds = scoped;
      }
      line(L, '## Decisions already taken');
      blank(L);
      if (!ds.length) {
        line(L, '_No decisions logged yet. Log them in Capture as they are made — precedent is what stops the same question being re-argued._');
        blank(L);
        return;
      }
      ds.slice(0, 12).forEach(function (d) {
        line(L, '**' + d.date + ' — ' + d.subject + '**');
        line(L, d.decision);
        if (d.reasoning) line(L, '_Why:_ ' + d.reasoning);
        if (d.rule) line(L, '_Standing rule set:_ ' + d.rule);
        blank(L);
      });
    },

    'synergy-internal': function (L, ctx) { synergy(L, ctx, false); },
    'synergy-external': function (L, ctx) { synergy(L, ctx, true); },

    escalation: function (L) {
      line(L, '## Decision rights');
      blank(L);
      line(L, '**Can be decided without Brian**');
      KB.escalation.filter(function (e) { return e.level === 'hege'; })
        .forEach(function (e) { line(L, '- ' + e.scope + ' — ' + e.note); });
      blank(L);
      line(L, '**Brian decides**');
      KB.escalation.filter(function (e) { return e.level === 'brian'; })
        .forEach(function (e) { line(L, '- ' + e.scope + ' — ' + e.note); });
      blank(L);
    },

    unknowns: function (L, ctx) {
      var vs = ctx.ventures.length ? ctx.ventures : KB.ventures;
      line(L, '## Open questions — not held in this brief');
      blank(L);
      line(L, 'No financial figures are held anywhere in the second brain. Pull these before any external conversation:');
      blank(L);
      vs.forEach(function (v) {
        line(L, '**' + v.name + '**');
        v.unknowns.forEach(function (u) { line(L, '- ' + u); });
        blank(L);
      });
    },

    'ai-style': function (L) {
      line(L, '## How to answer');
      blank(L);
      line(L, 'Executive-level, commercially grounded, structured and concise, action-oriented, financially aware. Where relevant include revenue implications, liquidity impact, scalability assessment, risks and upside, competitive positioning and partnership opportunities.');
      blank(L);
      line(L, 'Do not invent financial figures. Where a number is needed and not supplied above, say what to pull and from whom. Where the context above does not cover something, say so rather than producing a plausible answer.');
      blank(L);
    }
  };

  function synergy(L, ctx, external) {
    var list = KB.synergies;
    if (ctx.ventures.length) {
      var ids = ctx.ventures.map(function (v) { return v.id; });
      var scoped = list.filter(function (s) {
        return s.members.some(function (m) { return ids.indexOf(m) > -1; });
      });
      if (scoped.length) list = scoped;
    }
    if (external) list = list.filter(confirmed);
    if (!list.length) return;
    line(L, '## How the businesses reinforce each other');
    blank(L);
    list.forEach(function (s) {
      line(L, '**' + s.title + '.** ' + s.thesis);
      line(L, '_Value:_ ' + s.value);
      if (!external) line(L, '_Do:_ ' + s.action);
      blank(L);
    });
  }

  function build(opts) {
    var audience = byId(opts.audienceId);
    var ventures = (opts.ventureIds || []).map(function (id) {
      return KB.ventures.filter(function (v) { return v.id === id; })[0];
    }).filter(Boolean);

    var ctx = {
      audience: audience,
      ventures: ventures,
      purpose: (opts.purpose || '').trim(),
      date: window.STORE ? window.STORE.today() : KB.meta.updated,
      title: (opts.title || '').trim() ||
        (ventures.length === 1 ? ventures[0].name + ' — briefing' : 'Portfolio briefing')
    };

    var L = [];
    audience.sections.forEach(function (name) {
      var fn = SECTIONS[name];
      if (fn) fn(L, ctx);
    });

    if (audience.scope === 'internal') {
      line(L, '---');
      line(L, '_Internal. Generated from Brian’s Second Brain on ' + ctx.date +
        '. Contains open questions and internal risk positions — not for circulation outside the group._');
    } else {
      line(L, '---');
      line(L, '_Generated from Brian’s Second Brain on ' + ctx.date +
        '. Internal risk positions, open questions and unconfirmed assumptions have been excluded._');
    }

    // Collapse runs of blank lines the section builders may have doubled up.
    var text = L.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
    return { text: text, audience: audience, ctx: ctx };
  }

  window.PACKS = { audiences: AUDIENCES, build: build };
})();
