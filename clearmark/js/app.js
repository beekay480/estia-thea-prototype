import * as D from './data.js';
import * as E from './engine.js';
import * as S from './store.js';

// ---------------------------------------------------------------- helpers

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (x) => `${Math.round((x || 0) * 100)}%`;
const eur = (x) => `€${Number(x || 0).toLocaleString('en-GB', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
const dt = (t) => new Date(t).toISOString().slice(0, 16).replace('T', ' ');
const day = (t) => new Date(t).toISOString().slice(0, 10);
const tierCls = (t) => String(t).replace(/\s+/g, '-');
const tierPill = (t, lg) => `<span class="tier ${tierCls(t)}${lg ? ' lg' : ''}">${esc(t)}</span>`;
const webCls = (r) => (r.startsWith('Strong') ? 'web-strong' : r.startsWith('Some') ? 'web-some' : 'web-none');
const MARK = Object.fromEntries(D.REGISTER.map((m) => [m.id, m]));
const OWNER = Object.fromEntries(D.OWNERS.map((o) => [o.id, o]));
const meter = (x) => `<div class="meter"><span style="width:${Math.round(Math.max(0, Math.min(1, x)) * 100)}%"></span></div>`;

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast.timer); toast.timer = setTimeout(() => { t.hidden = true; }, 3200);
}
function modal(html, onMount) {
  const m = $('#modal');
  m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
  m.hidden = false;
  m.onclick = (e) => { if (e.target === m || e.target.closest('[data-close]')) closeModal(); };
  onMount?.(m);
}
const closeModal = () => { $('#modal').hidden = true; $('#modal').innerHTML = ''; };
// Clipboard writes can be refused in some frames: fall back to showing the text selected.
function copyText(text, done, after) {
  const fallback = () => {
    modal(`<h3>Copy this text</h3><textarea id="copyBox" style="min-height:240px">${esc(text)}</textarea><div class="row" style="margin-top:.6rem"><button data-close>Done</button></div>`, () => { $('#copyBox').select(); });
  };
  try { navigator.clipboard.writeText(text).then(() => toast(done), fallback); } catch { fallback(); }
  after?.();
}
// In-memory router: works on a static host and inside an embedded frame alike.
let route = typeof location !== 'undefined' && location.hash.startsWith('#/') ? location.hash : '#/';
const go = (hash) => { route = hash; render(); };
// Printing is unavailable when the page runs inside an embedded frame.
const canPrint = window.self === window.top;
const snapshots = () => D.sourceSnapshots(Date.now(), S.settings().staleDays);
const phase = () => S.settings().phase;
const PHASE_LABEL = { 1: 'Phase 1 · Web presence', 2: 'Phase 2 · Trademark register', 3: 'Phase 3 · Judgement layer' };

// ---------------------------------------------------------------- availability provider

async function availability(name) {
  const list = E.simulatedAvailability(name, D.WEB_INDEX);
  if (!S.settings().liveRdap) return list;
  const d = E.dominant(name).toLowerCase();
  const com = list.find((x) => x.channel === '.com');
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 3500);
    const res = await fetch(`https://rdap.verisign.com/com/v1/domain/${encodeURIComponent(d)}.com`, { signal: ctl.signal });
    clearTimeout(timer);
    com.source = 'RDAP (Verisign, live)';
    com.status = res.status === 404 ? 'available' : res.ok ? 'taken' : 'unknown';
  } catch {
    com.source = 'RDAP (Verisign, live): did not answer'; com.status = 'unknown';
  }
  return list;
}

// ---------------------------------------------------------------- chrome

function renderTop() {
  const u = S.currentUser();
  $('#demoBanner').innerHTML = `<b>ClearMark demo</b> · ${esc(D.DATA_NOTICE)} Payments, email and the crawl provider are simulated.`;
  if (!u) { $('#top').innerHTML = `<a class="logo" href="#/"><i></i>ClearMark</a>`; return; }
  const b = S.balance(u.email);
  const here = route.split('/')[1] || 'screen';
  const links = [['screen', 'Screen'], ['register', 'Register'], ['reports', 'Reports'], ['shortlists', 'Shortlists'], ['billing', 'Billing']];
  if (u.role === 'admin') links.push(['admin', 'Admin']);
  $('#top').innerHTML = `
    <a class="logo" href="#/screen"><i></i>ClearMark</a>
    <nav class="nav">${links.map(([k, l]) => `<a href="#/${k}" class="${here === k ? 'on' : ''}">${l}</a>`).join('')}</nav>
    <div class="right">
      <span class="chip brand" title="Delivery phase switched on in this demo">${esc(PHASE_LABEL[phase()])}</span>
      <a class="chip" href="#/billing" title="Screening runs left">${b.total} run${b.total === 1 ? '' : 's'} left</a>
      <span class="chip">${esc(u.email)}</span>
      <button class="ghost sm" id="signOut">Sign out</button>
    </div>`;
  $('#signOut').onclick = () => { S.signOut(); go('#/signin'); };
}

// ---------------------------------------------------------------- sign in

function viewSignIn() {
  const pending = S.get().invites.find((i) => i.status === 'sent' && i.expiresAt > Date.now());
  return {
    html: `
    <div class="signin card">
      <p class="hero-tag">ClearMark</p>
      <h1>Find the trademarks that could stop a name</h1>
      <p class="muted">Minutes rather than weeks, as a ranked list with the records attached. Sign in with the email address your invite was sent to. We email you a one-time link, so there are no passwords to manage or leak.</p>
      <form id="signinForm" class="stack">
        <div><label for="email">Email address</label><input id="email" type="email" autocomplete="email" placeholder="you@company.com" required /></div>
        <button type="submit">Email me a sign-in link</button>
        <p id="signinMsg" class="small"></p>
      </form>
      <hr style="border:0;border-top:1px solid var(--line);margin:1rem 0" />
      <p class="small muted">Demo shortcuts</p>
      <div class="row">
        <button class="ghost sm" data-quick="${S.ADMIN_EMAIL}">Sign in as admin</button>
        ${pending ? `<button class="ghost sm" data-quick="${esc(pending.email)}">Accept invite as ${esc(pending.email)}</button>` : ''}
      </div>
    </div>`,
    mount() {
      $('#signinForm').onsubmit = (e) => {
        e.preventDefault();
        const r = S.requestSignIn($('#email').value);
        const msg = $('#signinMsg');
        if (!r.ok) { msg.innerHTML = `<span style="color:var(--ko)">${esc(r.error)}</span>`; return; }
        msg.innerHTML = `Link sent to <b>${esc($('#email').value)}</b> through Brevo. <a href="#" id="openLink">Open the link from the inbox (demo)</a>`;
        $('#openLink').onclick = (ev) => { ev.preventDefault(); finishSignIn(r.token); };
      };
      $$('[data-quick]').forEach((b) => { b.onclick = () => { const r = S.requestSignIn(b.dataset.quick); if (r.ok) finishSignIn(r.token); else toast(r.error); }; });
    },
  };
}
function finishSignIn(token) {
  const r = S.completeSignIn(token);
  if (!r.ok) return toast(r.error);
  toast(`Signed in as ${r.user.email}`);
  go('#/screen');
}

// ---------------------------------------------------------------- screen

const formState = { company: '', sector: 'apparel', goods: D.SECTORS.apparel.goods, classes: [...D.SECTORS.apparel.classes], markets: ['EU', 'US', 'UK'], names: ['', '', ''] };

function viewScreen() {
  const u = S.currentUser();
  const can = S.canScreen(u.email);
  const p = phase();
  const allClasses = Object.keys(D.NICE).map(Number);
  return {
    html: `
    <div class="row between"><div><h1>Screen candidate names</h1><p class="muted">A company, its target markets and a handful of names. One screening run covers up to five names.</p></div></div>
    ${p < 2 ? `<div class="notice"><b>Phase 1:</b> web presence only. No trademark register is checked yet, and every report says so on its face.</div>` : ''}
    ${!can.ok ? `<div class="notice warn">${esc(can.reason)} ${can.topUp ? '<a href="#/billing">Buy a pack or plan</a>' : ''}</div>` : ''}
    <div class="card">
      <p class="small muted">Demo scenarios</p>
      <div class="toggles" id="presets">${D.PRESETS.map((pr, i) => `<button class="toggle" data-preset="${i}">${esc(pr.label)}</button>`).join('')}</div>
    </div>
    <form id="screenForm" class="card">
      <div class="grid g2">
        <div class="field"><label for="company">Company</label><input id="company" value="${esc(formState.company)}" placeholder="e.g. Stride Collective" required /></div>
        <div class="field"><label for="sector">Sector</label><select id="sector">${Object.entries(D.SECTORS).map(([k, s]) => `<option value="${k}" ${k === formState.sector ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}</select></div>
      </div>
      <div class="field"><label for="goods">Goods and services, in your own words</label><textarea id="goods">${esc(formState.goods)}</textarea>
        <p class="tiny muted">The wording is compared with the register text, not only the class number: "athletic footwear", "sports shoes" and "trainers" are one market.</p></div>
      <div class="field"><label>Nice classes</label><div class="toggles" id="classes">${allClasses.map((c) => `<button type="button" class="toggle ${formState.classes.includes(c) ? 'on' : ''}" data-class="${c}" title="${esc(D.NICE[c])}">${c} · ${esc(D.NICE[c])}</button>`).join('')}</div></div>
      <div class="field"><label>Target markets</label><div class="toggles" id="markets">${Object.entries(D.MARKETS).map(([k, m]) => `<button type="button" class="toggle ${formState.markets.includes(k) ? 'on' : ''}" data-market="${k}">${esc(m.label)}</button>`).join('')}</div></div>
      <div class="field"><label>Candidate names</label><div class="grid g3" id="names">${[0, 1, 2, 3, 4].map((i) => `<input data-name="${i}" value="${esc(formState.names[i] || '')}" placeholder="Name ${i + 1}${i ? ' (optional)' : ''}" maxlength="60" />`).join('')}</div></div>
      <div class="row"><button type="submit" ${can.ok ? '' : 'disabled'}>Run screening · 1 run</button><span class="small muted">${S.balance(u.email).total} run(s) left. Browsing the register is never metered.</span></div>
      <div id="progress"></div>
    </form>`,
    mount() {
      const sync = () => {
        formState.company = $('#company').value; formState.goods = $('#goods').value; formState.sector = $('#sector').value;
        formState.names = $$('[data-name]').map((i) => i.value);
      };
      $$('[data-preset]').forEach((b) => { b.onclick = () => {
        const pr = D.PRESETS[b.dataset.preset]; const s = D.SECTORS[pr.sector];
        Object.assign(formState, { company: pr.company, sector: pr.sector, goods: s.goods, classes: [...s.classes], markets: [...pr.markets], names: [...pr.names] });
        render();
      }; });
      $('#sector').onchange = () => { sync(); const s = D.SECTORS[formState.sector]; formState.goods = s.goods; formState.classes = [...s.classes]; render(); };
      $$('[data-class]').forEach((b) => { b.onclick = () => { sync(); const c = Number(b.dataset.class); formState.classes = formState.classes.includes(c) ? formState.classes.filter((x) => x !== c) : [...formState.classes, c]; b.classList.toggle('on'); }; });
      $$('[data-market]').forEach((b) => { b.onclick = () => { sync(); const m = b.dataset.market; formState.markets = formState.markets.includes(m) ? formState.markets.filter((x) => x !== m) : [...formState.markets, m]; b.classList.toggle('on'); }; });
      $('#screenForm').onsubmit = async (e) => {
        e.preventDefault(); sync();
        const names = formState.names.map((n) => n.trim()).filter(Boolean);
        if (!names.length) return toast('Add at least one candidate name.');
        if (!formState.classes.length) return toast('Pick at least one class.');
        if (!formState.markets.length) return toast('Pick at least one market.');
        await runScreening({ company: formState.company || 'Unnamed company', sector: formState.sector, goods: formState.goods, classes: [...formState.classes].sort((a, b) => a - b), markets: formState.markets, names });
      };
    },
  };
}

async function runScreening(input) {
  const u = S.currentUser();
  // The allowance is checked before the crawl lane is touched, so refusing costs nothing.
  const can = S.canScreen(u.email);
  if (!can.ok) { toast(can.reason); return; }
  const runId = `run_${Date.now().toString(36)}`;
  const bucket = S.reserve(u.email, runId);
  if (!bucket) { toast('No screening runs left.'); return; }
  const p = phase();
  const steps = ['Candidate generation', 'Web crawl', 'Availability', ...(p >= 2 ? ['Registry scoring', 'Goods and rights'] : []), ...(p >= 3 ? ['Coexistence', 'Grounds and language', 'Company registers'] : []), 'Combine and measure', 'Report with audit log'];
  const prog = $('#progress');
  prog.innerHTML = `<div class="pipeline">${steps.map((s) => `<span>${s}</span>`).join('')}</div>`;
  $('#screenForm button[type=submit]').disabled = true;
  const spans = $$('.pipeline span', prog);
  for (let i = 0; i < spans.length; i++) { spans[i].className = 'run'; await new Promise((r) => setTimeout(r, 140)); spans[i].className = 'done'; }
  try {
    const report = await E.runScreening(input, { register: D.REGISTER, owners: D.OWNERS, web: D.WEB_INDEX, snapshots: snapshots(), phase: p, availability });
    report.runId = runId; report.email = u.email; report.bucket = bucket;
    S.consume(u.email, runId, slimReport(report));
    go(`#/report/${report.id}`);
  } catch (err) {
    S.release(u.email, runId, err.message);
    toast(`The run failed on our side and your credit was released: ${err.message}`);
    $('#screenForm button[type=submit]').disabled = false;
  }
}
// Reports are frozen as data, with record ids rather than whole records, so storage stays small.
function slimReport(r) {
  return JSON.parse(JSON.stringify(r, (k, v) => (k === 'mark' && v && v.id && v.office ? { id: v.id } : v)));
}
const markOf = (ref) => MARK[ref.id] || ref;

// ---------------------------------------------------------------- report

function viewReport(id) {
  const r = S.get().reports.find((x) => x.id === id);
  const u = S.currentUser();
  if (!r || (r.email !== u.email && u.role !== 'admin')) return { html: `<div class="empty">Report not found.</div>` };
  const web = r.phase < 2;
  const sources = Object.entries(r.snapshots).filter(([, s]) => s.phase <= r.phase);
  return {
    html: `
    <div class="row between no-print">
      <a href="#/reports" class="small">← All reports</a>
      <div class="row">
        <button class="ghost sm" id="copySummary">Copy summary</button>
        <button class="ghost sm" id="emailCounsel">Email to counsel</button>
        ${canPrint ? '<button class="sm" id="pdf">Export PDF</button>' : ''}
      </div>
    </div>
    <div class="card">
      <div class="row between"><div>
        <p class="hero-tag">ClearMark report ${esc(r.id)}</p>
        <h1>${esc(r.input.company)}: ${r.candidates.map((c) => esc(c.name)).join(', ')}</h1>
        <p class="muted small">Created ${dt(r.createdAt)} UTC by ${esc(r.email)} · ${esc(PHASE_LABEL[r.phase])} · classes ${r.input.classes.join(', ')} · markets ${r.input.markets.join(', ')}</p>
      </div></div>
      ${web ? `<div class="notice warn"><b>No trademark register was checked.</b> This phase 1 report gives a web presence rating, not a trademark verdict. Unregistered signals never produce a verdict on their own (R9).</div>` : ''}
      <p class="small muted">${esc(D.DATA_NOTICE)}</p>
    </div>

    <div class="card">
      <h2>Coverage, before any finding</h2>
      <p class="small muted">Confidence measures how much of the relevant world was actually checked: connected sources, snapshot age, goods text coverage and which channels answered. It is never a model's opinion of its own work (R4, R7).</p>
      <div class="table-wrap"><table><thead><tr><th>Source</th><th>Connector</th><th>File or call</th><th>Ingest run</th><th>Fetched at</th></tr></thead><tbody>
        ${sources.map(([k, s]) => `<tr><td><b>${k}</b></td><td>${esc(s.connector)}</td><td class="mono">${esc(s.file)}</td><td class="mono">${esc(s.ingestRun)}</td><td>${dt(s.fetchedAt)}</td></tr>`).join('')}
      </tbody></table></div>
      ${!web ? `<div class="table-wrap" style="margin-top:.75rem"><table><thead><tr><th>Name</th><th>Market</th><th>Registers</th><th>Register</th><th>Freshness</th><th>Goods text</th><th>Channels</th><th>Confidence</th></tr></thead><tbody>
        ${r.candidates.flatMap((c) => c.regions.map((g) => `<tr><td>${esc(c.name)}</td><td>${g.market}</td><td>${g.coverage.sources.join(' + ') || '<span class="badge warn">none</span>'}</td><td class="num">${pct(g.coverage.register)}</td><td class="num">${pct(g.coverage.freshness)}</td><td class="num">${pct(g.coverage.goods)}</td><td class="num">${pct(g.coverage.channels)}</td><td class="num"><b>${pct(g.confidence)}</b></td></tr>`)).join('')}
      </tbody></table></div>
      ${[...new Set(r.candidates.flatMap((c) => c.regions.flatMap((g) => g.coverage.notes)))].map((n) => `<p class="small" style="margin-top:.5rem">• ${esc(n)}</p>`).join('')}` : ''}
    </div>

    ${r.candidates.map((c, i) => candidateSummary(c, i, r)).join('')}
    ${r.candidates.map((c, i) => candidateDetail(c, i, r)).join('')}

    <div class="card">
      <h2>Audit log</h2>
      <p class="small muted">Every query in this run, in order (R5).</p>
      <div class="table-wrap"><table><thead><tr><th>At</th><th>Step</th><th>Detail</th></tr></thead><tbody>
        ${r.audit.map((a) => `<tr><td class="mono tiny">${esc(a.at.slice(11, 23))}</td><td>${esc(a.step)}</td><td class="small">${esc(a.detail)}</td></tr>`).join('')}
      </tbody></table></div>
      <p class="tiny muted" style="margin-top:.5rem">Run cost: ${eur(r.cost)} (crawl and company-register lookups). Credit taken from the ${esc(r.bucket)} balance.</p>
    </div>`,
    mount() {
      $('#pdf') && ($('#pdf').onclick = () => { S.trackAndSave('report_exported', u.email, { reportId: r.id }); window.print(); });
      $('#copySummary').onclick = () => copyText(summaryText(r), 'Summary copied.', () => S.trackAndSave('report_exported', u.email, { reportId: r.id }));
      $('#emailCounsel').onclick = () => counselModal(r);
      $$('[data-jump]').forEach((a) => { a.onclick = (e) => { e.preventDefault(); document.getElementById(a.dataset.jump)?.scrollIntoView({ behavior: 'smooth' }); }; });
    },
  };
}

function candidateSummary(c, i, r) {
  const label = c.verdict.label;
  return `
  <div class="card verdict-card ${c.verdict.kind === 'web' ? 'web' : tierCls(label)}">
    <div class="row between">
      <div><h2 style="margin:0">${esc(c.name)}</h2><span class="tiny muted">dominant element ${esc(c.dominant)}</span></div>
      <div class="row">${c.verdict.kind === 'web' ? `<span class="tier lg ${webCls(label)}">${esc(label)}</span>` : tierPill(label, true)}<span class="chip">Confidence ${pct(c.confidence)}</span></div>
    </div>
    ${c.verdict.kind === 'trademark' ? `<p style="margin-top:.6rem"><b>What to do:</b> ${esc(c.verdict.action)}.</p>` : `<p class="small" style="margin-top:.6rem">${esc(c.verdict.note)}</p>`}
    <p>${esc(c.narrative.text)}</p>
    <span class="badge">Deterministic narrative · model offline</span> <span class="tiny muted">The narrative only restates sourced signals below (R3).</span>
    <p class="small no-print" style="margin-top:.6rem"><a href="#" data-jump="cand-${i}">Evidence for ${esc(c.name)} ↓</a></p>
  </div>`;
}

function axes(h) {
  return `<div class="axes">
    <span>Sign</span>${meter(h.sign.adjusted)}<span class="num">${pct(h.sign.adjusted)}</span>
    <span>Goods</span>${meter(h.goods.score)}<span class="num">${pct(h.goods.score)}</span>
    <span>Right</span>${meter(h.strength.score)}<span class="num">${pct(h.strength.score)}</span></div>`;
}

function hitRow(h, r) {
  const m = markOf(h.mark);
  return `<tr>
    <td>${tierPill(h.tier)}</td>
    <td><a href="#/mark/${esc(m.id)}"><b>${esc(m.mark)}</b></a><br><span class="tiny muted">${esc(m.office)} · <span class="mono">${esc(m.id)}</span> · ${esc(m.status)} · cl. ${m.classes.join(', ')}</span></td>
    <td>${h.owner ? `<a href="#/owner/${esc(h.owner.id)}">${esc(h.owner.name)}</a>` : '<span class="muted">unknown</span>'}</td>
    <td>${axes(h)}</td>
    <td class="small">
      <b>${esc(h.sign.strategy)}</b>${h.sign.family ? `; walks into the ${esc(h.sign.family.root)}… family` : ''}<br>${esc(h.goods.reason)}<br>${esc(h.strength.reason)}
      ${h.reasons.map((x) => `<div class="notice ${x.startsWith('Raised') ? 'warn' : ''}" style="margin:.4rem 0 0;padding:.4rem .6rem">${esc(x)}</div>`).join('')}
      <details><summary>Evidence</summary>
        <dl class="kv">
          <dt>Strategies</dt><dd>${h.sign.strategies.map((s) => `${esc(s.strategy)} ${pct(s.score)}`).join(' · ')}</dd>
          <dt>Crowding</dt><dd>${h.sign.crowd.count} live marks in the class start with "${esc(h.sign.crowd.prefix)}". Raw ${pct(h.sign.raw)}${h.sign.family ? ` (+family)` : ''} × ${h.sign.crowd.factor} = ${pct(h.sign.adjusted)}</dd>
          ${h.sign.family ? `<dt>Family</dt><dd>${h.sign.family.marks.map(esc).join(', ')}</dd>` : ''}
          ${h.enforcement ? `<dt>Owner behaviour</dt><dd>${esc(h.enforcement.text)}</dd>` : ''}
          ${h.coexist ? `<dt>Coexistence</dt><dd>${h.coexist.count} live pairs from different owners in class ${h.coexist.cls} at or above this similarity.${h.coexist.pairs.length ? '<br>' + h.coexist.pairs.map((p) => `<a href="#/mark/${esc(p.aId)}">${esc(p.a)}</a> / <a href="#/mark/${esc(p.bId)}">${esc(p.b)}</a> ${pct(p.score)}`).join(' · ') : ''}</dd>` : ''}
          <dt>Provenance</dt><dd class="small">${esc(h.provenance.connector)} · ${esc(h.provenance.file)} · ${esc(h.provenance.ingestRun)} · fetched ${dt(h.provenance.fetchedAt)} (R6)</dd>
          <dt>Deep link</dt><dd><a href="#/mark/${esc(m.id)}">Mark page for ${esc(m.id)}</a></dd>
        </dl>
      </details>
    </td></tr>`;
}

function candidateDetail(c, i, r) {
  const web = c.web;
  return `
  <div class="card" id="cand-${i}">
    <h2>${esc(c.name)}: evidence</h2>
    ${c.regions.map((g) => `
      <h3 style="margin-top:1rem">${esc(D.MARKETS[g.market].label)} ${tierPill(g.tier)} <span class="chip">Confidence ${pct(g.confidence)}</span></h3>
      ${g.absence ? `<p class="notice">${esc(g.absence)}</p>` : `
      <div class="table-wrap"><table><thead><tr><th>Tier</th><th>Earlier mark</th><th>Owner</th><th>Three axes</th><th>Why</th></tr></thead>
      <tbody>${g.hits.slice(0, 12).map((h) => hitRow(h, r)).join('')}</tbody></table></div>
      ${g.hits.length > 12 ? `<p class="tiny muted">${g.hits.length - 12} lower-ranked hits not shown.</p>` : ''}`}
      ${g.setAside.length ? `<details><summary>${g.setAside.length} similar mark(s) set aside because a leg of the test collapses</summary>
        <p class="small muted">A perfect string match in an unrelated class is not a problem. Shown for completeness.</p>
        ${g.setAside.map((s) => `<div class="small">• <a href="#/mark/${esc(markOf(s.mark).id)}">${esc(markOf(s.mark).mark)}</a> (${esc(markOf(s.mark).office)}, cl. ${markOf(s.mark).classes.join(', ')}), sign ${pct(s.sign)}: ${esc(s.reason)}</div>`).join('')}</details>` : ''}
    `).join('')}

    ${c.grounds ? `<h3 style="margin-top:1.2rem">Absolute grounds, per class</h3>
      <div class="table-wrap"><table><thead><tr><th>Class</th><th>Result</th><th>Grounds</th><th>Register evidence</th></tr></thead><tbody>
      ${c.grounds.map((g) => `<tr><td>${g.cls} · ${esc(D.NICE[g.cls] || '')}</td><td>${g.fails ? tierPill('Not registrable') : g.problems.length ? '<span class="badge warn">weak element</span>' : '<span class="badge ok">no ground found</span>'}</td>
        <td class="small">${g.problems.length ? g.problems.map((p) => `${esc(p.word)}: ${esc(p.ground)}`).join('<br>') : '<span class="muted">None in our lists for this class.</span>'}</td>
        <td class="small">${g.evidence.map((e) => `${esc(e.word)}: ${e.live.length} live mark(s) in class contain it${e.refused.length ? `; refused: ${e.refused.map((x) => `<a href="#/mark/${esc(x.id)}">${esc(x.mark)}</a> (${esc(x.case)}, ${esc(x.ground)})`).join(', ')}` : ''}`).join('<br>') || '—'}</td></tr>`).join('')}
      </tbody></table></div>` : r.phase >= 2 ? `<p class="small muted" style="margin-top:1rem">Absolute grounds, coexistence, language and company registers arrive in phase 3.</p>` : ''}

    ${c.language ? `<h3 style="margin-top:1.2rem">Linguistic and cultural screen</h3>
      <p class="small muted">Deterministic pass over dictionaries, slang and taboo lists in ${c.language.languages.join(', ')}. Anything rated severe goes to a native speaker before it is shown as blocking.</p>
      ${c.language.findings.length ? `<div class="table-wrap"><table><thead><tr><th>Language</th><th>Term</th><th>Word sense</th><th>Severity</th><th>Lexicon</th><th>Status</th></tr></thead><tbody>
        ${c.language.findings.map((f) => `<tr><td>${esc(f.lang)}</td><td>${esc(f.term)}</td><td>${esc(f.sense)}</td><td><span class="badge ${f.severity === 'severe' ? 'bad' : 'warn'}">${esc(f.severity)}</span></td><td class="mono">${esc(f.id)}</td><td class="small">${esc(f.status)}</td></tr>`).join('')}
      </tbody></table></div>` : `<p class="small">No lexicon hits in these languages as of ${day(r.createdAt)}.</p>`}
      <p class="small">Spelling after hearing it once: <b>${esc(c.language.spellability.rating)}</b>${c.language.spellability.issues.length ? ` (${c.language.spellability.issues.map(esc).join(', ')})` : ''}.</p>` : ''}

    <h3 style="margin-top:1.2rem">${r.phase >= 2 ? 'Unregistered use on the web' : 'Web presence'} ${r.phase >= 3 ? '<span class="tiny muted">(web and company registers)</span>' : ''}</h3>
    ${r.phase >= 2 ? '<p class="small muted">Web signals support the verdict but never produce one alone (R9). Each hit carries an archived snapshot that can support a priority-of-use argument.</p>' : ''}
    <div class="row" style="margin-bottom:.5rem">${web.perMarket.map((m) => `<span class="chip">${m.market}: <span class="tier ${webCls(m.rating)}">${esc(m.rating)}</span></span>`).join('')}</div>
    ${web.hits.length ? `<div class="table-wrap"><table><thead><tr><th>Use</th><th>Where</th><th>Sector inferred</th><th>Scores</th><th>Proof</th></tr></thead><tbody>
      ${web.hits.map((h) => `<tr><td><b>${esc(h.hit.name)}</b><br><span class="tiny muted">${esc(h.hit.type)} · ${h.hit.markets.join(', ')}</span></td>
        <td class="small"><span class="mono">${esc(h.hit.url)}</span><br>first seen ${esc(h.hit.firstSeen)}</td>
        <td class="small">${esc(h.hit.sector ? D.SECTORS[h.hit.sector].label : 'none (parked)')}<br><i>${esc(h.hit.inferredFrom)}</i></td>
        <td class="small">sign ${pct(h.sign.score)} (${esc(h.sign.strategy)})<br>market ${pct(h.market)} · established ${pct(h.established.score)}<br><span class="tiny muted">${esc(h.established.reason)}</span></td>
        <td class="small mono">${esc(h.hit.snapshot)}<br><span class="tiny">archived</span></td></tr>`).join('')}
    </tbody></table></div>` : `<p class="notice">No web use of a similar name found by the crawl provider in ${r.input.markets.join(', ')} as of ${day(r.createdAt)}.</p>`}

    <h3 style="margin-top:1.2rem">Availability</h3>
    <div class="grid g3">${['domains', 'handles', 'apps'].map((grp) => `<div><h4 style="text-transform:capitalize">${grp}</h4>
      ${c.availability.filter((a) => a.group === grp).map((a) => `<div class="row between small" style="border-bottom:1px solid var(--line);padding:.25rem 0"><span>${esc(grp === 'domains' ? a.name : `${a.channel} ${a.name}`)}</span><span class="badge ${a.status === 'available' ? 'ok' : a.status === 'taken' ? 'bad' : 'warn'}" title="${esc(a.source)}">${esc(a.status)}</span></div>`).join('')}
    </div>`).join('')}</div>
    <p class="tiny muted" style="margin-top:.4rem">Source: ${[...new Set(c.availability.map((a) => a.source))].map(esc).join('; ')}.${c.channelsFailed.length ? ` Did not answer: ${c.channelsFailed.map(esc).join(', ')}. Confidence lowered accordingly.` : ''}</p>
  </div>`;
}

function summaryText(r) {
  const lines = [`ClearMark report ${r.id} · ${r.input.company} · ${day(r.createdAt)}`, `Markets: ${r.input.markets.join(', ')} · Classes: ${r.input.classes.join(', ')} · ${PHASE_LABEL[r.phase]}`, ''];
  for (const c of r.candidates) {
    lines.push(`${c.name}: ${c.verdict.label} (confidence ${pct(c.confidence)})${c.verdict.action ? ` — ${c.verdict.action}` : ''}`);
    lines.push(`  ${c.narrative.text}`);
  }
  lines.push('', r.phase < 2 ? 'No trademark register was checked: web presence rating only.' : 'Not a legal opinion. Every signal carries the record it came from; see the full report and audit log.');
  lines.push(D.DATA_NOTICE);
  return lines.join('\n');
}
function counselModal(r) {
  const u = S.currentUser();
  const body = `Hi,\n\nWe are considering the names below and screened them with ClearMark. Could you review the short list before we commit budget?\n\n${summaryText(r)}\n\n${canPrint ? 'The full report with evidence and audit log is attached as PDF.' : `The full report with evidence and audit log is ClearMark report ${r.id}; I can share it on screen.`}\n\nThanks`;
  modal(`<h3>Counsel handoff</h3>
    <div class="field"><label for="counselEmail">Counsel email</label><input id="counselEmail" type="email" placeholder="counsel@lawfirm.com" /></div>
    <pre class="email-preview">${esc(body)}</pre>
    <p class="tiny muted">Copy the email and paste it into your mail app. The email app link is a convenience and may not open from every browser.</p>
    <div class="row" style="margin-top:.8rem"><button id="copyCounsel">Copy email</button><a class="btn ghost" id="mailCounsel" href="#">Open in email app</a>${canPrint ? '<button class="ghost" id="pdf2">Export PDF to attach</button>' : ''}<button class="ghost" data-close>Close</button></div>`, () => {
    const mark = () => S.trackAndSave('handoff_sent', u.email, { reportId: r.id });
    $('#copyCounsel').onclick = () => copyText(body, 'Email copied. Paste it into your mail app.', mark);
    $('#mailCounsel').href = `mailto:?subject=${encodeURIComponent(`Trademark screening: ${r.input.names.join(', ')}`)}&body=${encodeURIComponent(body)}`;
    $('#counselEmail').oninput = (e) => { $('#mailCounsel').href = `mailto:${encodeURIComponent(e.target.value.trim())}?subject=${encodeURIComponent(`Trademark screening: ${r.input.names.join(', ')}`)}&body=${encodeURIComponent(body)}`; };
    $('#mailCounsel').onclick = mark;
    $('#pdf2') && ($('#pdf2').onclick = () => { closeModal(); S.trackAndSave('report_exported', u.email, { reportId: r.id }); setTimeout(() => window.print(), 50); });
  });
}

function viewReports() {
  const u = S.currentUser();
  const list = S.get().reports.filter((r) => r.email === u.email);
  return { html: `<h1>Reports</h1><p class="muted">Every past report stays open, whatever your balance or plan status.</p>
    ${list.length ? `<div class="table-wrap"><table><thead><tr><th>Report</th><th>Company</th><th>Names and verdicts</th><th>Markets</th><th>Phase</th><th>Created</th></tr></thead><tbody>
    ${list.map((r) => `<tr><td><a href="#/report/${esc(r.id)}" class="mono">${esc(r.id)}</a></td><td>${esc(r.input.company)}</td><td>${r.candidates.map((c) => `${esc(c.name)} ${c.verdict.kind === 'web' ? `<span class="tier ${webCls(c.verdict.label)}">${esc(c.verdict.label)}</span>` : tierPill(c.verdict.label)}`).join('<br>')}</td><td>${r.input.markets.join(', ')}</td><td>${r.phase}</td><td>${dt(r.createdAt)}</td></tr>`).join('')}
    </tbody></table></div>` : `<div class="card empty">No reports yet. <a href="#/screen">Screen a name</a>.</div>`}` };
}

// ---------------------------------------------------------------- register

const regQuery = { q: '', mode: 'fuzzy', cls: '', status: '', office: '', owner: '', from: '', to: '' };

function searchRegister(q) {
  const term = q.q.trim();
  const out = [];
  for (const m of D.REGISTER) {
    if (q.cls && !m.classes.includes(Number(q.cls))) continue;
    if (q.status && m.status !== q.status) continue;
    if (q.office && m.office !== q.office) continue;
    if (q.from && m.filed < q.from) continue;
    if (q.to && m.filed > q.to) continue;
    if (q.owner) { const o = OWNER[m.owner]; const hay = [o.name, ...o.aliases].join(' ').toLowerCase(); if (!hay.includes(q.owner.toLowerCase())) continue; }
    let score = 1, how = 'filter';
    if (term) {
      if (q.mode === 'exact') { if (E.normalize(m.mark) !== E.normalize(term) && !E.tokens(m.mark).includes(E.normalize(term))) continue; how = 'exact'; }
      else if (q.mode === 'phonetic') { const p = E.phoneticSim(term, m.mark, ['en', 'de', 'fr', 'nl', 'es', 'it']); if (p.score < 0.75) continue; score = p.score; how = `phonetic (${p.lang})`; }
      else { const s = E.signSimilarity(term, m.mark); if (s.score < 0.55) continue; score = s.score; how = s.strategy; }
    }
    out.push({ m, score, how });
  }
  return out.sort((a, b) => b.score - a.score || a.m.mark.localeCompare(b.m.mark));
}

function viewRegister(params) {
  if (phase() < 2) return { html: `<h1>Register</h1><div class="notice">Register browsing arrives in <b>phase 2</b>, when the EUIPO and USPTO registers are mirrored. ${S.currentUser().role === 'admin' ? '<a href="#/admin/platform">Switch phase in Admin → Platform</a>.' : ''}</div>` };
  if (params.get('q') !== null) Object.keys(regQuery).forEach((k) => { if (params.get(k) !== null) regQuery[k] = params.get(k); });
  const u = S.currentUser();
  const offices = phase() >= 3 ? ['EUIPO', 'USPTO', 'WIPO'] : ['EUIPO', 'USPTO'];
  const results = searchRegister(regQuery).filter((x) => offices.includes(x.m.office));
  const saved = S.get().searches.filter((s) => s.email === u.email);
  return {
    html: `
    <h1>Register</h1>
    <p class="muted">${D.REGISTER.filter((m) => offices.includes(m.office)).length} records across ${offices.join(', ')}. Browsing, mark pages and owner pages are never metered.</p>
    <form id="regForm" class="card">
      <div class="grid g4">
        <div class="field" style="grid-column: span 2"><label for="rq">Name</label><input id="rq" value="${esc(regQuery.q)}" placeholder="e.g. velora" /></div>
        <div class="field"><label for="rmode">Mode</label><select id="rmode">${['fuzzy', 'exact', 'phonetic'].map((m) => `<option ${regQuery.mode === m ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
        <div class="field"><label for="rcls">Class</label><select id="rcls"><option value="">Any</option>${Object.keys(D.NICE).map((c) => `<option value="${c}" ${regQuery.cls === c ? 'selected' : ''}>${c} · ${esc(D.NICE[c])}</option>`).join('')}</select></div>
        <div class="field"><label for="rstatus">Status</label><select id="rstatus"><option value="">Any</option>${['Registered', 'Pending', 'Opposed', 'Refused', 'Expired'].map((s) => `<option ${regQuery.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
        <div class="field"><label for="roffice">Territory</label><select id="roffice"><option value="">All registries</option>${offices.map((o) => `<option ${regQuery.office === o ? 'selected' : ''}>${o}</option>`).join('')}</select></div>
        <div class="field"><label for="rowner">Owner</label><input id="rowner" value="${esc(regQuery.owner)}" placeholder="owner name" /></div>
        <div class="field"><label for="rfrom">Filed from / to</label><div class="row" style="flex-wrap:nowrap"><input id="rfrom" type="date" value="${esc(regQuery.from)}" /><input id="rto" type="date" value="${esc(regQuery.to)}" /></div></div>
      </div>
      <div class="row"><button type="submit">Search</button><button type="button" class="ghost" id="saveSearch">Save search</button><button type="button" class="ghost" id="clearSearch">Clear</button></div>
    </form>
    ${saved.length ? `<div class="card flat"><b class="small">Saved searches</b><div class="toggles" style="margin-top:.4rem">${saved.map((s) => `<span class="chip"><a href="#/register?${new URLSearchParams(s.query)}">${esc(s.name)}</a> <a href="#" data-del="${esc(s.id)}" title="Delete">×</a></span>`).join('')}</div></div>` : ''}
    <div class="table-wrap"><table><thead><tr><th>Mark</th><th>Registry</th><th>Status</th><th>Classes</th><th>Owner</th><th>Filed</th><th>Match</th><th></th></tr></thead><tbody>
      ${results.slice(0, 100).map(({ m, score, how }) => `<tr><td><a href="#/mark/${esc(m.id)}"><b>${esc(m.mark)}</b></a><br><span class="tiny mono muted">${esc(m.id)}</span></td><td>${m.office}</td><td>${esc(m.status)}</td><td>${m.classes.join(', ')}</td><td><a href="#/owner/${m.owner}">${esc(OWNER[m.owner].name)}</a></td><td>${m.filed}</td><td class="small">${regQuery.q ? `${pct(score)} ${esc(how)}` : ''}</td><td><button class="ghost sm" data-short="${esc(m.id)}">+ Shortlist</button></td></tr>`).join('') || `<tr><td colspan="8" class="empty">No records match. That is a statement about this register as of its snapshot date, not about the world.</td></tr>`}
    </tbody></table></div>
    ${results.length > 100 ? `<p class="tiny muted">Showing 100 of ${results.length}.</p>` : ''}`,
    mount() {
      const read = () => Object.assign(regQuery, { q: $('#rq').value, mode: $('#rmode').value, cls: $('#rcls').value, status: $('#rstatus').value, office: $('#roffice').value, owner: $('#rowner').value, from: $('#rfrom').value, to: $('#rto').value });
      $('#regForm').onsubmit = (e) => { e.preventDefault(); read(); render(); };
      $('#clearSearch').onclick = () => { Object.keys(regQuery).forEach((k) => { regQuery[k] = k === 'mode' ? 'fuzzy' : ''; }); go('#/register'); render(); };
      $('#saveSearch').onclick = () => {
        read();
        modal(`<h3>Save this search</h3><div class="field"><label for="ssName">Name</label><input id="ssName" value="${esc(regQuery.q || 'Search')}" /></div><div class="row"><button id="ssSave">Save search</button><button class="ghost" data-close>Cancel</button></div>`, () => {
          $('#ssSave').onclick = () => { const name = $('#ssName').value.trim() || 'Search'; S.saveSearch(u.email, name, { ...regQuery }); closeModal(); toast(`Saved "${name}".`); render(); };
        });
      };
      $$('[data-del]').forEach((a) => { a.onclick = (e) => { e.preventDefault(); S.deleteSearch(a.dataset.del); render(); }; });
      bindShortlist();
    },
  };
}

function bindShortlist() {
  const u = S.currentUser();
  $$('[data-short]').forEach((b) => { b.onclick = () => {
    const lists = S.shortlistsFor(u.email).map((l) => l.name);
    modal(`<h3>Add to shortlist</h3><div class="field"><label for="slName">Shortlist</label><input id="slName" list="slOptions" value="${esc(lists[0] || 'Watch list')}" /><datalist id="slOptions">${lists.map((l) => `<option value="${esc(l)}">`).join('')}</datalist></div><div class="row"><button id="slAdd">Add</button><button class="ghost" data-close>Cancel</button></div>`, () => {
      $('#slAdd').onclick = () => { const n = $('#slName').value.trim() || 'Watch list'; S.addToShortlist(u.email, n, b.dataset.short); closeModal(); toast(`Added to "${n}".`); };
    });
  }; });
}

function viewMark(id) {
  const m = MARK[id];
  if (!m) return { html: `<div class="empty">No record ${esc(id)} in this register.</div>` };
  const o = OWNER[m.owner];
  const snap = snapshots()[m.office];
  return {
    html: `
    <a href="#/register" class="small no-print">← Register</a>
    <div class="card">
      <div class="row between"><div><p class="hero-tag">${esc(m.office)} · ${esc(m.id)}</p><h1>${esc(m.mark)}</h1></div>
        <div class="row"><span class="chip">${esc(m.status)}</span><button class="ghost sm" data-short="${esc(m.id)}">+ Shortlist</button></div></div>
      <dl class="kv">
        <dt>Owner</dt><dd><a href="#/owner/${o.id}">${esc(o.name)}</a> (${esc(o.country)})</dd>
        <dt>Filed</dt><dd>${esc(m.filed)}</dd>
        <dt>Classes</dt><dd>${m.classes.join(', ')}</dd>
        ${m.designations ? `<dt>Madrid designations</dt><dd>${m.designations.join(', ')}</dd>` : ''}
        ${m.refusal ? `<dt>Refusal</dt><dd>${esc(m.refusal.ground)} · case <span class="mono">${esc(m.refusal.case)}</span></dd>` : ''}
        <dt>Provenance</dt><dd class="small">${esc(snap.connector)} · ${esc(snap.file)} · ${esc(snap.ingestRun)} · fetched ${dt(snap.fetchedAt)}</dd>
        <dt>Official entry</dt><dd class="small muted">Synthetic demo record, so there is no official entry to link to. In the product this links to the ${esc(m.office)} record and can refresh status on demand (EUIPO search API, USPTO TSDR).</dd>
      </dl>
    </div>
    <div class="grid g2">
      <div class="card"><h3>Goods and services</h3>${m.classes.map((c) => `<p><b>Class ${c}</b> · ${esc(D.NICE[c] || '')}<br>${m.goods[c] ? esc(m.goods[c]) : '<span class="badge warn">no goods text in the bulk data: class number only</span>'}</p>`).join('')}</div>
      <div class="card"><h3>Status history</h3><div class="table-wrap"><table><tbody>${m.history.map((h) => `<tr><td>${esc(h.date)}</td><td>${esc(h.event)}</td></tr>`).join('')}</tbody></table></div></div>
    </div>`,
    mount: bindShortlist,
  };
}

function viewOwner(id) {
  const o = OWNER[id];
  if (!o) return { html: `<div class="empty">Owner not found.</div>` };
  const offices = phase() >= 3 ? ['EUIPO', 'USPTO', 'WIPO'] : ['EUIPO', 'USPTO'];
  const marks = D.REGISTER.filter((m) => m.owner === id && offices.includes(m.office)).sort((a, b) => b.filed.localeCompare(a.filed));
  const fams = E.families(D.REGISTER).filter((f) => f.owner === id);
  const enf = E.enforcementSentence(o);
  const classes = [...new Set(marks.flatMap((m) => m.classes))].sort((a, b) => a - b);
  return {
    html: `
    <a href="#/register" class="small">← Register</a>
    <div class="card">
      <p class="hero-tag">Owner · ${esc(o.country)}</p><h1>${esc(o.name)}</h1>
      ${o.aliases.length ? `<p class="small">Entity resolution merged ${o.aliases.length + 1} spellings into this owner: ${[o.name, ...o.aliases].map(esc).join(' · ')}</p>` : ''}
      <div class="grid g3" style="margin-top:.6rem">
        <div><div class="stat">${marks.length}</div><div class="stat-label">marks on record</div></div>
        <div><div class="stat">${marks.filter(E.isLive).length}</div><div class="stat-label">live</div></div>
        <div><div class="stat">${classes.length}</div><div class="stat-label">classes: ${classes.join(', ')}</div></div>
      </div>
    </div>
    ${phase() >= 3 ? `<div class="card"><h3>Enforcement behaviour</h3><p>${esc(enf.text)}</p>${enf.active ? '<span class="badge bad">active enforcer: can raise a verdict by one tier, never create one</span>' : ''}</div>` : ''}
    ${fams.length ? `<div class="card"><h3>Families of marks</h3>${fams.map((f) => `<p>${esc(f.root)}…: ${f.marks.map(esc).join(', ')}</p>`).join('')}</div>` : ''}
    <div class="table-wrap"><table><thead><tr><th>Mark</th><th>Registry</th><th>Classes</th><th>Status</th><th>Filed</th></tr></thead><tbody>
    ${marks.map((m) => `<tr><td><a href="#/mark/${esc(m.id)}">${esc(m.mark)}</a></td><td>${m.office}</td><td>${m.classes.join(', ')}</td><td>${esc(m.status)}</td><td>${m.filed}</td></tr>`).join('')}
    </tbody></table></div>`,
  };
}

function viewShortlists() {
  const u = S.currentUser();
  const lists = S.shortlistsFor(u.email);
  return {
    html: `<h1>Shortlists</h1><p class="muted">Work in progress that survives the session.</p>
    ${lists.length ? lists.map((l) => `<div class="card"><h3>${esc(l.name)}</h3>${l.marks.length ? `<div class="table-wrap"><table><tbody>${l.marks.map((id) => { const m = MARK[id]; return `<tr><td><a href="#/mark/${esc(id)}">${esc(m.mark)}</a></td><td>${m.office}</td><td>${esc(m.status)}</td><td>${m.classes.join(', ')}</td><td>${esc(OWNER[m.owner].name)}</td><td><button class="ghost sm" data-rm="${esc(l.name)}::${esc(id)}">Remove</button></td></tr>`; }).join('')}</tbody></table></div>` : '<p class="muted small">Empty.</p>'}</div>`).join('')
      : `<div class="card empty">No shortlists yet. Add marks from the <a href="#/register">register</a>.</div>`}`,
    mount() { $$('[data-rm]').forEach((b) => { b.onclick = () => { const [n, id] = b.dataset.rm.split('::'); S.removeFromShortlist(u.email, n, id); render(); }; }); },
  };
}

// ---------------------------------------------------------------- billing

function viewBilling() {
  const u = S.currentUser();
  const b = S.balance(u.email);
  const sub = S.get().subscriptions[u.email];
  const trialLeft = u.trialEndsAt ? Math.ceil((u.trialEndsAt - Date.now()) / 86400000) : null;
  const myHooks = S.get().webhooks.filter((w) => !w.event || w.event.data.email === u.email).slice(0, 8);
  return {
    html: `
    <h1>Billing</h1>
    <p class="muted">The billing unit is a screening run. Packs and plans sit on the same credit ledger, so moving from a pack to a plan needs no migration. No card details reach ClearMark: checkout and the billing portal are hosted by Stripe.</p>
    <div class="grid g4">
      <div class="card"><div class="stat">${b.total}</div><div class="stat-label">runs left</div></div>
      <div class="card"><div class="stat">${b.trial}</div><div class="stat-label">trial${trialLeft !== null ? (trialLeft > 0 ? `, ends in ${trialLeft} day(s)` : ', ended') : ''}</div></div>
      <div class="card"><div class="stat">${b.plan}</div><div class="stat-label">plan allowance${sub ? `, ${esc(S.PRODUCTS[sub.productId].label)} · ${esc(sub.status)}` : ''}</div></div>
      <div class="card"><div class="stat">${b.pack + b.grant}</div><div class="stat-label">packs and grants, no expiry</div></div>
    </div>
    ${sub && sub.status !== 'active' ? `<div class="notice ${sub.status === 'read_only' ? 'bad' : 'warn'}">${sub.status === 'past_due' ? 'Your last payment failed. Stripe will retry on its schedule.' : 'Your subscription is unpaid, so the account is read-only: the register and past reports stay visible, new screening runs stop.'}</div>` : ''}
    <h2 style="margin-top:1rem">Packs</h2>
    <div class="grid g2">${Object.entries(S.PRODUCTS).filter(([, p]) => p.kind === 'pack').map(([id, p]) => productCard(id, p)).join('')}</div>
    <h2 style="margin-top:1rem">Plans</h2>
    <div class="grid g2">${Object.entries(S.PRODUCTS).filter(([, p]) => p.kind === 'plan').map(([id, p]) => productCard(id, p, sub)).join('')}</div>
    ${sub ? `<div class="card"><h3>Stripe customer portal (simulated)</h3><p class="small muted">Invoices, payment methods and cancellation live in Stripe's portal. These buttons simulate the events it would send.</p>
      <div class="row"><button class="ghost sm" id="renew">Simulate renewal (invoice.paid)</button><button class="ghost sm" id="fail">Simulate failed payment</button><button class="ghost sm" id="recover">Simulate payment recovered</button></div></div>` : ''}
    <div class="grid g2">
      <div class="card"><h3>Credit ledger</h3><p class="tiny muted">Every movement, with who, how many, when and why.</p>
        <div class="table-wrap"><table><thead><tr><th>When</th><th>Change</th><th>Bucket</th><th>Why</th></tr></thead><tbody>
        ${S.ledgerFor(u.email).slice(0, 25).map((l) => `<tr><td class="tiny">${dt(l.at)}</td><td class="num">${l.delta > 0 ? '+' : ''}${l.delta}</td><td>${esc(l.bucket)}</td><td class="small">${esc(l.reason)}<br><span class="tiny muted">${esc(l.kind)} · by ${esc(l.by)}</span></td></tr>`).join('')}
        </tbody></table></div></div>
      <div class="card"><h3>Webhook log</h3><p class="tiny muted">Signature-verified and processed idempotently by event id. Replay one to see a retried event refused.</p>
        <div class="table-wrap"><table><thead><tr><th>Event</th><th>Outcome</th><th></th></tr></thead><tbody>
        ${myHooks.map((w) => `<tr><td class="small"><span class="mono tiny">${esc(w.id)}</span><br>${esc(w.type)}</td><td class="small">${esc(w.outcome)}</td><td>${w.event ? `<button class="ghost sm" data-replay="${esc(w.id)}">Replay</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="3" class="muted small">No events yet.</td></tr>'}
        </tbody></table></div></div>
    </div>`,
    mount() {
      $$('[data-buy]').forEach((btn) => { btn.onclick = () => stripeCheckout(btn.dataset.buy); });
      $('#renew') && ($('#renew').onclick = () => { S.renewPlan(u.email); toast('Renewal processed: allowance reset for the new period.'); render(); });
      $('#fail') && ($('#fail').onclick = () => { S.paymentFailed(u.email); render(); });
      $('#recover') && ($('#recover').onclick = () => { S.paymentRecovered(u.email); render(); });
      $$('[data-replay]').forEach((btn) => { btn.onclick = () => { const r = S.replayWebhook(btn.dataset.replay); toast(r?.duplicate ? 'Duplicate event ignored: no second grant.' : 'Processed.'); render(); }; });
    },
  };
}
function productCard(id, p, sub) {
  const current = sub?.productId === id;
  return `<div class="card"><div class="row between"><h3 style="margin:0">${esc(p.label)}</h3><span class="stat" style="font-size:1.3rem">${eur(p.price)}${p.interval ? '<span class="small muted">/mo</span>' : ''}</span></div>
    <p class="small">${p.runs} screening runs${p.interval ? ' each month, reset at the start of each period' : ', no expiry'} · ${eur(p.price / p.runs)} per run</p>
    <p class="small muted">${esc(p.blurb)}. Register and past reports open throughout.</p>
    <button data-buy="${id}" ${current ? 'disabled' : ''}>${current ? 'Current plan' : p.kind === 'pack' ? 'Buy with Stripe Checkout' : 'Subscribe with Stripe Billing'}</button></div>`;
}
function stripeCheckout(id) {
  const p = S.PRODUCTS[id];
  const u = S.currentUser();
  modal(`<p class="hero-tag">Stripe Checkout · simulated test mode</p><h3>${esc(p.label)}: ${eur(p.price)}${p.interval ? ' per month' : ''}</h3>
    <p class="small muted">In the product this is Stripe's hosted page: cards, iDEAL and SEPA direct debit, with Stripe Tax handling EU VAT and reverse charge. ClearMark only receives the signed webhook.</p>
    <div class="field"><label>Email</label><input value="${esc(u.email)}" disabled /></div>
    <div class="field"><label>Payment method</label><select><option>Card (test 4242 4242 4242 4242)</option><option>iDEAL</option><option>SEPA direct debit</option></select></div>
    <div class="row"><button id="pay">Pay ${eur(p.price)}</button><button class="ghost" data-close>Cancel</button></div>`, () => {
    $('#pay').onclick = () => { const r = S.checkout(u.email, id); closeModal(); toast(`Webhook ${r.log.id} verified: ${r.log.outcome}.`); render(); };
  });
}

// ---------------------------------------------------------------- admin

const ADMIN_TABS = [['overview', 'Analytics'], ['users', 'Organisations and users'], ['invites', 'Invites'], ['credits', 'Credits'], ['trials', 'Trials'], ['usage', 'Usage and limits'], ['reports', 'Reports'], ['cost', 'Cost'], ['outbox', 'Email outbox'], ['platform', 'Platform']];

function viewAdmin(tab = 'overview') {
  const u = S.currentUser();
  if (u.role !== 'admin') return { html: `<div class="empty">Admins only.</div>` };
  const nav = `<div class="tabs">${ADMIN_TABS.map(([k, l]) => `<a href="#/admin/${k}" class="${tab === k ? 'on' : ''}">${l}</a>`).join('')}</div>`;
  const body = ({ overview: adminOverview, users: adminUsers, invites: adminInvites, credits: adminCredits, trials: adminTrials, usage: adminUsage, reports: adminReports, cost: adminCost, outbox: adminOutbox, platform: adminPlatform }[tab] || adminOverview)();
  return { html: `<h1>Admin</h1><p class="muted small">Includes seeded demo activity so the dashboards have history. Events are recorded server-side in the product: no third-party analytics tool.</p>${nav}${body.html}`, mount: body.mount };
}
const bars = (obj, label = (k) => k) => { const max = Math.max(1, ...Object.values(obj)); return Object.entries(obj).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="bar-row"><span>${esc(label(k))}</span>${meter(v / max)}<span class="num">${v}</span></div>`).join('') || '<p class="muted small">No data yet.</p>'; };

function adminOverview() {
  const a = S.analytics();
  return { html: `
    <div class="grid g4">
      <div class="card"><div class="stat">${a.accepted}/${a.invites}</div><div class="stat-label">Do invites land? Accepted of sent; ${a.active} became active</div></div>
      <div class="card"><div class="stat">${a.medianHoursToFirst === null ? '—' : `${Math.round(a.medianHoursToFirst)}h`}</div><div class="stat-label">Do people start? Median signup to first screening; ${pct(a.shareWithinWeek)} screen within a week</div></div>
      <div class="card"><div class="stat">${a.perOrgPerWeek.toFixed(1)}</div><div class="stat-label">Do they come back? Screenings per organisation per week; ${pct(a.repeatShare)} repeat</div></div>
      <div class="card"><div class="stat">${pct(a.trialToPaid)}</div><div class="stat-label">Does it convert? ${a.converted} of ${a.trialUsers} trial users paid</div></div>
    </div>
    <div class="grid g3">
      <div class="card"><h3>What do they screen? Markets</h3>${bars(a.markets)}</div>
      <div class="card"><h3>Classes</h3>${bars(a.classes, (k) => `${k} · ${D.NICE[k] || ''}`)}</div>
      <div class="card"><h3>Sectors</h3>${bars(a.sectors, (k) => D.SECTORS[k]?.label || k)}</div>
    </div>
    <div class="grid g3">
      <div class="card"><h3>What do they get back?</h3>${bars(a.verdicts)}<p class="small" style="margin-top:.5rem">${a.exports} reports exported · ${a.handoffs} counsel handoffs</p></div>
      <div class="card"><h3>Screenings by week</h3>${bars(Object.fromEntries(Object.entries(a.weeks).sort((x, y) => x[0] - y[0]).map(([w, v]) => [w === '0' ? 'this week' : `${w} wk ago`, v])))}</div>
      <div class="card"><h3>What does it cost?</h3><div class="stat">${eur(a.costPerRun)}</div><div class="stat-label">crawl and model cost per report</div><p class="small" style="margin-top:.5rem">${eur(a.revenue)} revenue vs ${eur(a.cost)} variable cost across ${a.runs} runs: ${a.revenue ? pct(1 - a.cost / a.revenue) : '—'} gross margin on usage.</p></div>
    </div>
    <div class="card"><h3>Invites by sender</h3><div class="table-wrap"><table><thead><tr><th>Sender</th><th class="num">Sent</th><th class="num">Accepted</th></tr></thead><tbody>${Object.entries(a.bySender).map(([s, v]) => `<tr><td>${esc(s)}</td><td class="num">${v.sent}</td><td class="num">${v.accepted}</td></tr>`).join('')}</tbody></table></div></div>` };
}

function adminUsers() {
  const users = Object.values(S.get().users);
  return { html: `
    <div class="card"><div class="field"><label for="ufind">Find by email address</label><input id="ufind" placeholder="name@company.com" /></div></div>
    <div class="table-wrap"><table><thead><tr><th>Email</th><th>Organisation</th><th>Role</th><th>Status</th><th class="num">Runs left</th><th>Joined</th><th></th></tr></thead><tbody id="utable">
    ${users.map((x) => `<tr data-email="${esc(x.email)}"><td>${esc(x.email)}</td><td>${esc(x.org)}</td><td>${esc(x.role)}</td><td><span class="badge ${x.status === 'active' ? 'ok' : 'bad'}">${esc(x.status)}</span></td><td class="num">${S.balance(x.email).total}</td><td>${day(x.createdAt)}</td>
      <td>${x.role === 'admin' ? '' : `<button class="ghost sm" data-susp="${esc(x.email)}">${x.status === 'active' ? 'Suspend' : 'Restore'}</button>`}</td></tr>`).join('')}
    </tbody></table></div>`,
    mount() {
      $('#ufind').oninput = (e) => { const q = e.target.value.toLowerCase(); $$('#utable tr').forEach((tr) => { tr.hidden = !tr.dataset.email.includes(q); }); };
      $$('[data-susp]').forEach((b) => { b.onclick = () => { const x = S.get().users[b.dataset.susp]; S.setUserStatus(x.email, x.status === 'active' ? 'suspended' : 'active', S.currentUser().email); render(); }; });
    } };
}

function adminInvites() {
  const inv = S.get().invites;
  return { html: `
    <form id="invForm" class="card"><h3>Send an invite</h3>
      <div class="grid g4">
        <div class="field" style="grid-column:span 2"><label for="iemail">Email address</label><input id="iemail" type="email" required placeholder="founder@brand.com" /></div>
        <div class="field"><label for="iruns">Trial runs</label><input id="iruns" type="number" min="1" value="5" /></div>
        <div class="field"><label for="idays">Trial days</label><input id="idays" type="number" min="1" value="14" /></div>
        <div class="field"><label for="iexp">Invite expires after (days)</label><input id="iexp" type="number" min="1" value="14" /></div>
      </div>
      <button type="submit">Send invite through Brevo</button> <span id="invMsg" class="small"></span>
    </form>
    <div class="table-wrap"><table><thead><tr><th>Email</th><th>Trial</th><th>Sent</th><th>Expires</th><th>Status</th><th></th></tr></thead><tbody>
    ${inv.map((i) => { const exp = i.status === 'sent' && i.expiresAt < Date.now(); return `<tr><td>${esc(i.email)}</td><td>${i.runs} runs · ${i.days} days</td><td>${day(i.at)} by ${esc(i.sentBy)}</td><td>${day(i.expiresAt)}</td><td><span class="badge ${i.status === 'accepted' ? 'ok' : i.status === 'sent' && !exp ? 'warn' : ''}">${exp ? 'expired' : esc(i.status)}</span></td><td>${i.status === 'sent' && !exp ? `<button class="danger sm" data-revoke="${esc(i.id)}">Revoke</button>` : ''}</td></tr>`; }).join('')}
    </tbody></table></div>`,
    mount() {
      $('#invForm').onsubmit = (e) => { e.preventDefault(); const r = S.createInvite({ email: $('#iemail').value, runs: $('#iruns').value, days: $('#idays').value, expiryDays: $('#iexp').value }, S.currentUser().email); if (!r.ok) $('#invMsg').textContent = r.error; else { toast(`Invite sent to ${r.invite.email}.`); render(); } };
      $$('[data-revoke]').forEach((b) => { b.onclick = () => { S.revokeInvite(b.dataset.revoke, S.currentUser().email); render(); }; });
    } };
}

function adminCredits() {
  const led = S.get().ledger.filter((l) => !['reserve', 'consume', 'release'].includes(l.kind)).slice(0, 60);
  return { html: `
    <form id="credForm" class="card"><h3>Add or remove credits</h3><p class="small muted">Works on any email address, also before that person has signed up: credits wait on the address and land the first time it signs in.</p>
      <div class="grid g4">
        <div class="field" style="grid-column:span 2"><label for="cemail">Email address</label><input id="cemail" type="email" required /></div>
        <div class="field"><label for="cruns">Runs (negative to remove)</label><input id="cruns" type="number" value="5" /></div>
        <div class="field"><label for="creason">Why</label><input id="creason" placeholder="e.g. pilot extension" /></div>
      </div>
      <button type="submit">Record grant</button> <span id="credMsg" class="small"></span>
    </form>
    <div class="card"><h3>Grant history</h3><div class="table-wrap"><table><thead><tr><th>When</th><th>Address</th><th>Change</th><th>Kind</th><th>By</th><th>Why</th></tr></thead><tbody>
    ${led.map((l) => `<tr><td class="tiny">${dt(l.at)}</td><td>${esc(l.email)}${S.get().users[l.email] ? '' : ' <span class="badge warn">not signed up</span>'}</td><td class="num">${l.delta > 0 ? '+' : ''}${l.delta}</td><td>${esc(l.kind)}</td><td>${esc(l.by)}</td><td class="small">${esc(l.reason)}</td></tr>`).join('')}
    </tbody></table></div></div>`,
    mount() {
      $('#credForm').onsubmit = (e) => { e.preventDefault(); const r = S.grantCredits($('#cemail').value, $('#cruns').value, S.currentUser().email, $('#creason').value); if (!r.ok) $('#credMsg').textContent = r.error; else { toast('Grant recorded.'); render(); } };
    } };
}

function adminTrials() {
  const users = Object.values(S.get().users).filter((x) => x.trialEndsAt);
  return { html: `<div class="table-wrap"><table><thead><tr><th>Email</th><th>Trial runs left</th><th>Total left</th><th>Ends</th><th>Paid?</th><th></th></tr></thead><tbody>
    ${users.map((x) => { const b = S.balance(x.email); const left = Math.ceil((x.trialEndsAt - Date.now()) / 86400000); const paid = S.get().events.some((e) => e.type === 'purchase' && e.email === x.email); return `<tr><td>${esc(x.email)}</td><td class="num">${b.trial}</td><td class="num">${b.total}</td><td>${day(x.trialEndsAt)} <span class="tiny muted">(${left > 0 ? `${left} days left` : 'ended'})</span></td><td>${paid ? '<span class="badge ok">converted</span>' : '<span class="badge">trial</span>'}</td>
      <td class="row"><button class="ghost sm" data-ext="${esc(x.email)}">Extend 7 days</button><button class="ghost sm" data-up="${esc(x.email)}">+5 runs</button></td></tr>`; }).join('')}
    </tbody></table></div>`,
    mount() {
      $$('[data-ext]').forEach((b) => { b.onclick = () => { S.extendTrial(b.dataset.ext, 7, S.currentUser().email); render(); }; });
      $$('[data-up]').forEach((b) => { b.onclick = () => { S.grantCredits(b.dataset.up, 5, S.currentUser().email, 'Trial upgraded by hand'); render(); }; });
    } };
}

function adminUsage() {
  const ev = S.get().events.filter((e) => e.type === 'screening_run');
  const orgs = {};
  ev.forEach((e) => { orgs[e.org] ||= { week: 0, total: 0 }; orgs[e.org].total++; if (e.at > Date.now() - 7 * 86400000) orgs[e.org].week++; });
  Object.values(S.get().users).forEach((x) => { orgs[x.org] ||= { week: 0, total: 0 }; });
  const limits = S.settings().orgWeeklyLimit;
  return { html: `<p class="small muted">Set screening limits per organisation and watch for abuse. A limit is checked before the crawl lane is touched.</p>
    <div class="table-wrap"><table><thead><tr><th>Organisation</th><th class="num">Runs this week</th><th class="num">Runs total</th><th>Weekly limit</th><th>Flag</th></tr></thead><tbody>
    ${Object.entries(orgs).map(([o, v]) => `<tr><td>${esc(o)}</td><td class="num">${v.week}</td><td class="num">${v.total}</td><td><div class="row" style="flex-wrap:nowrap"><input type="number" min="0" style="max-width:90px" value="${limits[o] || ''}" data-limit="${esc(o)}" placeholder="none" /><button class="ghost sm" data-setlimit="${esc(o)}">Set</button></div></td><td>${v.week >= 10 ? '<span class="badge bad">unusual volume</span>' : ''}</td></tr>`).join('')}
    </tbody></table></div>`,
    mount() { $$('[data-setlimit]').forEach((b) => { b.onclick = () => { const o = b.dataset.setlimit; S.setOrgLimit(o, $(`[data-limit="${CSS.escape(o)}"]`).value); toast('Limit saved.'); render(); }; }); } };
}

function adminReports() {
  const reps = S.get().reports;
  return { html: `<p class="small muted">Open any report with its evidence and audit log, for support and quality review.</p>
    ${reps.length ? `<div class="table-wrap"><table><thead><tr><th>Report</th><th>By</th><th>Names</th><th>Phase</th><th class="num">Cost</th><th>Created</th></tr></thead><tbody>
    ${reps.map((r) => `<tr><td><a href="#/report/${esc(r.id)}" class="mono">${esc(r.id)}</a></td><td>${esc(r.email)}</td><td>${r.candidates.map((c) => `${esc(c.name)}: ${esc(c.verdict.label)}`).join('<br>')}</td><td>${r.phase}</td><td class="num">${eur(r.cost)}</td><td>${dt(r.createdAt)}</td></tr>`).join('')}
    </tbody></table></div>` : '<div class="card empty">No live reports yet in this browser. Run a screening first.</div>'}` };
}

function adminCost() {
  const a = S.analytics();
  return { html: `<p class="small muted">Only the crawl provider and the company registers cost money per report; ingest, hosting and browsing are fixed costs. Margin per organisation:</p>
    <div class="table-wrap"><table><thead><tr><th>Organisation</th><th class="num">Runs</th><th class="num">Variable cost</th><th class="num">Revenue</th><th class="num">Cost per run</th><th class="num">Margin</th></tr></thead><tbody>
    ${Object.entries(a.costByOrg).map(([o, v]) => `<tr><td>${esc(o)}</td><td class="num">${v.runs}</td><td class="num">${eur(v.cost)}</td><td class="num">${eur(v.revenue)}</td><td class="num">${v.runs ? eur(v.cost / v.runs) : '—'}</td><td class="num">${v.revenue ? pct(1 - v.cost / v.revenue) : '<span class="muted">trial</span>'}</td></tr>`).join('')}
    </tbody></table></div>
    <div class="card" style="margin-top:1rem"><h3>Unit economics at illustrative prices</h3>
    <div class="table-wrap"><table><thead><tr><th>Product</th><th class="num">Price</th><th class="num">Runs</th><th class="num">Price per run</th><th class="num">Est. variable cost per run</th><th class="num">Gross margin if fully used</th></tr></thead><tbody>
    ${Object.values(S.PRODUCTS).map((p) => `<tr><td>${esc(p.label)}</td><td class="num">${eur(p.price)}</td><td class="num">${p.runs}</td><td class="num">${eur(p.price / p.runs)}</td><td class="num">${eur(S.RUN_COST_ESTIMATE)}</td><td class="num">${pct(1 - (S.RUN_COST_ESTIMATE * p.runs) / p.price)}</td></tr>`).join('')}
    </tbody></table></div><p class="tiny muted" style="margin-top:.5rem">Prices and the cost estimate are placeholders to set once the crawl provider's terms are confirmed (spec, "What we need from you" #1).</p></div>` };
}

function adminOutbox() {
  const msgs = S.get().outbox.slice(0, 40);
  return { html: `<p class="small muted">ClearMark's own emails go through Brevo: invite, sign-in link, credits added, credits running low, report ready. Payment receipts come from Stripe.</p>
    ${msgs.map((m) => `<details><summary>${dt(m.at)} · ${esc(m.template)} → ${esc(m.to)}: ${esc(m.subject)}</summary><p class="small">${esc(m.body)}</p>${m.token ? `<button class="ghost sm" data-link="${esc(m.token)}">Open this sign-in link</button>` : ''}</details>`).join('') || '<div class="card empty">Outbox empty.</div>'}`,
    mount() { $$('[data-link]').forEach((b) => { b.onclick = () => finishSignIn(b.dataset.link); }); } };
}

function adminPlatform() {
  const s = S.settings();
  return { html: `
    <div class="card"><h3>Delivery phase</h3><p class="small muted">Switch on what each phase delivers, to show what a customer gets at the end of it.</p>
      <div class="grid g3">${[1, 2, 3].map((p) => `<label class="card flat" style="cursor:pointer;margin:0"><input type="radio" name="phase" value="${p}" ${s.phase === p ? 'checked' : ''} style="width:auto" /> <b>${esc(PHASE_LABEL[p])}</b><br><span class="small muted">${{ 1: 'Web crawl and scoring, report, admin, invites and credits, trials, analytics, Stripe.', 2: 'EUIPO and USPTO mirrored, the five verdict tiers, register search, mark and owner pages.', 3: 'Grounds, coexistence, language, company registers, WIPO Madrid, opposition data.' }[p]}</span></label>`).join('')}</div></div>
    <div class="card"><h3>Sources</h3>
      <div class="table-wrap"><table><thead><tr><th>Source</th><th>Connector</th><th>Cadence</th><th>Fetched at</th><th>From phase</th></tr></thead><tbody>
      ${Object.entries(snapshots()).map(([k, v]) => `<tr><td>${k}</td><td>${esc(v.connector)}</td><td>${{ EUIPO: 'daily bulk', USPTO: 'daily bulk', WIPO: 'licensed bulk', CRAWL: 'per run, live', COMPANIES: 'per run, metered' }[k]}</td><td>${dt(v.fetchedAt)}</td><td>${v.phase}</td></tr>`).join('')}
      </tbody></table></div>
      <div class="grid g2" style="margin-top:.8rem">
        <div class="field"><label for="stale">Simulate stale register snapshots (days)</label><input id="stale" type="number" min="0" value="${s.staleDays}" /><p class="tiny muted">Freshness is disclosed everywhere, and stale data lowers confidence (R7).</p></div>
        <div class="field"><label><input type="checkbox" id="rdap" ${s.liveRdap ? 'checked' : ''} style="width:auto" /> Live RDAP check for .com domains</label><p class="tiny muted">Calls Verisign's public RDAP service from the browser. If it does not answer, the check is marked as failed and confidence drops, rather than the check quietly vanishing.</p></div>
      </div>
      <button id="savePlatform">Save</button></div>
    <div class="card"><h3>Demo data</h3><p class="small muted">Clears accounts, ledger, reports and events in this browser and restores the seeded state.</p><button class="danger" id="resetAll">Reset demo</button></div>`,
    mount() {
      $('#savePlatform').onclick = () => { S.updateSettings({ phase: Number($('input[name=phase]:checked').value), staleDays: Math.max(0, Number($('#stale').value) || 0), liveRdap: $('#rdap').checked }); toast('Platform settings saved.'); render(); };
      $('#resetAll').onclick = () => modal(`<h3>Reset the demo?</h3><p>This clears accounts, the credit ledger, reports and events in this browser and restores the seeded state.</p><div class="row"><button class="danger" id="resetYes">Reset demo</button><button class="ghost" data-close>Keep my data</button></div>`, () => {
        $('#resetYes').onclick = () => { closeModal(); S.reset(); go('#/signin'); toast('Demo reset.'); };
      });
    } };
}

// ---------------------------------------------------------------- router

function render() {
  const [path, query = ''] = route.slice(1).split('?');
  const parts = path.split('/').filter(Boolean);
  const params = new URLSearchParams(query);
  const u = S.currentUser();
  let view;
  if (!u) { route = '#/signin'; view = viewSignIn(); }
  else {
    switch (parts[0]) {
      case 'report': view = viewReport(parts[1]); break;
      case 'reports': view = viewReports(); break;
      case 'register': view = viewRegister(params); break;
      case 'mark': view = viewMark(parts[1]); break;
      case 'owner': view = viewOwner(parts[1]); break;
      case 'shortlists': view = viewShortlists(); break;
      case 'billing': view = viewBilling(); break;
      case 'admin': view = viewAdmin(parts[1]); break;
      default: view = viewScreen();
    }
  }
  renderTop();
  $('#view').innerHTML = view.html;
  view.mount?.();
  window.scrollTo(0, 0);
}

S.init();
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#/"]');
  if (!a) return;
  e.preventDefault();
  closeModal();
  go(a.getAttribute('href'));
});
render();
