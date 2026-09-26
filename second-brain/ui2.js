/*
 * ui2.js — the panels that make this a tool Brian uses, rather than one that is
 * only queried: Solve (situation in, options out), Context packs (brain out,
 * shareable), and Capture (brain in).
 */
(function () {
  'use strict';

  var KB = window.BRAIN;
  var U = window.UI;
  var esc = U.esc;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function opts(list, selected, blankLabel) {
    var out = blankLabel ? '<option value="">' + esc(blankLabel) + '</option>' : '';
    return out + list.map(function (o) {
      return '<option value="' + esc(o.v) + '"' + (o.v === selected ? ' selected' : '') + '>' + esc(o.l) + '</option>';
    }).join('');
  }

  function ventureOptions() {
    return KB.ventures.map(function (v) { return { v: v.id, l: v.name }; });
  }

  function lines(text) {
    return String(text || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
  }
  function csv(text) {
    return String(text || '').split(',').map(function (l) { return l.trim(); }).filter(Boolean);
  }
  function download(name, text, type) {
    try {
      var blob = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      U.toast('Downloaded ' + name);
    } catch (e) {
      U.toast('Download blocked — use Copy instead');
    }
  }

  /* ================================================================== *
   * SOLVE
   * ================================================================== */
  function renderSolve(host) {
    host.innerHTML =
      '<div class="ask-card">' +
      '<div class="ask-label">The situation</div>' +
      '<textarea id="sit" placeholder="e.g. A hotel group in Cape Town wants a Rejoov spa in their property but expects us to fund the fit-out. They have footfall we cannot buy. What do we do?"></textarea>' +
      '<div class="form-row" style="margin-top:12px">' +
      '<label class="fld"><span>Venture (optional — otherwise worked out from the text)</span>' +
      '<select id="sitVenture">' + opts(ventureOptions(), '', 'Work it out from the situation') + '</select></label>' +
      '<button class="btn" id="solveBtn">Work it through</button>' +
      '</div>' +
      '<div class="starters" id="sitStarters"></div>' +
      '</div>' +
      '<div id="solveOut"></div>' +
      '<div class="block" style="margin-top:20px"><h3>Score it against the framework</h3>' +
      '<p class="kv" style="margin-bottom:6px">Faster sanity check when you already know the shape of the opportunity.</p>' +
      '<div id="filterHost"></div></div>';

    var SITS = [
      'A hotel group wants a Rejoov spa but expects us to fund the fit-out.',
      'A retailer will take double the Umbro volume if we drop price 15% and give 90-day terms.',
      'A global brand has offered Anglo Design their accessories licence for Europe.',
      'Scout.Africa has three federations interested but none will sign before next season.',
      'Umbro operations wants two more people to handle order processing.',
      'Estia subscribers are cancelling the week after exams finish.'
    ];
    $('#sitStarters').innerHTML = SITS.map(function (t) {
      return '<button class="chip" type="button">' + esc(t) + '</button>';
    }).join('');
    $$('#sitStarters button').forEach(function (b) {
      b.onclick = function () { $('#sit').value = b.textContent; runSolve(); };
    });

    $('#solveBtn').onclick = runSolve;
    $('#sit').addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') runSolve();
    });

    U.renderFilter($('#filterHost'));
  }

  function runSolve() {
    var text = $('#sit').value.trim();
    if (!text) { $('#sit').focus(); return; }
    var res = window.SOLVE.solve(text, $('#sitVenture').value || null);
    var b = res.base;
    var out = [];

    out.push('<div class="block">' +
      '<div class="headline">' + esc(diagnosis(res)) + '</div>' +
      '<p class="angle">' + esc(b.intent.angle) + '</p>' +
      '<div class="meta-row">' +
      (b.needsBrian ? '<span class="badge red">Brian’s decision</span>' : '<span class="badge neutral">Can be actioned without Brian</span>') +
      (res.venture ? '<span class="badge accent">' + esc(res.venture.name) + '</span>' : '<span class="badge gold">No venture named</span>') +
      '<span class="badge neutral">' + esc(b.intent.label) + '</span>' +
      '</div>' +
      (b.uncovered
        ? '<p class="angle" style="margin-top:14px"><strong>The brain holds nothing on this subject.</strong> The options below are the standing structural choices, not a position Brian has taken. Log the decision in Capture once it is made.</p>'
        : '') +
      '</div>');

    /* Options */
    out.push('<div class="block"><h3>The options</h3>' +
      '<p class="kv" style="margin-bottom:14px">Ranked by cash generation, then capital exposure, then scalability — in that order.</p>' +
      res.options.map(function (o) { return optionCard(o); }).join('') +
      '</div>');

    /* Recommendation */
    var r = res.recommendation;
    out.push('<div class="block accent-block"><h3>Recommendation</h3>' +
      '<div class="headline" style="font-size:18px">' + esc(r.label) + '</div>' +
      '<p class="angle">' + esc(r.why) + '</p>' +
      (r.play ? '<div class="do" style="margin-top:14px"><b>Play:</b> ' + esc(r.play.title) + ' — ' +
        esc(r.play.how[0]) + '</div>' : '') +
      '</div>');

    /* Precedent */
    if (res.precedents.length) {
      out.push('<div class="block"><h3>Precedent — what was decided before</h3>' +
        res.precedents.map(function (d) {
          return '<div class="rule"><strong>' + esc(d.date) + ' — ' + esc(d.subject) + '</strong>' +
            '<p>' + esc(d.decision) + '</p>' +
            (d.reasoning ? '<p style="margin-top:6px">Why: ' + esc(d.reasoning) + '</p>' : '') +
            (d.rule ? '<div class="do" style="margin-top:8px">Standing rule: ' + esc(d.rule) + '</div>' : '') +
            '</div>';
        }).join('') + '</div>');
    }

    /* Risks from the venture */
    if (res.venture) {
      out.push('<div class="block"><h3>Risks to price in</h3>' +
        res.venture.risks.slice(0, 3).map(function (x) {
          return '<div class="risk"><strong>' + esc(x.r) + '</strong><span>Mitigation: ' + esc(x.m) + '</span></div>';
        }).join('') + '</div>');
    }

    /* Moves */
    out.push('<div class="two">' +
      '<div class="block"><h3>This week</h3><div class="list">' +
      res.moves.now.map(function (m, i) {
        return '<div class="list-item"><span class="n">' + (i + 1) + '</span><span>' + esc(m) + '</span></div>';
      }).join('') + '</div></div>' +
      '<div class="block"><h3>This quarter</h3><div class="list">' +
      res.moves.quarter.map(function (m, i) {
        return '<div class="list-item"><span class="n">' + (i + 1) + '</span><span>' + esc(m) + '</span></div>';
      }).join('') + '</div></div>' +
      '</div>');

    /* Who to involve */
    if (res.involve.length) {
      out.push('<div class="block"><h3>Who to involve</h3><div class="starters">' +
        res.involve.map(function (p) { return '<span class="chip">' + esc(p) + '</span>'; }).join('') +
        '</div></div>');
    }

    out.push('<div class="block"><h3>Take it further</h3><div class="ask-row">' +
      '<button class="btn ghost sm" id="copySolve">Copy the solution</button>' +
      '<button class="btn ghost sm" id="logSolve">Log this as a decision</button>' +
      '<button class="btn ghost sm" id="packSolve">Build a context pack from it</button>' +
      '</div></div>');

    $('#solveOut').innerHTML = out.join('');
    $('#copySolve').onclick = function () { U.copy(solveText(res), 'Solution copied'); };
    $('#logSolve').onclick = function () {
      U.showTab('capture');
      setTimeout(function () {
        var subj = $('#decSubject'), dec = $('#decDecision'), ven = $('#decVenture');
        if (subj) subj.value = res.situation.slice(0, 120);
        if (dec) dec.value = res.recommendation.label + ' — ' + res.recommendation.approach;
        if (ven && res.venture) ven.value = res.venture.id;
        if (subj) subj.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
    };
    $('#packSolve').onclick = function () {
      U.showTab('packs');
      setTimeout(function () {
        var purpose = $('#packPurpose');
        if (purpose) purpose.value = res.situation.slice(0, 160);
        if (res.venture) {
          var cb = $('#packVentures input[value="' + res.venture.id + '"]');
          if (cb) cb.checked = true;
        }
        if (purpose) purpose.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
    };
    $('#solveOut').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function diagnosis(res) {
    if (res.venture) {
      return 'A ' + res.base.intent.label.toLowerCase() + ' decision in ' + res.venture.name + '.';
    }
    return 'A ' + res.base.intent.label.toLowerCase() + ' decision across the portfolio.';
  }

  function optionCard(o) {
    var badge = o.stance === 'preferred' ? '<span class="badge green">Preferred</span>'
      : o.stance === 'fallback' ? '<span class="badge gold">Fallback</span>'
        : '<span class="badge red">Avoid</span>';
    return '<div class="opt ' + o.stance + '">' +
      '<div class="opt-head"><h4>' + esc(o.label) + '</h4>' + badge + '</div>' +
      '<p>' + esc(o.approach) + '</p>' +
      '<div class="opt-rates">' +
      rate('Cash', o.cash) + rate('Capital', o.capital) + rate('Scale', o.scale) +
      '</div>' +
      '<p class="opt-why"><b>Why:</b> ' + esc(o.why) + '</p>' +
      (o.play ? '<p class="opt-why" style="color:var(--muted)">Play: ' + esc(o.play.title) + '</p>' : '') +
      '</div>';
  }

  function rate(label, val) {
    return '<span class="rate"><span class="dot ' + esc(String(val).replace('/', '')) + '"></span>' +
      esc(label) + ': ' + esc(val) + '</span>';
  }

  function solveText(res) {
    var L = ['SITUATION', res.situation, '', 'READ: ' + diagnosis(res),
      'Decision rights: ' + (res.base.needsBrian ? 'Brian decides' : 'Can be actioned without Brian'), '', 'OPTIONS'];
    res.options.forEach(function (o) {
      L.push('');
      L.push('[' + o.stance.toUpperCase() + '] ' + o.label);
      L.push('  ' + o.approach);
      L.push('  Cash: ' + o.cash + ' | Capital: ' + o.capital + ' | Scale: ' + o.scale);
      L.push('  Why: ' + o.why);
    });
    L.push('', 'RECOMMENDATION', res.recommendation.label, res.recommendation.why);
    if (res.precedents.length) {
      L.push('', 'PRECEDENT');
      res.precedents.forEach(function (d) { L.push('- ' + d.date + ' ' + d.subject + ': ' + d.decision); });
    }
    L.push('', 'THIS WEEK');
    res.moves.now.forEach(function (m, i) { L.push('  ' + (i + 1) + '. ' + m); });
    L.push('', 'THIS QUARTER');
    res.moves.quarter.forEach(function (m, i) { L.push('  ' + (i + 1) + '. ' + m); });
    if (res.involve.length) L.push('', 'INVOLVE: ' + res.involve.join(', '));
    L.push('', 'Generated from Brian’s Second Brain. No financial figures held.');
    return L.join('\n');
  }

  /* ================================================================== *
   * CONTEXT PACKS
   * ================================================================== */
  function renderPacks(host) {
    var A = window.PACKS.audiences;
    host.innerHTML =
      '<div class="ask-card">' +
      '<div class="ask-label">Who is this for?</div>' +
      '<div class="pick-grid" id="packAudience">' + A.map(function (a, i) {
        return '<label class="pick"><input type="radio" name="aud" value="' + esc(a.id) + '"' +
          (i === 0 ? ' checked' : '') + '>' +
          '<span class="pick-body"><b>' + esc(a.label) + '</b>' +
          '<span class="badge ' + (a.scope === 'external' ? 'gold' : 'neutral') + '">' +
          (a.scope === 'external' ? 'Shareable outside' : 'Internal only') + '</span>' +
          '<em>' + esc(a.blurb) + '</em></span></label>';
      }).join('') + '</div>' +

      '<div class="ask-label" style="margin-top:20px">Which ventures? (none = whole portfolio)</div>' +
      '<div class="check-grid" id="packVentures">' + KB.ventures.map(function (v) {
        return '<label class="check"><input type="checkbox" value="' + esc(v.id) + '"> ' + esc(v.name) + '</label>';
      }).join('') + '</div>' +

      '<div class="form-row" style="margin-top:18px">' +
      '<label class="fld"><span>Title</span><input id="packTitle" placeholder="Leave blank to generate one" /></label>' +
      '<label class="fld"><span>Why they are getting this (one line, optional)</span>' +
      '<input id="packPurpose" placeholder="e.g. Ahead of Thursday’s call about the Cape Town site" /></label>' +
      '</div>' +
      '<div class="ask-row" style="margin-top:14px">' +
      '<button class="btn" id="buildPack">Build the pack</button>' +
      '<button class="btn ghost" id="copyPack" disabled>Copy</button>' +
      '<button class="btn ghost" id="dlPack" disabled>Download .md</button>' +
      '</div>' +
      '</div>' +
      '<div id="packOut"></div>';

    var last = null;

    function build() {
      var audienceId = ($('#packAudience input:checked') || {}).value;
      var ventureIds = $$('#packVentures input:checked').map(function (c) { return c.value; });
      last = window.PACKS.build({
        audienceId: audienceId,
        ventureIds: ventureIds,
        title: $('#packTitle').value,
        purpose: $('#packPurpose').value
      });

      var external = last.audience.scope === 'external';
      $('#packOut').innerHTML =
        '<div class="block">' +
        '<div class="meta-row" style="margin-top:0">' +
        '<span class="badge ' + (external ? 'gold' : 'red') + '">' +
        (external ? 'Shareable — internal risks, open questions and unconfirmed assumptions removed'
          : 'Internal only — contains open questions and internal risk positions') + '</span>' +
        '<span class="badge neutral">' + esc(last.audience.label) + '</span>' +
        '<span class="badge neutral">' + last.text.split('\n').length + ' lines</span>' +
        '</div>' +
        '<pre class="pack-preview">' + esc(last.text) + '</pre>' +
        '</div>';
      $('#copyPack').disabled = false;
      $('#dlPack').disabled = false;
      $('#packOut').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    $('#buildPack').onclick = build;
    $('#copyPack').onclick = function () { if (last) U.copy(last.text, 'Pack copied'); };
    $('#dlPack').onclick = function () {
      if (!last) return;
      var name = (last.ctx.title || 'context-pack').toLowerCase().replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '').slice(0, 48) || 'context-pack';
      download(name + '.md', last.text, 'text/markdown;charset=utf-8');
    };
  }

  /* ================================================================== *
   * CAPTURE
   * ================================================================== */
  function renderCapture(host) {
    var st = window.STORE.stats();

    host.innerHTML =
      (st.memoryOnly
        ? '<div class="block warn-block"><h3>Not saving</h3><p class="kv">This browser is blocking local storage (private window, or site data disabled). Anything added here works for this session but is lost when the tab closes. Export before you finish.</p></div>'
        : '') +

      '<div class="block">' +
      '<div class="headline">Everything added here stays on this device</div>' +
      '<p class="angle">The brain ships with a written base. What you add below is saved in this browser only — it does not reach Hege, another device, or anyone you send a pack to. Export it to move it, or hand the file to a developer to bake it in so it becomes canonical for everyone.</p>' +
      '<div class="meta-row">' +
      '<span class="badge ' + (st.added ? 'green' : 'neutral') + '">' + st.added + ' added</span>' +
      '<span class="badge ' + (st.overridden ? 'accent' : 'neutral') + '">' + st.overridden + ' edited</span>' +
      '<span class="badge neutral">' + st.decisions + ' decisions logged</span>' +
      (st.updated ? '<span class="badge neutral">Last change ' + esc(st.updated) + '</span>' : '') +
      '</div>' +
      '<div class="ask-row" style="margin-top:16px">' +
      '<button class="btn ghost sm" id="expBrain">Export brain (.json)</button>' +
      '<button class="btn ghost sm" id="impBrain">Import</button>' +
      '<button class="btn ghost sm" id="resetBrain">Reset to shipped base</button>' +
      '<input type="file" id="impFile" accept="application/json,.json" hidden />' +
      '</div>' +
      '</div>' +

      decisionForm() +
      ruleForm() +
      ventureForm() +
      capturedList();

    wireCapture(host);
  }

  function decisionForm() {
    return '<div class="block"><h3>Log a decision</h3>' +
      '<p class="kv" style="margin-bottom:14px">The highest-value thing to capture. A logged decision stops the same question being re-argued, and shows up as precedent next time something similar comes through.</p>' +
      '<div class="form-row">' +
      '<label class="fld"><span>Date</span><input id="decDate" type="date" value="' + esc(window.STORE.today()) + '" /></label>' +
      '<label class="fld"><span>Venture</span><select id="decVenture">' +
      opts(ventureOptions(), '', 'Portfolio-wide') + '</select></label>' +
      '</div>' +
      '<label class="fld"><span>Subject</span><input id="decSubject" placeholder="e.g. 90-day terms request from the Lagos retailer" /></label>' +
      '<label class="fld"><span>What was decided</span><textarea id="decDecision" placeholder="Declined the terms, offered 30 days with a 5% settlement discount instead."></textarea></label>' +
      '<label class="fld"><span>Why (optional)</span><textarea id="decReasoning" placeholder="Extended credit funds their working capital with ours. The volume did not open a door we do not already have."></textarea></label>' +
      '<label class="fld"><span>Standing rule this sets (optional)</span><input id="decRule" placeholder="e.g. No terms beyond 30 days without a deposit" /></label>' +
      '<label class="fld"><span>Tags (comma separated, helps it surface later)</span><input id="decTags" placeholder="terms, credit, retail, pricing" /></label>' +
      '<div class="ask-row"><button class="btn" id="saveDecision">Log it</button></div>' +
      '</div>';
  }

  function ruleForm() {
    return '<div class="block"><h3>Add a standing rule</h3>' +
      '<p class="kv" style="margin-bottom:14px">Doctrine drives every answer the brain gives. Add a rule here and it applies from the next question onwards.</p>' +
      '<label class="fld"><span>Title</span><input id="ruleTitle" placeholder="e.g. Never carry stock a partner can carry" /></label>' +
      '<label class="fld"><span>The rule, in one sentence</span><textarea id="ruleRule" placeholder="Inventory sits with the distributor or against a confirmed pre-order, never on our balance sheet on spec."></textarea></label>' +
      '<label class="fld"><span>The reasoning behind it</span><textarea id="ruleDetail" placeholder="Explain it the way you would to a new venture head."></textarea></label>' +
      '<label class="fld"><span>Tags (comma separated)</span><input id="ruleTags" placeholder="inventory, liquidity, working capital" /></label>' +
      '<div class="ask-row"><button class="btn" id="saveRule">Add the rule</button></div>' +
      '</div>';
  }

  function ventureForm() {
    return '<div class="block"><h3>Add or edit a venture</h3>' +
      '<p class="kv" style="margin-bottom:14px">Pick an existing venture to change what the brain says about it, or add a new one. Multi-line fields take one item per line.</p>' +
      '<label class="fld"><span>Venture</span><select id="venPick">' +
      opts(ventureOptions(), '', '— New venture —') + '</select></label>' +
      '<div class="form-row">' +
      '<label class="fld"><span>Name</span><input id="venName" /></label>' +
      '<label class="fld"><span>Category label</span><input id="venTag" placeholder="e.g. Licensing · Retail" /></label>' +
      '</div>' +
      '<label class="fld"><span>Geography</span><input id="venGeo" /></label>' +
      '<label class="fld"><span>One line</span><textarea id="venOne"></textarea></label>' +
      '<label class="fld"><span>Model — how it actually makes money</span><textarea id="venModel"></textarea></label>' +
      '<div class="form-row">' +
      '<label class="fld"><span>Also called (comma separated)</span><input id="venAliases" placeholder="how people refer to it in conversation" /></label>' +
      '<label class="fld"><span>Tags (comma separated)</span><input id="venTags" placeholder="concepts it should match on" /></label>' +
      '</div>' +
      '<label class="fld"><span>Revenue lines — one per line: <code>name | speed | margin | capital | note</code></span>' +
      '<textarea id="venRev" rows="5" placeholder="Wholesale to retail | fast | medium | medium | Seasonal order book, working-capital sensitive"></textarea>' +
      '<small>speed: fast / medium / slow · margin: high / medium / low · capital: light / medium / heavy</small></label>' +
      '<label class="fld"><span>Default play — one step per line</span><textarea id="venPlay" rows="4"></textarea></label>' +
      '<label class="fld"><span>Risks — one per line: <code>risk | mitigation</code></span><textarea id="venRisks" rows="3"></textarea></label>' +
      '<label class="fld"><span>Upside — one per line</span><textarea id="venUpside" rows="3"></textarea></label>' +
      '<label class="fld"><span>Track these — one per line</span><textarea id="venKpis" rows="3"></textarea></label>' +
      '<label class="fld"><span>Partners — one per line</span><textarea id="venPartners" rows="3"></textarea></label>' +
      '<label class="fld"><span>Open questions — one per line</span><textarea id="venUnknowns" rows="3"></textarea></label>' +
      '<div class="ask-row"><button class="btn" id="saveVenture">Save venture</button>' +
      '<button class="btn ghost" id="clearVenture">Clear form</button></div>' +
      '</div>';
  }

  function capturedList() {
    var rows = [];
    window.STORE.lists.forEach(function (kind) {
      (KB[kind] || []).forEach(function (item) {
        if (!item.custom) return;
        rows.push({
          kind: kind, id: item.id,
          label: item.name || item.title || item.subject || item.id,
          overrides: item.overrides
        });
      });
    });
    if (!rows.length) {
      return '<div class="block"><h3>Your additions</h3><p class="kv">Nothing added yet. Everything currently in the brain is the shipped base.</p></div>';
    }
    return '<div class="block"><h3>Your additions</h3><div class="list">' +
      rows.map(function (r) {
        return '<div class="list-item"><span class="n">' + (r.overrides ? '✎' : '+') + '</span>' +
          '<span><b>' + esc(r.label) + '</b> <span style="color:var(--muted)">· ' + esc(r.kind) +
          (r.overrides ? ' · edits a shipped entry' : '') + '</span></span>' +
          '<button class="btn ghost sm rm" data-kind="' + esc(r.kind) + '" data-id="' + esc(r.id) + '">' +
          (r.overrides ? 'Revert' : 'Remove') + '</button></div>';
      }).join('') + '</div></div>';
  }

  function val(id) { var e = $('#' + id); return e ? e.value.trim() : ''; }

  function wireCapture(host) {
    /* --- decisions --- */
    $('#saveDecision').onclick = function () {
      var subject = val('decSubject'), decision = val('decDecision');
      if (!subject || !decision) { U.toast('Subject and decision are both needed'); return; }
      var entry = {
        date: val('decDate') || window.STORE.today(),
        subject: subject,
        ventureId: val('decVenture') || null,
        decision: decision,
        reasoning: val('decReasoning'),
        rule: val('decRule'),
        tags: csv(val('decTags'))
      };
      window.STORE.upsert('decisions', entry);
      // A decision that sets a standing rule becomes doctrine, not just precedent.
      if (entry.rule) {
        var ruleTitle = entry.rule.length <= 90
          ? entry.rule.replace(/\.$/, '')
          : entry.subject;
        window.STORE.upsert('doctrine', {
          id: 'rule-' + entry.id,
          title: ruleTitle,
          rule: entry.rule,
          detail: (entry.reasoning ? entry.reasoning + ' ' : '') +
            'Set by the decision of ' + entry.date + ' on: ' + entry.subject + '.',
          tags: entry.tags,
          src: 'brian'
        });
      }
      U.toast(entry.rule ? 'Logged, and the rule is now doctrine' : 'Decision logged');
      U.invalidate();
      renderCapture(host);
      var first = $('#decSubject');
      if (first) first.focus();
    };

    /* --- rules --- */
    $('#saveRule').onclick = function () {
      var title = val('ruleTitle'), rule = val('ruleRule');
      if (!title || !rule) { U.toast('Title and rule are both needed'); return; }
      window.STORE.upsert('doctrine', {
        title: title, rule: rule,
        detail: val('ruleDetail') || rule,
        tags: csv(val('ruleTags')),
        src: 'brian'
      });
      U.toast('Rule added');
      U.invalidate();
      renderCapture(host);
    };

    /* --- ventures --- */
    var pick = $('#venPick');
    pick.onchange = function () { fillVenture(pick.value); };

    $('#clearVenture').onclick = function () { pick.value = ''; fillVenture(''); };

    $('#saveVenture').onclick = function () {
      var name = val('venName');
      if (!name) { U.toast('A venture needs a name'); return; }
      var existing = KB.ventures.filter(function (v) { return v.id === pick.value; })[0];
      var entry = {
        id: pick.value || undefined,
        name: name,
        tag: val('venTag') || 'Venture',
        geography: val('venGeo') || 'Not stated',
        oneLiner: val('venOne') || name,
        model: val('venModel') || val('venOne') || name,
        aliases: csv(val('venAliases')),
        tags: csv(val('venTags')),
        revenueLines: parseRevenue(val('venRev')),
        position: existing ? existing.position : [{ t: val('venOne') || name, src: 'brian' }],
        defaultPlay: lines(val('venPlay')),
        kpis: lines(val('venKpis')),
        risks: lines(val('venRisks')).map(function (l) {
          var p = l.split('|');
          return { r: (p[0] || l).trim(), m: (p[1] || 'No mitigation recorded.').trim() };
        }),
        upside: lines(val('venUpside')),
        partners: lines(val('venPartners')),
        unknowns: lines(val('venUnknowns')),
        synergyIds: existing ? (existing.synergyIds || []) : []
      };
      if (!entry.revenueLines.length) {
        entry.revenueLines = [{ name: 'Not yet recorded', speed: 'medium', margin: 'medium', capital: 'medium', note: 'Add revenue lines so the brain can rank this venture by speed to cash.' }];
      }
      window.STORE.upsert('ventures', entry);
      U.toast(existing ? 'Venture updated' : 'Venture added');
      U.invalidate();
      renderCapture(host);
    };

    /* --- remove / revert --- */
    $$('.rm', host).forEach(function (b) {
      b.onclick = function () {
        var kind = b.getAttribute('data-kind'), id = b.getAttribute('data-id');
        var seed = window.STORE.isSeed(kind, id);
        if (!window.confirm(seed
          ? 'Revert this to the shipped version? Your edits to it are discarded.'
          : 'Remove this permanently?')) return;
        window.STORE.remove(kind, id);
        // A logged decision may have created a standing rule. Remove both, or the
        // rule outlives the decision that justifies it.
        if (kind === 'decisions') window.STORE.remove('doctrine', 'rule-' + id);
        U.toast(seed ? 'Reverted to shipped version' : 'Removed');
        U.invalidate();
        renderCapture(host);
      };
    });

    /* --- export / import / reset --- */
    $('#expBrain').onclick = function () {
      download('brian-second-brain-' + window.STORE.today() + '.json', window.STORE.exportJSON(), 'application/json');
    };
    $('#impBrain').onclick = function () { $('#impFile').click(); };
    $('#impFile').onchange = function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var c = window.STORE.importJSON(String(reader.result));
          U.toast('Imported: ' + c.added + ' added, ' + c.replaced + ' replaced');
          U.invalidate();
          renderCapture(host);
        } catch (err) {
          U.toast('That file could not be read as a brain export');
        }
      };
      reader.readAsText(f);
      e.target.value = '';
    };
    $('#resetBrain').onclick = function () {
      if (!window.confirm('Discard everything added on this device and return to the shipped base? This cannot be undone.')) return;
      window.STORE.reset();
      U.toast('Reset to the shipped base');
      U.invalidate();
      renderCapture(host);
    };
  }

  function parseRevenue(text) {
    var SPEED = { fast: 1, medium: 1, slow: 1 };
    var MARGIN = { high: 1, medium: 1, low: 1 };
    var CAPITAL = { light: 1, medium: 1, heavy: 1 };
    return lines(text).map(function (l) {
      var p = l.split('|').map(function (x) { return x.trim(); });
      var speed = (p[1] || '').toLowerCase();
      var margin = (p[2] || '').toLowerCase();
      var capital = (p[3] || '').toLowerCase();
      return {
        name: p[0] || 'Unnamed line',
        speed: SPEED[speed] ? speed : 'medium',
        margin: MARGIN[margin] ? margin : 'medium',
        capital: CAPITAL[capital] ? capital : 'medium',
        note: p[4] || ''
      };
    }).filter(function (r) { return r.name !== 'Unnamed line' || r.note; });
  }

  function fillVenture(id) {
    var v = KB.ventures.filter(function (x) { return x.id === id; })[0];
    function set(el, value) { var e = $('#' + el); if (e) e.value = value || ''; }
    if (!v) {
      ['venName', 'venTag', 'venGeo', 'venOne', 'venModel', 'venAliases', 'venTags',
        'venRev', 'venPlay', 'venRisks', 'venUpside', 'venKpis', 'venPartners', 'venUnknowns']
        .forEach(function (f) { set(f, ''); });
      return;
    }
    set('venName', v.name);
    set('venTag', v.tag);
    set('venGeo', v.geography);
    set('venOne', v.oneLiner);
    set('venModel', v.model);
    set('venAliases', (v.aliases || []).join(', '));
    set('venTags', (v.tags || []).join(', '));
    set('venRev', (v.revenueLines || []).map(function (r) {
      return [r.name, r.speed, r.margin, r.capital, r.note].join(' | ');
    }).join('\n'));
    set('venPlay', (v.defaultPlay || []).join('\n'));
    set('venRisks', (v.risks || []).map(function (r) { return r.r + ' | ' + r.m; }).join('\n'));
    set('venUpside', (v.upside || []).join('\n'));
    set('venKpis', (v.kpis || []).join('\n'));
    set('venPartners', (v.partners || []).join('\n'));
    set('venUnknowns', (v.unknowns || []).join('\n'));
  }

  window.UI2 = { renderSolve: renderSolve, renderPacks: renderPacks, renderCapture: renderCapture };
})();
