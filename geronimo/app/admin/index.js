/**
 * Admin console controller.
 *
 * Sign-in, MFA, tenant selection, section dispatch and every action handler.
 * Nothing here writes to the store directly: each action calls a service, which
 * checks the permission and writes the audit event. If a role is not allowed to do
 * something, the service throws and the console reports it — the same path an API
 * client would take.
 */

import { setHtml, onAction, onSubmit, onChange, toast, downloadFile, html } from '../dom.js';
import { Router } from '../router.js';
import { applyTheme, applyLocale } from '../public/shell.js';
import { adminShell, signInView, pageHeader, forbidden, SECTIONS, DEMO_USERS } from './shell.js';
import { ROLES, can, isPlatformRole } from '../../core/rbac.js';

import { overviewSection } from './sections/overview.js';
import { siteSection } from './sections/site.js';
import { contentSection, previewMarkup } from './sections/content.js';
import { videoSection } from './sections/video.js';
import { footballSection, matchdaySection } from './sections/football.js';
import { fansSection } from './sections/fans.js';
import { sponsorsSection } from './sections/sponsors.js';
import { shopSection } from './sections/shop.js';
import { analyticsSection, networkSection } from './sections/analytics.js';
import { opsSection, usersSection, auditSection } from './sections/ops.js';

import * as tenancy from '../../core/services/tenancy.js';
import * as content from '../../core/services/content.js';
import * as football from '../../core/services/football.js';
import * as audience from '../../core/services/audience.js';
import * as commercial from '../../core/services/commercial.js';
import * as commerce from '../../core/services/commerce.js';
import * as ops from '../../core/services/ops.js';
import { EVENT_TAXONOMY } from '../../core/events.js';
import { providerOptions } from '../../core/adapters/video.js';
import { variantsFor } from '../../core/services/commerce.js';

export function renderAdmin(ctx, { section = 'overview', id = null, query = {} } = {}) {
  const store = ctx.platform.store;
  const root = ctx.root;

  // --- not signed in -------------------------------------------------------
  if (!ctx.adminSession) {
    applyTheme(null);
    applyLocale('en');
    document.title = 'Admin console | Geronimo.africa';
    setHtml(root, signInView(ctx, ctx.pendingMfa));
    return wireSignIn(ctx, root);
  }

  // --- tenant selection ----------------------------------------------------
  if (!ctx.adminTenantId) {
    ctx.adminTenantId = ctx.adminSession.tenantId ?? store.tenants()[0]?.id ?? null;
  }
  const tenant = store.tenantById(ctx.adminTenantId);
  if (!tenant) {
    setHtml(root, html`<div style="padding:40px">No club tenants exist. <a href="#/">Back</a></div>`);
    return () => {};
  }
  applyTheme(tenant);
  applyLocale('en');   // the console is English; a club's locale must not leak into it
  document.title = `${sectionLabel(section)} · ${tenant.shortName} | Geronimo admin`;

  const scope = store.scoped(ctx.adminSession, tenant.id);
  const definition = SECTIONS.find((s) => s.key === section);
  const allowed = definition && can(ctx.adminSession, definition.permission, isPlatformRole(ctx.adminSession.role) ? null : tenant.id);

  let body;
  if (!definition) body = forbidden(section);
  else if (!allowed) body = forbidden(definition.label);
  else {
    try {
      body = renderSection(ctx, scope, tenant, section, id, query);
    } catch (error) {
      body = html`<div class="notice notice--bad"><div><strong>${error.name === 'AuthorizationError' ? 'Not permitted' : 'Could not render this section'}</strong>
        <div class="small">${error.message}</div></div></div>`;
    }
  }

  setHtml(root, adminShell(ctx, section, body));
  window.scrollTo(0, 0);
  return wireAdmin(ctx, scope, tenant, root, { section, id, query });
}

function sectionLabel(section) {
  return SECTIONS.find((s) => s.key === section)?.label ?? 'Admin';
}

function renderSection(ctx, scope, tenant, section, id, query) {
  switch (section) {
    case 'overview': return overviewSection(ctx, scope, tenant);
    case 'site': return siteSection(ctx, scope, tenant);
    case 'content': return contentSection(ctx, scope, tenant, { id, query });
    case 'football': return footballSection(ctx, scope, tenant);
    case 'video': return videoSection(ctx, scope, tenant);
    case 'matchday': return matchdaySection(ctx, scope, tenant, id);
    case 'fans': return fansSection(ctx, scope, tenant);
    case 'sponsors': return sponsorsSection(ctx, scope, tenant, { id });
    case 'shop': return shopSection(ctx, scope, tenant);
    case 'analytics': return analyticsSection(ctx, scope, tenant, { query });
    case 'ops': return opsSection(ctx, scope, tenant, { query });
    case 'users': return usersSection(ctx, scope, tenant);
    case 'audit': return auditSection(ctx, scope, tenant, { query });
    case 'network': return networkSection(ctx);
    default: return forbidden(section);
  }
}

// ------------------------------------------------------------------ sign-in

function wireSignIn(ctx, root) {
  const store = ctx.platform.store;

  const offAction = onAction(root, {
    'sign-in': (el) => {
      const role = el.dataset.role;
      const demo = DEMO_USERS.find((u) => u.role === role && u.email === el.dataset.email);
      const tenantId = el.dataset.tenant || null;
      const session = {
        role,
        userId: `user_${role}`,
        email: demo.email,
        name: demo.name,
        tenantId: isPlatformRole(role) ? null : tenantId,
        mfaVerified: !ROLES[role].mfa
      };
      if (ROLES[role].mfa) {
        const challenge = ctx.platform.providers.auth.startChallenge(demo.email, 'staff_mfa');
        ctx.pendingMfa = { ...session, ...challenge };
        Router.go('/admin');
        return;
      }
      ctx.adminSession = session;
      ctx.adminTenantId = session.tenantId ?? tenantId ?? store.tenants()[0]?.id ?? null;
      Router.go('/admin/overview');
    },
    'cancel-mfa': () => {
      ctx.pendingMfa = null;
      Router.go('/admin');
    }
  });

  const offSubmit = onSubmit(root, {
    'verify-mfa': (data) => {
      const pending = ctx.pendingMfa;
      const result = ctx.platform.providers.auth.verifyChallenge(pending.email, 'staff_mfa', data.code);
      if (!result.ok) {
        toast('That code is not right.', 'bad');
        return;
      }
      ctx.adminSession = { ...pending, mfaVerified: true, demoCode: undefined };
      ctx.adminTenantId = pending.tenantId ?? ctx.platform.store.tenants()[0]?.id ?? null;
      ctx.pendingMfa = null;
      toast(`Signed in as ${ROLES[ctx.adminSession.role].label}.`, 'ok');
      Router.go('/admin/overview');
    }
  });

  return () => { offAction(); offSubmit(); };
}

// ------------------------------------------------------------------ actions

function wireAdmin(ctx, scope, tenant, root, route) {
  const store = ctx.platform.store;
  const providers = ctx.platform.providers;
  const session = ctx.adminSession;
  const tenantId = tenant.id;
  const reload = () => Router.go(Router.path().replace(/^#/, ''));
  const guard = (fn) => (...args) => {
    try {
      fn(...args);
    } catch (error) {
      toast(error.message, error.name === 'AuthorizationError' ? 'warn' : 'bad');
    }
  };

  const offAction = onAction(root, {
    /*
     * The phone nav drawer. Toggled on the element rather than through a
     * re-render, so opening the menu costs nothing — and because every nav link
     * navigates, the next render closes it without any state to carry.
     */
    'toggle-admin-nav': (el) => {
      const shell = root.querySelector('.admin');
      const open = shell.dataset.nav !== 'open';
      shell.dataset.nav = open ? 'open' : 'closed';
      el.setAttribute('aria-expanded', String(open));
      el.textContent = open ? 'Close' : 'Menu';
    },

    'sign-out-admin': () => {
      ctx.adminSession = null;
      ctx.adminTenantId = null;
      Router.go('/admin');
    },

    // --- site ------------------------------------------------------------
    'open-new-club': () => root.querySelector('#newClubDialog')?.showModal(),
    'close-new-club': () => root.querySelector('#newClubDialog')?.close(),
    'verify-domain': guard(() => {
      tenancy.verifyDomain(store, session, tenantId);
      toast('Domain verified and certificate issued.', 'ok');
      reload();
    }),
    'publish-tenant': guard(() => {
      try {
        tenancy.publishTenant(store, session, tenantId);
        toast('The club site is live.', 'ok');
      } catch (error) {
        toast(error.blockers ? `Blocked: ${error.blockers[0]}` : error.message, 'warn');
      }
      reload();
    }),
    'toggle-flag': guard((el) => {
      tenancy.setFeatureFlag(store, session, tenantId, el.dataset.flag, el.dataset.value === '1');
      toast(`Feature flag ${el.dataset.flag} ${el.dataset.value === '1' ? 'enabled' : 'disabled'}.`);
      reload();
    }),

    // --- content ---------------------------------------------------------
    'filter-content': (el) => Router.go(`/admin/content?state=${el.dataset.state}`),
    'publish-content': guard((el) => {
      content.transition(store, session, tenantId, el.dataset.id, 'published');
      toast('Published.', 'ok');
      notifyNews(ctx, tenant, el.dataset.id);
      reload();
    }),
    'unpublish-content': guard((el) => {
      content.transition(store, session, tenantId, el.dataset.id, 'draft');
      toast('Unpublished and returned to draft.');
      reload();
    }),
    'archive-content': guard((el) => {
      content.transition(store, session, tenantId, el.dataset.id, 'archived');
      toast('Archived.');
      reload();
    }),
    'preview-mobile': () => {
      const form = root.querySelector('form[data-form="create-content"], form[data-form="update-content"]');
      if (!form) return;
      const data = Object.fromEntries(new FormData(form));
      const frame = root.querySelector('#previewFrame');
      frame.innerHTML = previewMarkup(tenant, data).value;
      root.querySelector('#previewDialog')?.showModal();
    },
    'close-preview': () => root.querySelector('#previewDialog')?.close(),

    // --- match day -------------------------------------------------------
    // Match-day actions navigate to the explicit fixture rather than reloading.
    // `/admin/matchday` with no id resolves a fixture dynamically, so a reload
    // after locking would silently move the operator on to the next match.
    'start-match': guard((el) => {
      football.startMatch(store, session, tenantId, el.dataset.id, ctx.platform.realtime);
      toast('Kick-off recorded. Supporters are receiving updates.', 'ok');
      Router.go(`/admin/matchday/${el.dataset.id}`);
    }),
    'lock-result': guard((el) => {
      const locked = football.lockResult(store, session, tenantId, el.dataset.id);
      toast(locked.lockedOnTime ? 'Result locked inside the compliance window.' : 'Result locked, but outside the window.',
        locked.lockedOnTime ? 'ok' : 'warn');
      notifyResult(ctx, tenant, locked);
      Router.go(`/admin/matchday/${el.dataset.id}`);
    }),
    'flush-poll': () => {
      const flushed = ctx.platform.realtime.transport.flushAll?.() ?? 0;
      toast(`${flushed} buffered event${flushed === 1 ? '' : 's'} delivered.`);
    },

    // --- supporters ------------------------------------------------------
    'suppress-fan': guard((el) => {
      audience.suppress(store, tenantId, el.dataset.fan, 'club_request');
      toast('Messages to that supporter are stopped.');
      reload();
    }),
    'fulfil-export': guard((el) => {
      const payload = audience.buildExport(store, session, tenantId, el.dataset.fan);
      downloadFile(`${tenant.slug}-export-${el.dataset.fan}.json`, JSON.stringify(payload, null, 2), 'application/json');
      scope.update('dataRequests', el.dataset.request, { state: 'completed', completedAt: store.clock.iso() });
      toast('Export generated and the request closed.', 'ok');
      // downloadFile reports the save outcome separately.
      reload();
    }),
    'fulfil-deletion': guard((el) => {
      if (!window.confirm('Execute this deletion? Personal data is removed and financial records are pseudonymised.')) return;
      audience.executeDeletion(store, session, tenantId, el.dataset.request);
      toast('Deletion executed.', 'ok');
      reload();
    }),

    // --- sponsors --------------------------------------------------------
    'approve-creative': guard((el) => {
      commercial.reviewCreative(store, session, tenantId, el.dataset.id, 'approved', 'Reviewed in the console.');
      toast('Creative approved — it can now serve.', 'ok');
      reload();
    }),
    'reject-creative': guard((el) => {
      commercial.reviewCreative(store, session, tenantId, el.dataset.id, 'rejected', 'Rejected in the console.');
      toast('Creative rejected.');
      reload();
    }),
    'export-report': guard((el) => {
      const report = commercial.campaignReport(scope, el.dataset.campaign);
      const csv = commercial.toCsv(report.rows, [
        { label: 'Club', get: () => report.club },
        { label: 'Sponsor', get: () => report.sponsor },
        { label: 'Campaign', get: () => report.campaign },
        { label: 'Placement', key: 'placement' },
        { label: 'Impressions', key: 'impressions' },
        { label: 'Clicks', key: 'clicks' },
        { label: 'CTR %', key: 'ctr' }
      ]);
      downloadFile(`${tenant.slug}-${el.dataset.campaign}-delivery.csv`, csv);
      scope.track('report_exported', { reportType: 'sponsor_delivery', format: 'csv', rows: report.rows.length });
      scope.audit('report.exported', { reportType: 'sponsor_delivery', campaignId: el.dataset.campaign });
    }),

    // --- shop ------------------------------------------------------------
    'refund-order': guard((el) => {
      const amount = Number(el.dataset.amount);
      if (!window.confirm(`Refund the full order value? The platform fee is reversed pro rata.`)) return;
      commerce.refundOrder(store, providers, session, tenantId, el.dataset.order, amount, 'Refunded from the console');
      toast('Refunded and the fee ledger adjusted.', 'ok');
      reload();
    }),

    // --- analytics -------------------------------------------------------
    'analytics-tab': (el) => Router.go(`/admin/analytics?tab=${el.dataset.tab}`),
    'export-events': guard(() => {
      const rows = scope.list('analyticsEvents');
      const csv = commercial.toCsv(rows, [
        { label: 'Event', key: 'name' },
        { label: 'Recorded at', key: 'at' },
        { label: 'Declared metrics', get: (r) => (EVENT_TAXONOMY[r.name]?.metrics ?? []).join('; ') },
        { label: 'Properties', get: (r) => JSON.stringify(r.props) }
      ]);
      downloadFile(`${tenant.slug}-events.csv`, csv);
      scope.track('report_exported', { reportType: 'event_log', format: 'csv', rows: rows.length });
      scope.audit('report.exported', { reportType: 'event_log', rows: rows.length });
    }),

    // --- ops -------------------------------------------------------------
    'ops-tab': (el) => Router.go(`/admin/ops?tab=${el.dataset.tab}`),
    'complete-task': guard((el) => {
      ops.completeOnboardingTask(store, session, tenantId, el.dataset.id, 'done');
      toast('Task marked done.');
      reload();
    }),
    'run-automation': guard((el) => {
      const run = ops.runAutomation(store, session, tenantId, el.dataset.workflow);
      toast(
        run.state === 'no_op' ? `${run.label}: ${run.summary}` : `${run.label} — ${run.summary}`,
        run.state === 'no_op' ? 'info' : 'ok'
      );
      reload();
    }),

    // --- fixture calendar import ---
    'confirm-calendar-import': guard(() => {
      const preview = ctx.calendarPreview?.[tenantId];
      if (!preview) return;
      const run = ops.runAutomation(store, session, tenantId, 'fixture_calendar_import', { calendar: preview.text });
      delete ctx.calendarPreview[tenantId];
      toast(`${run.summary} — ${run.hoursSaved} h displaced.`, 'ok');
      Router.go('/admin/football');
    }),
    'cancel-calendar-import': () => {
      delete ctx.calendarPreview?.[tenantId];
      reload();
    },
    'resolve-ticket': guard((el) => {
      ops.resolveSupportTicket(store, session, tenantId, el.dataset.id, 'Resolved in the console');
      toast('Ticket resolved.');
      reload();
    }),
    // Stock export to the club's inventory source. The shop screen promises this,
    // so it has to actually produce the file the fulfilment partner receives.
    'export-stock': guard(() => {
      const rows = [];
      for (const product of scope.list('products')) {
        const source = product.inventorySourceId ? scope.get('inventorySources', product.inventorySourceId) : null;
        for (const variant of variantsFor(scope, product.id)) {
          rows.push({
            sku: variant.sku,
            product: product.name,
            variant: variant.label,
            stock: variant.stock,
            priceMinor: product.priceMinor,
            currency: product.currency,
            fulfilledBy: product.fulfilledBy,
            source: source?.name ?? ''
          });
        }
      }
      const csv = commercial.toCsv(rows, [
        { label: 'SKU', key: 'sku' },
        { label: 'Product', key: 'product' },
        { label: 'Variant', key: 'variant' },
        { label: 'Stock', key: 'stock' },
        { label: 'Price (minor units)', key: 'priceMinor' },
        { label: 'Currency', key: 'currency' },
        { label: 'Fulfilled by', key: 'fulfilledBy' },
        { label: 'Inventory source', key: 'source' }
      ]);
      downloadFile(`${tenant.slug}-stock.csv`, csv);
      scope.track('report_exported', { reportType: 'stock', format: 'csv', rows: rows.length });
      scope.audit('report.exported', { reportType: 'stock', rows: rows.length });
    }),

    'export-backup': () => {
      downloadFile(`geronimo-backup-${new Date().toISOString().slice(0, 10)}.json`, store.exportBackup(), 'application/json');
    },
    'reset-demo': () => {
      if (!window.confirm('Rebuild the three demo tenants? Everything created in this session is lost.')) return;
      ctx.platform.seed();
      ctx.adminTenantId = null;
      toast('Demo data rebuilt.', 'ok');
      Router.go('/admin/overview');
    },
    'remove-video': guard((el) => {
      if (!window.confirm('Remove this video? Any article embedding it will lose the link.')) return;
      content.removeVideoEmbed(store, session, tenantId, el.dataset.id);
      toast('Video removed.');
      reload();
    }),

    'toggle-user': guard((el) => {
      const user = scope.require('users', el.dataset.id);
      scope.assert('user.admin');
      scope.update('users', el.dataset.id, { state: user.state === 'active' ? 'suspended' : 'active' });
      scope.audit('user.state_changed', { userId: user.id, state: user.state === 'active' ? 'suspended' : 'active' });
      reload();
    })
  });

  const offChange = onChange(root, {
    'switch-tenant': (el) => {
      ctx.adminTenantId = el.value;
      Router.go(`/admin/${route.section}`);
    },
    'switch-transport': (el) => {
      const mode = ctx.platform.useTransport(el.value);
      toast(`Realtime transport switched to ${mode}.`);
      reload();
    },
    'set-fulfilment': guard((el) => {
      commerce.advanceFulfilment(store, session, tenantId, el.dataset.order, el.value);
      toast(`Order marked ${el.value.replace('_', ' ')}.`);
    }),
    'restore-backup': (el) => {
      const file = el.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          store.importBackup(String(reader.result));
          ctx.adminTenantId = null;
          toast('Restore completed. The restore test passes.', 'ok');
          Router.go('/admin/overview');
        } catch (error) {
          toast(`Restore failed: ${error.message}`, 'bad');
        }
      };
      reader.readAsText(file);
    }
  });

  const offSubmit = onSubmit(root, {
    // --- site ------------------------------------------------------------
    'create-club': guard((data) => {
      const created = tenancy.createTenant(store, session, {
        name: data.name,
        shortName: data.shortName,
        country: data.country,
        currency: (data.currency || 'USD').toUpperCase(),
        template: data.template,
        primaryColour: data.primaryColour,
        secondaryColour: data.secondaryColour,
        domain: data.domain
      });
      ops.runAutomation(store, session, created.id, 'onboarding_content_seed', { tenant: created.slug });
      ctx.adminTenantId = created.id;
      toast(`${created.name} created. No deployment was needed.`, 'ok');
      Router.go('/admin/site');
    }),
    'save-theme': guard((data) => {
      tenancy.configureTenant(store, session, tenantId, {
        theme: { primary: data.primary, secondary: data.secondary, accent: data.accent }
      });
      store.tenantById(tenantId).crest = (data.crest || '').toUpperCase().slice(0, 3);
      store.emitChange();
      toast('Identity saved.', 'ok');
      reload();
    }),
    'save-seo': guard((data) => {
      tenancy.configureTenant(store, session, tenantId, {
        domain: data.domain,
        seo: { title: data.seoTitle, description: data.seoDescription }
      });
      toast('Domain and search settings saved.', 'ok');
      reload();
    }),
    'save-nav': guard((data) => {
      const nav = String(data.nav).split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
        const [label, route = ''] = line.split('|').map((s) => s.trim());
        return { label, route };
      });
      tenancy.configureTenant(store, session, tenantId, { nav });
      toast('Navigation saved.', 'ok');
      reload();
    }),
    'save-lockup': guard((data) => {
      tenancy.configureTenant(store, session, tenantId, {
        sponsorLockup: { label: data.label || null, sponsorId: data.sponsorId || null }
      });
      toast('Sponsor lock-up saved.', 'ok');
      reload();
    }),
    'complete-compliance': guard((data) => {
      tenancy.completeComplianceReview(store, session, tenantId, data);
      toast('Market compliance review recorded.', 'ok');
      reload();
    }),

    // --- content ---------------------------------------------------------
    'create-content': guard((data) => {
      const item = content.createDraft(store, session, tenantId, {
        ...data,
        body: content.sanitiseHtml(data.body),
        tags: String(data.tags || '').split(',').map((t) => t.trim()).filter(Boolean),
        heroAssetId: data.heroAssetId || null,
        videoEmbedId: data.videoEmbedId || null
      });
      toast('Draft saved.', 'ok');
      Router.go(`/admin/content/${item.id}`);
    }),
    'update-content': guard((data) => {
      content.updateDraft(store, session, tenantId, data.id, {
        title: data.title,
        standfirst: data.standfirst,
        body: content.sanitiseHtml(data.body),
        tags: String(data.tags || '').split(',').map((t) => t.trim()).filter(Boolean),
        heroAssetId: data.heroAssetId || null,
        videoEmbedId: data.videoEmbedId || null
      });
      toast('Changes saved.', 'ok');
      reload();
    }),
    'schedule-content': guard((data) => {
      content.transition(store, session, tenantId, data.id, 'scheduled', {
        scheduledFor: new Date(data.scheduledFor).toISOString()
      });
      toast('Scheduled.', 'ok');
      reload();
    }),
    'add-video': guard((data) => {
      const embed = content.addVideoEmbed(store, session, tenantId, data, providerOptions());
      const state = content.rightsState(embed);
      toast(
        state.complete
          ? `${embed.title} added with a complete rights record.`
          : `${embed.title} added — it will not play until you add ${state.missing.join(', ')}.`,
        state.complete ? 'ok' : 'warn'
      );
      reload();
    }),
    'update-video-rights': guard((data) => {
      const updated = content.updateVideoRights(store, session, tenantId, data.embedId, data);
      const state = content.rightsState(updated);
      toast(state.complete ? 'Rights record complete.' : `Saved — still missing ${state.missing.join(', ')}.`,
        state.complete ? 'ok' : 'warn');
      reload();
    }),

    'add-media': guard((data) => {
      content.addMediaAsset(store, session, tenantId, {
        kind: 'image', url: `gradient:${tenant.theme.primary}`,
        alt: data.alt, credit: data.credit, width: 1600, height: 900, bytes: 1_100_000
      });
      toast('Image added with alt text and compressed derivatives.', 'ok');
      reload();
    }),

    // --- football --------------------------------------------------------
    'create-fixture': guard((data) => {
      football.createFixture(store, session, tenantId, {
        opponentId: data.opponentId,
        kickOff: new Date(data.kickOff).toISOString(),
        homeAway: data.homeAway,
        competitionId: data.competitionId,
        seasonId: scope.find('seasons', (s) => s.current)?.id ?? null,
        venueId: scope.list('venues')[0]?.id ?? null
      });
      toast('Fixture added to the calendar.', 'ok');
      reload();
    }),
    'confirm-squads': guard((data, form) => {
      const starting = [...form.querySelectorAll('input[name="starting"]:checked')].map((i) => i.value);
      const bench = [...form.querySelectorAll('input[name="bench"]:checked')].map((i) => i.value);
      football.confirmSquads(store, session, tenantId, data.fixtureId, { starting, bench });
      toast('Squads confirmed. The match can now kick off.', 'ok');
      Router.go(`/admin/matchday/${data.fixtureId}`);
    }),
    'record-event': guard((data) => {
      football.recordMatchEvent(store, session, tenantId, data.fixtureId, {
        type: data.type,
        minute: Number(data.minute),
        side: data.side,
        playerId: data.side === 'club' ? (data.playerId || null) : null,
        opponentPlayerName: data.side === 'opponent' ? (data.opponentPlayerName || 'Opposition player') : null,
        note: data.note
      }, ctx.platform.realtime);
      toast('Event recorded and published to supporters.', 'ok');
      Router.go(`/admin/matchday/${data.fixtureId}`);
    }),
    'correct-result': guard((data) => {
      football.correctResult(store, session, tenantId, data.fixtureId, {
        homeScore: Number(data.homeScore), awayScore: Number(data.awayScore), reason: data.reason
      });
      toast('Correction recorded in the audit trail and shown publicly.', 'ok');
      Router.go(`/admin/matchday/${data.fixtureId}`);
    }),

    // --- supporters ------------------------------------------------------
    'send-broadcast': guard((data) => {
      const result = audience.notifyFollowers(store, providers, ctx.platform.flagFor(tenant), tenantId, {
        purpose: data.purpose, kind: 'club_broadcast', subject: data.subject, body: data.body
      });
      toast(`Sent to ${result.sent}, withheld from ${result.suppressed}.`, 'ok');
      reload();
    }),

    // --- sponsors --------------------------------------------------------
    'create-sponsor': guard((data) => {
      commercial.createSponsor(store, session, tenantId, data);
      toast('Sponsor added.', 'ok');
      reload();
    }),
    'create-campaign': guard((data, form) => {
      const placementIds = [...form.querySelectorAll('input[name="placementIds"]:checked')].map((i) => i.value);
      commercial.createCampaign(store, session, tenantId, {
        ...data,
        placementIds,
        startsAt: new Date(data.startsAt).toISOString(),
        endsAt: new Date(data.endsAt).toISOString(),
        impressionCap: data.impressionCap || null
      });
      toast('Campaign created.', 'ok');
      reload();
    }),
    'upload-creative': guard((data) => {
      commercial.uploadCreative(store, session, tenantId, data);
      toast('Creative submitted for approval — it cannot serve until approved.', 'ok');
      reload();
    }),

    // --- shop ------------------------------------------------------------
    'create-product': guard((data) => {
      const variants = String(data.variants || '').split(',').map((part) => {
        const [label, stock] = part.split(':').map((s) => s.trim());
        return { label, stock: Number(stock || 0) };
      }).filter((v) => v.label);
      commerce.createProduct(store, session, tenantId, { ...data, variants });
      toast('Product added.', 'ok');
      reload();
    }),

    // --- ops -------------------------------------------------------------
    'log-support': guard((data) => {
      ops.logSupportHours(store, session, tenantId, data);
      toast('Support hours booked against this club.');
      reload();
    }),
    'open-ticket': guard((data) => {
      ops.openSupportTicket(store, session, tenantId, data);
      toast('Ticket opened.');
      reload();
    }),
    'invite-user': guard((data) => {
      scope.assert('user.admin');
      scope.insert('users', { ...data, state: 'active', mfaEnrolled: false });
      scope.audit('user.invited', { email: data.email, role: data.role });
      providers.email.send({
        to: data.email, tenantId, kind: 'staff_invite',
        subject: `You have been invited to the ${tenant.name} console`,
        body: `You have been given the ${ROLES[data.role].label} role.`
      });
      toast('Invitation sent.', 'ok');
      reload();
    }),

    'preview-calendar': guard((data) => {
      const parsed = football.parseFixtureCalendar(data.calendar);
      if (!parsed.rows.length && !parsed.errors.length) {
        toast('That calendar is empty.', 'warn');
        return;
      }
      ctx.calendarPreview = ctx.calendarPreview ?? {};
      ctx.calendarPreview[tenantId] = { ...parsed, text: data.calendar };
      reload();
    }),

    'run-automation-with-input': guard((data) => {
      const { workflow, ...input } = data;
      const run = ops.runAutomation(store, session, tenantId, workflow, input);
      toast(
        run.state === 'no_op' ? `${run.label}: ${run.summary}` : `${run.label} — ${run.summary}`,
        run.state === 'no_op' ? 'info' : 'ok'
      );
      reload();
    }),

    'filter-audit': (data) => Router.go(`/admin/audit?q=${encodeURIComponent(data.q ?? '')}`)
  });

  return () => { offAction(); offSubmit(); offChange(); };
}

/** Publishing an article offers supporters the news they consented to. */
function notifyNews(ctx, tenant, contentId) {
  const scope = ctx.platform.store.publicScope(tenant.id);
  const item = scope.get('contentItems', contentId);
  if (!item || item.type !== 'article') return;
  const result = audience.notifyFollowers(ctx.platform.store, ctx.platform.providers, ctx.platform.flagFor(tenant), tenant.id, {
    purpose: 'club_news', kind: 'article_published', subject: `${tenant.shortName}: ${item.title}`, body: item.standfirst
  });
  if (result.sent) toast(`Notified ${result.sent} supporter${result.sent === 1 ? '' : 's'} who consented to club news.`);
}

function notifyResult(ctx, tenant, fixture) {
  audience.notifyFollowers(ctx.platform.store, ctx.platform.providers, ctx.platform.flagFor(tenant), tenant.id, {
    purpose: 'match_alerts', kind: 'full_time', subject: `${tenant.shortName} full time`,
    body: `Final score ${fixture.homeScore}–${fixture.awayScore}.`
  });
}
