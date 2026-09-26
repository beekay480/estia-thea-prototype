/*
 * ui.js — render layer for Brian's Second Brain.
 * All content comes from knowledge.js via window.ENGINE. Nothing is authored here.
 */
(function () {
  'use strict';

  var KB = window.BRAIN;
  var E = window.ENGINE;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var els = {};
  var lastResult = null;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function toast(msg) {
    var t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2200);
  }

  function srcBadge(src) {
    if (src === 'brian') return '<span class="badge green">Brian’s stated position</span>';
    if (src === 'doctrine') return '<span class="badge accent">Follows from Brian’s rules</span>';
    return '<span class="badge gold">Assumption — confirm with Brian</span>';
  }

  /* ---------------------------------------------------------------- *
   * Answer rendering
   * ---------------------------------------------------------------- */
  function renderAnswer(res) {
    lastResult = res;
    var out = [];

    if (res.empty) {
      els.answer.innerHTML = '<div class="block"><p class="kv">Type a question above.</p></div>';
      return;
    }

    /* --- headline --- */
    var confBadge = res.confidence === 'high'
      ? '<span class="badge green">Well grounded</span>'
      : res.confidence === 'medium'
        ? '<span class="badge gold">Partly grounded</span>'
        : res.confidence === 'low'
          ? '<span class="badge gold">Thin — general framework only</span>'
          : '<span class="badge red">Not covered in the brief</span>';

    var vNames = res.ventures.map(function (v) { return v.name; });
    var headline = res.uncovered
      ? 'Nothing in Brian’s brief covers this.'
      : res.ventures.length
        ? 'Reading this as a ' + res.intent.label.toLowerCase() + ' question about ' + vNames.join(' and ') + '.'
        : 'Reading this as a ' + res.intent.label.toLowerCase() + ' question across the portfolio — no single venture named.';

    out.push(
      '<div class="block">' +
      '<div class="headline">' + esc(headline) + '</div>' +
      '<p class="angle">' + esc(res.intent.angle) + '</p>' +
      '<div class="meta-row">' + confBadge +
      (res.needsBrian
        ? '<span class="badge red">Brian’s decision</span>'
        : '<span class="badge neutral">Hege can act</span>') +
      res.otherIntents.map(function (i) {
        return '<span class="badge neutral">also: ' + esc(i.label.toLowerCase()) + '</span>';
      }).join('') +
      '</div>' +
      (res.uncovered
        ? '<p class="angle" style="margin-top:14px"><strong>Do not treat what follows as Brian’s view.</strong> The knowledge base holds nothing on this subject, so all it can offer is the standing decision framework. Use “Copy full context prompt” and put it to Claude, or ask Brian directly.</p>'
        : res.thin
          ? '<p class="angle" style="margin-top:14px"><strong>Thin coverage.</strong> The brief has little on this specifically, so what follows is the general framework rather than a settled position. Confirm it before repeating it outside.</p>'
          : '') +
      '</div>'
    );

    /* --- position / doctrine --- */
    if (res.doctrine.length) {
      out.push('<div class="block"><h3>Brian’s position</h3>' +
        res.doctrine.map(function (d) {
          return '<div class="rule"><strong>' + esc(d.title) + '</strong>' +
            '<p>' + esc(d.rule) + '</p>' +
            '<p style="margin-top:6px">' + esc(d.detail) + '</p>' +
            '<div class="src">' + srcBadge(d.src) + '</div></div>';
        }).join('') + '</div>');
    }

    /* --- what he'd do (venture default play) --- */
    res.ventures.forEach(function (v) {
      out.push('<div class="block"><h3>' + esc(v.name) + ' — what he’d do</h3>' +
        '<div class="list">' +
        v.defaultPlay.map(function (p, i) {
          return '<div class="list-item"><span class="n">' + (i + 1) + '</span><span>' + esc(p) + '</span></div>';
        }).join('') +
        '</div>' +
        '<h3 style="margin-top:20px">Revenue lines, fastest to cash first</h3>' +
        revTable(v) +
        '</div>');
    });

    /* --- portfolio-wide cash ranking --- */
    if (res.portfolioLines && res.portfolioLines.length) {
      out.push('<div class="block"><h3>Fastest cash across the portfolio</h3>' +
        '<p class="kv" style="margin-bottom:14px">Every revenue line in the brief that is fast to invoice, light on capital and not margin-dilutive — ranked by margin. This is where Brian looks first.</p>' +
        '<div class="tablewrap"><table class="rev"><thead><tr><th>Venture</th><th>Revenue line</th><th>Margin</th></tr></thead><tbody>' +
        res.portfolioLines.map(function (x) {
          return '<tr><td class="name">' + esc(x.venture) + '</td>' +
            '<td><div class="name">' + esc(x.line.name) + '</div><div class="note">' + esc(x.line.note) + '</div></td>' +
            '<td><span class="dot ' + esc(x.line.margin) + '"></span>' + esc(x.line.margin) + '</td></tr>';
        }).join('') + '</tbody></table></div></div>');
    }

    /* --- portfolio roster when nothing specific was named --- */
    if (res.portfolioWide && !res.portfolioLines && !res.uncovered && res.intent.id === 'overview') {
      out.push('<div class="block"><h3>The portfolio</h3><div class="list">' +
        KB.ventures.map(function (v) {
          return '<div class="list-item"><span class="n">•</span><span><b>' + esc(v.name) + '</b> — ' + esc(v.oneLiner) + '</span></div>';
        }).join('') + '</div><p class="kv" style="margin-top:12px">Open the Ventures tab for the full card on any of these.</p></div>');
    }

    /* --- play --- */
    if (res.plays.length) {
      out.push('<div class="block"><h3>Play to run</h3>' +
        res.plays.map(function (p) {
          return '<div class="rule"><strong>' + esc(p.title) + '</strong>' +
            '<p>Use when: ' + esc(p.when) + '</p>' +
            '<div class="list" style="margin-top:10px">' +
            p.how.map(function (h, i) {
              return '<div class="list-item"><span class="n">' + (i + 1) + '</span><span>' + esc(h) + '</span></div>';
            }).join('') + '</div></div>';
        }).join('') + '</div>');
    }

    /* --- risks & upside --- */
    if (res.ventures.length) {
      out.push('<div class="two">' + res.ventures.slice(0, 2).map(function (v) {
        return '<div class="block"><h3>' + esc(v.name) + ' — risk &amp; upside</h3>' +
          v.risks.slice(0, 3).map(function (r) {
            return '<div class="risk"><strong>' + esc(r.r) + '</strong><span>Mitigation: ' + esc(r.m) + '</span></div>';
          }).join('') +
          '<h3 style="margin-top:18px">Upside</h3><div class="list">' +
          v.upside.map(function (u) {
            return '<div class="list-item tick"><span class="n">↑</span><span>' + esc(u) + '</span></div>';
          }).join('') + '</div></div>';
      }).join('') + '</div>');
    }

    /* --- synergies --- */
    if (res.synergies.length) {
      out.push('<div class="block"><h3>Portfolio leverage</h3>' +
        res.synergies.map(function (s) {
          return '<div class="syn"><h4>' + esc(s.title) + '</h4>' +
            '<p>' + esc(s.thesis) + '</p>' +
            '<p><b>Value:</b> ' + esc(s.value) + '</p>' +
            '<div class="do">Do: ' + esc(s.action) + '</div></div>';
        }).join('') + '</div>');
    }

    /* --- actions --- */
    out.push('<div class="block"><h3>Next actions</h3><div class="list">' +
      res.actions.map(function (a, i) {
        return '<div class="list-item"><span class="n">' + (i + 1) + '</span><span>' + esc(a) + '</span></div>';
      }).join('') + '</div></div>');

    /* --- decision rights --- */
    var escs = res.escalations.length ? res.escalations : [KB.escalation[0]];
    out.push('<div class="block"><h3>Who decides</h3><div class="list">' +
      escs.map(function (e) {
        var isB = e.level === 'brian';
        return '<div class="list-item ' + (isB ? 'warn' : 'tick') + '">' +
          '<span class="n">' + (isB ? 'B' : 'H') + '</span><span><b>' + esc(e.scope) + '</b><br>' +
          esc(e.note) + '</span></div>';
      }).join('') + '</div></div>');

    /* --- unknowns --- */
    if (res.unknowns.length) {
      out.push('<div class="block"><h3>What this brief does not know</h3>' +
        '<p class="kv" style="margin-bottom:12px">No financial figures have been loaded into the knowledge base. Pull these before any external conversation:</p>' +
        '<div class="list">' +
        res.unknowns.map(function (u) {
          return '<div class="list-item"><span class="n">?</span><span>' + esc(u) + '</span></div>';
        }).join('') + '</div></div>');
    }

    /* --- export --- */
    out.push('<div class="block"><h3>Take it further</h3>' +
      '<div class="ask-row">' +
      '<button class="btn ghost sm" id="copyAnswer">Copy this answer</button>' +
      '<button class="btn ghost sm" id="copyPrompt">Copy full context prompt for Claude</button>' +
      '<button class="btn ghost sm" id="copyBrief">Copy one-page brief for Brian</button>' +
      '</div>' +
      '<p class="kv" style="margin-top:12px">The context prompt carries Brian’s whole framework and the relevant venture detail. Paste it into Claude for anything this brief cannot settle on its own.</p>' +
      '</div>');

    els.answer.innerHTML = out.join('');
    $('#copyAnswer').onclick = function () { copy(plainAnswer(res), 'Answer copied'); };
    $('#copyPrompt').onclick = function () { copy(E.buildPrompt(res.question, res), 'Context prompt copied'); };
    $('#copyBrief').onclick = function () { copy(briefFor(res), 'Brief copied'); };
    els.answer.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function revTable(v) {
    var lines = E.fastestLines(v);
    return '<div class="tablewrap"><table class="rev"><thead><tr>' +
      '<th>Line</th><th>Speed to cash</th><th>Margin</th><th>Capital</th></tr></thead><tbody>' +
      lines.map(function (r) {
        return '<tr><td><div class="name">' + esc(r.name) + '</div><div class="note">' + esc(r.note) + '</div></td>' +
          '<td><span class="dot ' + esc(r.speed) + '"></span>' + esc(r.speed) + '</td>' +
          '<td><span class="dot ' + esc(String(r.margin).replace('/', '')) + '"></span>' + esc(r.margin) + '</td>' +
          '<td><span class="dot ' + esc(r.capital) + '"></span>' + esc(r.capital) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function plainAnswer(res) {
    var L = ['Q: ' + res.question, ''];
    L.push('READ: ' + res.intent.label + ' — ' + res.intent.angle);
    L.push('Decision rights: ' + (res.needsBrian ? 'Brian decides' : 'Hege can act'));
    L.push('');
    if (res.doctrine.length) {
      L.push("BRIAN'S POSITION");
      res.doctrine.forEach(function (d) { L.push('- ' + d.title + ': ' + d.rule); });
      L.push('');
    }
    res.ventures.forEach(function (v) {
      L.push(v.name.toUpperCase() + ' — DEFAULT PLAY');
      v.defaultPlay.forEach(function (p, i) { L.push('  ' + (i + 1) + '. ' + p); });
      var fast = v.revenueLines.filter(function (r) { return r.speed === 'fast'; })
        .map(function (r) { return r.name; }).join(', ');
      L.push('  Fastest revenue lines: ' + (fast || 'none rated fast'));
      L.push('');
    });
    if (res.synergies.length) {
      L.push('PORTFOLIO LEVERAGE');
      res.synergies.forEach(function (s) { L.push('- ' + s.title + ': ' + s.action); });
      L.push('');
    }
    L.push('NEXT ACTIONS');
    res.actions.forEach(function (a, i) { L.push('  ' + (i + 1) + '. ' + a); });
    if (res.unknowns.length) {
      L.push('');
      L.push('NOT KNOWN — PULL BEFORE ACTING');
      res.unknowns.forEach(function (u) { L.push('- ' + u); });
    }
    L.push('');
    L.push('Source: Brian’s Second Brain (' + KB.meta.version + ', updated ' + KB.meta.updated + '). No financial figures held.');
    return L.join('\n');
  }

  function briefFor(res) {
    var v = res.ventures[0];
    var L = [];
    L.push('BRIEF FOR BRIAN');
    L.push('Subject: ' + res.question);
    L.push('Venture: ' + (v ? v.name : 'Portfolio-wide'));
    L.push('Type: ' + res.intent.label);
    L.push('');
    L.push('1. THE ASK');
    L.push('   [one line: what is being decided]');
    L.push('');
    L.push('2. WHY IT FITS THE FRAMEWORK');
    res.doctrine.slice(0, 2).forEach(function (d) { L.push('   - ' + d.title + ': ' + d.rule); });
    L.push('');
    L.push('3. CASH / LIQUIDITY IMPACT');
    L.push('   Cash in: [        ]   Cash out: [        ]   First invoice: [   weeks]');
    L.push('');
    L.push('4. RISK');
    if (v) v.risks.slice(0, 2).forEach(function (r) { L.push('   - ' + r.r); });
    L.push('');
    L.push('5. WHAT WE DO NOT KNOW YET');
    res.unknowns.slice(0, 4).forEach(function (u) { L.push('   - ' + u); });
    L.push('');
    L.push('6. RECOMMENDATION');
    L.push('   ' + (res.actions[0] || ''));
    return L.join('\n');
  }

  function copy(text, msg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(msg); }, function () { fallbackCopy(text, msg); });
    } else fallbackCopy(text, msg);
  }

  function fallbackCopy(text, msg) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast(msg); } catch (e) { toast('Copy failed — select the text manually'); }
    ta.remove();
  }

  /* ---------------------------------------------------------------- *
   * Ventures tab
   * ---------------------------------------------------------------- */
  function renderVentures() {
    els.ventures.innerHTML =
      '<p class="kv" style="margin:18px 0 14px">Nine ventures. Tap one for the full card: model, revenue lines ranked by speed to cash, default play, risks, partners and open questions.</p>' +
      '<div class="grid">' + KB.ventures.map(function (v) {
        return '<button class="vcard" data-v="' + esc(v.id) + '">' +
          '<h4>' + esc(v.name) + '</h4><div class="tag">' + esc(v.tag) + '</div>' +
          '<p>' + esc(v.oneLiner) + '</p></button>';
      }).join('') + '</div><div id="vdetail"></div>';

    Array.prototype.forEach.call(els.ventures.querySelectorAll('[data-v]'), function (b) {
      b.onclick = function () { renderVentureDetail(b.getAttribute('data-v')); };
    });
  }

  function renderVentureDetail(id) {
    var v = KB.ventures.filter(function (x) { return x.id === id; })[0];
    if (!v) return;
    var syn = KB.synergies.filter(function (s) { return (v.synergyIds || []).indexOf(s.id) > -1; });
    var host = $('#vdetail');
    host.innerHTML = '<div class="detail">' +
      '<div class="block">' +
      '<div class="headline">' + esc(v.name) + '</div>' +
      '<p class="angle">' + esc(v.oneLiner) + '</p>' +
      '<div class="meta-row"><span class="badge neutral">' + esc(v.tag) + '</span>' +
      '<span class="badge neutral">' + esc(v.geography) + '</span></div>' +
      '<p class="kv" style="margin-top:16px"><b>Model.</b> ' + esc(v.model) + '</p>' +
      '</div>' +

      '<div class="block"><h3>Position</h3>' + v.position.map(function (p) {
        return '<div class="rule"><p>' + esc(p.t) + '</p><div class="src">' + srcBadge(p.src) + '</div></div>';
      }).join('') + '</div>' +

      '<div class="block"><h3>Revenue lines</h3>' + revTable(v) + '</div>' +

      '<div class="block"><h3>Default play</h3><div class="list">' +
      v.defaultPlay.map(function (p, i) {
        return '<div class="list-item"><span class="n">' + (i + 1) + '</span><span>' + esc(p) + '</span></div>';
      }).join('') + '</div></div>' +

      '<div class="two">' +
      '<div class="block"><h3>Risks</h3>' + v.risks.map(function (r) {
        return '<div class="risk"><strong>' + esc(r.r) + '</strong><span>Mitigation: ' + esc(r.m) + '</span></div>';
      }).join('') + '</div>' +
      '<div class="block"><h3>Upside</h3><div class="list">' + v.upside.map(function (u) {
        return '<div class="list-item tick"><span class="n">↑</span><span>' + esc(u) + '</span></div>';
      }).join('') + '</div>' +
      '<h3 style="margin-top:18px">Track these</h3><div class="list">' + v.kpis.map(function (k) {
        return '<div class="list-item"><span class="n">•</span><span>' + esc(k) + '</span></div>';
      }).join('') + '</div></div>' +
      '</div>' +

      '<div class="block"><h3>Partner targets</h3><div class="starters">' +
      v.partners.map(function (p) { return '<span class="chip">' + esc(p) + '</span>'; }).join('') +
      '</div></div>' +

      (syn.length ? '<div class="block"><h3>Portfolio leverage</h3>' + syn.map(function (s) {
        return '<div class="syn"><h4>' + esc(s.title) + '</h4><p>' + esc(s.thesis) + '</p>' +
          '<div class="do">Do: ' + esc(s.action) + '</div></div>';
      }).join('') + '</div>' : '') +

      '<div class="block"><h3>Open questions — not known</h3>' +
      '<p class="kv" style="margin-bottom:12px">No figures are held for this venture. Pull these before quoting anything externally:</p>' +
      '<div class="list">' + v.unknowns.map(function (u) {
        return '<div class="list-item"><span class="n">?</span><span>' + esc(u) + '</span></div>';
      }).join('') + '</div></div>' +
      '</div>';
    host.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---------------------------------------------------------------- *
   * Doctrine tab
   * ---------------------------------------------------------------- */
  function renderDoctrine() {
    els.doctrine.innerHTML =
      '<div class="detail">' +
      '<div class="block">' +
      '<div class="headline">' + esc(KB.owner.northStar) + '</div>' +
      '<p class="angle">Every recommendation in this brief is ranked in that order. Profit is the third question, never the first.</p>' +
      '<div class="two" style="margin-top:18px">' +
      '<div><h3>Optimise for</h3><div class="list">' + KB.owner.optimiseFor.map(function (c) {
        return '<div class="list-item tick"><span class="n">✓</span><span><b>' + esc(c.k) + '</b><br><span style="color:var(--muted)">' + esc(c.q) + '</span></span></div>';
      }).join('') + '</div></div>' +
      '<div><h3>Avoid</h3><div class="list">' + KB.owner.avoid.map(function (a) {
        return '<div class="list-item warn"><span class="n">✕</span><span>' + esc(a) + '</span></div>';
      }).join('') + '</div>' +
      '<h3 style="margin-top:18px">Lenses he thinks through</h3><div class="starters">' +
      KB.owner.lenses.map(function (l) { return '<span class="chip">' + esc(l) + '</span>'; }).join('') +
      '</div></div>' +
      '</div></div>' +

      '<div class="block"><h3>Standing doctrine</h3>' + KB.doctrine.map(function (d) {
        return '<div class="rule"><strong>' + esc(d.title) + '</strong><p>' + esc(d.rule) + '</p>' +
          '<p style="margin-top:6px">' + esc(d.detail) + '</p>' +
          '<div class="src">' + srcBadge(d.src) + '</div></div>';
      }).join('') + '</div>' +

      '<div class="block"><h3>Reusable plays</h3>' + KB.plays.map(function (p) {
        return '<div class="rule"><strong>' + esc(p.title) + '</strong><p>Use when: ' + esc(p.when) + '</p>' +
          '<div class="list" style="margin-top:10px">' + p.how.map(function (h, i) {
            return '<div class="list-item"><span class="n">' + (i + 1) + '</span><span>' + esc(h) + '</span></div>';
          }).join('') + '</div></div>';
      }).join('') + '</div>' +

      '<div class="block"><h3>Portfolio synergy map</h3>' + KB.synergies.map(function (s) {
        return '<div class="syn"><h4>' + esc(s.title) + '</h4><p>' + esc(s.thesis) + '</p>' +
          '<p><b>Value:</b> ' + esc(s.value) + '</p>' +
          '<div class="do">Do: ' + esc(s.action) + '</div>' +
          '<div style="margin-top:8px">' + srcBadge(s.src) + '</div></div>';
      }).join('') + '</div>' +

      '<div class="block"><h3>Decision rights — Hege or Brian</h3><div class="list">' +
      KB.escalation.map(function (e) {
        var isB = e.level === 'brian';
        return '<div class="list-item ' + (isB ? 'warn' : 'tick') + '"><span class="n">' + (isB ? 'B' : 'H') + '</span>' +
          '<span><b>' + esc(e.scope) + '</b><br>' + esc(e.note) + '</span></div>';
      }).join('') + '</div></div>' +
      '</div>';
  }

  /* ---------------------------------------------------------------- *
   * Decision filter tab
   * ---------------------------------------------------------------- */
  var filterScores = KB.owner.optimiseFor.map(function () { return 1; });

  function renderFilter(host) {
    host = host || els.filter;
    host.innerHTML =
      '<div class="detail">' +
      '<div class="block">' +
      '<div class="headline">Run an opportunity through Brian’s filter</div>' +
      '<p class="angle">Score the opportunity honestly on each criterion. The verdict applies Brian’s ranking, not yours. Use it before you put anything in front of him.</p>' +
      '<div id="crits">' + KB.owner.optimiseFor.map(function (c, i) {
        return '<div class="crit"><h4>' + esc(c.k) + '</h4><p>' + esc(c.q) + '</p>' +
          '<div class="seg" data-i="' + i + '">' +
          ['Weak', 'Average', 'Strong'].map(function (lab, s) {
            return '<button data-s="' + s + '" aria-pressed="' + (filterScores[i] === s) + '">' + lab + '</button>';
          }).join('') + '</div></div>';
      }).join('') + '</div>' +
      '<div class="ask-row" style="margin-top:18px">' +
      '<button class="btn" id="runFilter">Get the verdict</button>' +
      '<button class="btn ghost" id="resetFilter">Reset</button>' +
      '</div></div>' +
      '<div id="verdictOut"></div></div>';

    Array.prototype.forEach.call(host.querySelectorAll('.seg'), function (seg) {
      var i = parseInt(seg.getAttribute('data-i'), 10);
      Array.prototype.forEach.call(seg.querySelectorAll('button'), function (b) {
        b.onclick = function () {
          filterScores[i] = parseInt(b.getAttribute('data-s'), 10);
          Array.prototype.forEach.call(seg.querySelectorAll('button'), function (x) {
            x.setAttribute('aria-pressed', String(x === b));
          });
        };
      });
    });

    $('#runFilter').onclick = function () {
      var r = E.runFilter(filterScores);
      $('#verdictOut').innerHTML = '<div class="block"><div class="verdict">' +
        '<div class="v ' + r.verdict + '">' + r.verdict + '</div>' +
        '<p>' + esc(r.line) + '</p>' +
        '<div class="meta-row" style="justify-content:center"><span class="badge neutral">' + r.pct + '% against the framework</span></div>' +
        '</div>' +
        (r.weak.length
          ? '<h3 style="margin-top:20px">Where it fails</h3><div class="list">' + r.weak.map(function (w) {
            return '<div class="list-item warn"><span class="n">✕</span><span>' + esc(w) + '</span></div>';
          }).join('') + '</div>' +
          '<p class="kv" style="margin-top:14px">Fix these before it goes to Brian. In most cases the fix is structural: pre-sell it, licence it, or get a partner to carry the capital.</p>'
          : '<p class="kv" style="margin-top:14px">Nothing scores weak. Set the kill date and the evidence that would prove it, then move.</p>') +
        '</div>';
      $('#verdictOut').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };
    $('#resetFilter').onclick = function () {
      filterScores = KB.owner.optimiseFor.map(function () { return 1; });
      renderFilter(host);
    };
  }

  /* ---------------------------------------------------------------- *
   * Tabs + boot
   * ---------------------------------------------------------------- */
  var TABS = ['ask', 'solve', 'packs', 'ventures', 'doctrine', 'capture'];
  var current = 'ask';

  function showTab(name) {
    current = name;
    TABS.forEach(function (t) {
      if (els[t]) els[t].hidden = t !== name;
      var btn = $('#tab-' + t);
      if (btn) btn.setAttribute('aria-selected', String(t === name));
    });
    if (name === 'ventures' && !els.ventures.innerHTML) renderVentures();
    if (name === 'doctrine' && !els.doctrine.innerHTML) renderDoctrine();
    if (name === 'solve' && !els.solve.innerHTML) window.UI2.renderSolve(els.solve);
    if (name === 'packs' && !els.packs.innerHTML) window.UI2.renderPacks(els.packs);
    // Capture always re-renders: it lists data the last action may have changed.
    if (name === 'capture') window.UI2.renderCapture(els.capture);
  }

  /* Anything written to the store changes what these panels should show, so
     drop their cached markup and let showTab rebuild them on next view. */
  function invalidate() {
    ['ventures', 'doctrine', 'packs', 'solve'].forEach(function (t) {
      if (els[t]) els[t].innerHTML = '';
    });
    var u = $('#updated');
    if (u) u.textContent = 'Updated ' + KB.meta.updated;
    if (TABS.indexOf(current) > -1) showTab(current);
  }

  function ask(text) {
    var q = (text != null ? text : els.q.value).trim();
    if (!q) { els.q.focus(); return; }
    els.q.value = q;
    showTab('ask');
    renderAnswer(E.answer(q));
    try { localStorage.setItem('brain.lastQ', q); } catch (e) { /* private mode */ }
  }

  function boot() {
    els.q = $('#q');
    els.answer = $('#answer');
    els.ask = $('#panel-ask');
    els.solve = $('#panel-solve');
    els.packs = $('#panel-packs');
    els.ventures = $('#panel-ventures');
    els.doctrine = $('#panel-doctrine');
    els.capture = $('#panel-capture');

    $('#askBtn').onclick = function () { ask(); };
    els.q.addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') ask();
    });

    $('#starters').innerHTML = KB.starters.map(function (s) {
      return '<button class="chip" type="button">' + esc(s) + '</button>';
    }).join('');
    Array.prototype.forEach.call($('#starters').querySelectorAll('button'), function (b) {
      b.onclick = function () { ask(b.textContent); };
    });

    TABS.forEach(function (t) {
      var btn = $('#tab-' + t);
      if (btn) btn.onclick = function () { showTab(t); };
    });

    $('#updated').textContent = 'Updated ' + KB.meta.updated;
    showTab('ask');

    try {
      var last = localStorage.getItem('brain.lastQ');
      if (last) els.q.value = last;
    } catch (e) { /* private mode */ }
  }

  window.UI = {
    esc: esc,
    toast: toast,
    copy: copy,
    srcBadge: srcBadge,
    revTable: revTable,
    renderFilter: renderFilter,
    showTab: showTab,
    invalidate: invalidate,
    ask: ask
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
