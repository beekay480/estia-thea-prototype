import { importFixtureCalendar } from './football.js';
import { campaignReport } from './commercial.js';

/**
 * Operations & automation.
 *
 * Section 16 pillar H is funded in Release 1 "because it directly protects margin".
 * The measurable claim is support hours saved, so every automation run books the
 * hours it displaced and every manual intervention books the hours it consumed.
 */

export const ONBOARDING_TEMPLATE = [
  { key: 'contract', label: 'Signed order form and commercial terms filed', owner: 'commercial', automatable: false },
  { key: 'brand_assets', label: 'Crest, colours and sponsor lock-up received', owner: 'club', automatable: false },
  { key: 'content_migration', label: 'Content and squad migrated from templates', owner: 'cirq', automatable: true },
  { key: 'fixture_calendar', label: 'Season fixture calendar loaded', owner: 'club', automatable: true },
  { key: 'operators_named', label: 'Match operator and editor named and invited', owner: 'club', automatable: false },
  { key: 'training', label: 'Operator and editor training completed', owner: 'cirq', automatable: false },
  { key: 'compliance', label: 'Market launch checklist completed for the club country', owner: 'geronimo', automatable: false },
  { key: 'sponsor_inventory', label: 'Launch sponsor inventory allocated and creative approved', owner: 'commercial', automatable: false },
  { key: 'shop_catalogue', label: 'Shop catalogue and fulfilment source configured', owner: 'club', automatable: true },
  { key: 'go_live', label: 'Homepage published and domain secured', owner: 'cirq', automatable: true }
];

/**
 * CIRQ / Thriiv automation workflows.
 *
 * Each one performs actual work and reports how many units it handled. Hours are
 * then booked from what happened, not from a fixed estimate: a run that finds
 * nothing to do books nothing.
 *
 * That matters because "support hours saved" is one side of the margin gate in
 * section 10. An automation that credits itself for work it did not do makes the
 * margin look better than it is, which is precisely the number the gate exists to
 * catch. A flattering metric is worse than no metric.
 */
export const AUTOMATION_WORKFLOWS = {
  onboarding_content_seed: {
    label: 'Seed club content from templates',
    description: 'Creates the standard tag set and a welcome article draft for a new tenant.',
    unit: 'item',
    hoursPerUnit: 0.5,
    perform(ctx) {
      const { scope } = ctx;
      const created = [];
      const standardTags = ['team-news', 'matchday', 'community', 'academy', 'tickets'];
      for (const name of standardTags) {
        if (!scope.find('tags', (t) => t.name === name)) {
          scope.insert('tags', { name });
          created.push(`tag:${name}`);
        }
      }
      if (!scope.find('contentItems', (c) => c.slug === 'welcome')) {
        scope.insert('contentItems', {
          type: 'article',
          slug: 'welcome',
          title: `Welcome to the new ${scope.tenant.shortName} website`,
          standfirst: 'Everything from the club, in one place.',
          body: `<p>The club has a new official home. Fixtures, results, the match centre, team news and the club shop are all here.</p><p>Follow ${scope.tenant.name} to choose which updates you receive — and you can change or withdraw that at any time.</p>`,
          state: 'draft',
          tags: ['team-news'],
          authorName: 'Onboarding automation',
          history: [{ state: 'draft', at: scope.clock.iso(), by: 'automation' }]
        });
        created.push('article:welcome');
      }
      return { units: created.length, summary: created.length ? `Created ${created.join(', ')}.` : 'Nothing to create — content already seeded.' };
    }
  },

  fixture_calendar_import: {
    label: 'Import season fixture calendar',
    description: 'Turns a supplied fixture list into fixtures, opponents, competitions and venues.',
    unit: 'fixture',
    hoursPerUnit: 0.25,
    input: 'calendar',
    inputLabel: 'Fixture calendar',
    perform(ctx) {
      const { store, session, tenantId, input } = ctx;
      if (!input?.calendar?.trim()) throw new AutomationError('This workflow needs a fixture calendar to import.');
      const result = importFixtureCalendar(store, session, tenantId, input.calendar);
      const parts = [`${result.created.length} imported`];
      if (result.skipped.length) parts.push(`${result.skipped.length} already on the calendar`);
      if (result.errors.length) parts.push(`${result.errors.length} line(s) unreadable`);
      return { units: result.created.length, summary: parts.join(', '), detail: { errors: result.errors } };
    }
  },

  weekly_sponsor_report: {
    label: 'Generate sponsor delivery reports',
    description: 'Assembles impressions, clicks and reach for every campaign in flight and files the report.',
    unit: 'report',
    hoursPerUnit: 0.5,
    perform(ctx) {
      const { scope } = ctx;
      const now = scope.clock.now();
      const live = scope.list('campaigns', (c) =>
        now >= Date.parse(c.startsAt) && now <= Date.parse(c.endsAt) && c.state !== 'paused');
      const filed = [];
      for (const campaign of live) {
        const report = campaignReport(scope, campaign.id);
        scope.insert('reports', {
          kind: 'sponsor_delivery',
          campaignId: campaign.id,
          sponsorId: campaign.sponsorId,
          window: report.window,
          impressions: report.impressions,
          clicks: report.clicks,
          reach: report.reach,
          generatedBy: 'automation'
        });
        filed.push(campaign.name);
      }
      return { units: filed.length, summary: filed.length ? `Filed reports for ${filed.join(', ')}.` : 'No campaign in flight — no report due.' };
    }
  },

  content_prompt_pack: {
    label: 'Issue content prompts to the club editor',
    description: 'Drafts suggested posts when the club is below the two-per-week cadence gate.',
    unit: 'prompt',
    hoursPerUnit: 0.5,
    perform(ctx) {
      const { scope } = ctx;
      const weekMs = 7 * 24 * 3600 * 1000;
      const recent = scope.list('contentItems', (c) =>
        c.type === 'article' && c.state === 'published' && scope.clock.now() - Date.parse(c.publishedAt) <= weekMs).length;
      const shortfall = Math.max(0, CONTENT_CADENCE_TARGET - recent);
      if (!shortfall) {
        return { units: 0, summary: `Club is at cadence (${recent} this week) — no prompts needed.` };
      }
      const nextFixture = scope
        .list('fixtures', (f) => Date.parse(f.kickOff) >= scope.clock.now())
        .sort((a, b) => Date.parse(a.kickOff) - Date.parse(b.kickOff))[0];
      const opponent = nextFixture ? scope.get('opponents', nextFixture.opponentId)?.name : null;

      const ideas = [
        opponent ? `Preview: ${scope.tenant.shortName} v ${opponent}` : 'Week ahead at the club',
        'Five minutes with a first-team player',
        'Community programme update',
        'Behind the scenes on match day'
      ];
      const created = [];
      for (let i = 0; i < shortfall; i += 1) {
        const title = ideas[i % ideas.length];
        if (scope.find('contentItems', (c) => c.title === title && c.state === 'draft')) continue;
        scope.insert('contentItems', {
          type: 'article',
          slug: `prompt-${scope.store.id('p').split('_').pop()}`,
          title,
          standfirst: 'Suggested by the content assistant — edit or delete.',
          body: '<p>Outline this in the club\'s own voice, then publish.</p>',
          state: 'draft',
          tags: ['team-news'],
          authorName: 'Content assistant',
          isPrompt: true,
          history: [{ state: 'draft', at: scope.clock.iso(), by: 'automation' }]
        });
        created.push(title);
      }
      return { units: created.length, summary: created.length ? `Drafted ${created.length} prompt(s): ${created.join('; ')}.` : 'Prompts already drafted and waiting.' };
    }
  },

  matchday_readiness_check: {
    label: 'Match-day readiness check',
    description: 'Confirms squads, operator access and sponsor flighting ahead of the next fixture.',
    unit: 'check',
    hoursPerUnit: 0.5,
    perform(ctx) {
      const { scope } = ctx;
      const next = scope
        .list('fixtures', (f) => Date.parse(f.kickOff) >= scope.clock.now() && f.state !== 'postponed')
        .sort((a, b) => Date.parse(a.kickOff) - Date.parse(b.kickOff))[0];
      if (!next) return { units: 0, summary: 'No upcoming fixture to check.' };

      const findings = [];
      if (!scope.find('lineups', (l) => l.fixtureId === next.id)) findings.push('squads not confirmed');
      if (!scope.list('users', (u) => u.role === 'match_operator' && u.state === 'active').length) {
        findings.push('no active match operator');
      }
      const now = scope.clock.now();
      const inFlight = scope.list('campaigns', (c) => now >= Date.parse(c.startsAt) && now <= Date.parse(c.endsAt));
      if (inFlight.length && !scope.list('creatives', (c) => c.state === 'approved').length) {
        findings.push('no approved sponsor creative');
      }

      if (findings.length) {
        scope.insert('supportTickets', {
          subject: `Match-day readiness: ${findings.length} item(s) outstanding`,
          body: findings.join('; '),
          severity: 'high',
          state: 'open',
          openedBy: 'automation'
        });
      }
      return {
        units: 1,
        summary: findings.length ? `Raised a ticket: ${findings.join('; ')}.` : 'Ready — squads, operator and sponsor flighting all in place.',
        detail: { fixtureId: next.id, findings }
      };
    }
  },

  support_triage: {
    label: 'Triage inbound support tickets',
    description: 'Classifies open tickets by area and flags the ones that need a person.',
    unit: 'ticket',
    hoursPerUnit: 0.25,
    perform(ctx) {
      const { scope } = ctx;
      const open = scope.list('supportTickets', (t) => t.state === 'open' && !t.triage);
      for (const ticket of open) {
        const text = `${ticket.subject} ${ticket.body ?? ''}`.toLowerCase();
        const area =
          /match|fixture|score|line.?up|squad/.test(text) ? 'matchday' :
          /sponsor|campaign|creative|advert/.test(text) ? 'commercial' :
          /order|refund|payment|shop|stock/.test(text) ? 'commerce' :
          /login|access|password|mfa|role/.test(text) ? 'access' :
          /article|publish|image|content/.test(text) ? 'content' : 'general';
        scope.update('supportTickets', ticket.id, {
          triage: { area, needsPerson: ticket.severity === 'high' || area === 'access', at: scope.clock.iso() }
        });
      }
      return { units: open.length, summary: open.length ? `Triaged ${open.length} ticket(s).` : 'No untriaged tickets.' };
    }
  }
};

export const CONTENT_CADENCE_TARGET = 2;

export class AutomationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'AutomationError';
  }
}

/**
 * Run a workflow and book the hours it actually displaced.
 *
 * A run that handled nothing is recorded as a no-op with zero hours. The run still
 * appears in the log — knowing an automation found nothing to do is useful — but it
 * contributes nothing to the hours-saved figure the margin gate reads.
 */
export function runAutomation(store, session, tenantId, workflowKey, input = {}) {
  const scope = store.scoped(session, tenantId);
  scope.assert('ops.support');
  const workflow = AUTOMATION_WORKFLOWS[workflowKey];
  if (!workflow) throw new AutomationError(`Unknown automation workflow: ${workflowKey}`);

  const outcome = workflow.perform({ store, session, tenantId, scope, input });
  const units = Number(outcome.units ?? 0);
  const hoursSaved = units > 0 ? Number((units * workflow.hoursPerUnit).toFixed(2)) : 0;

  const run = scope.insert('automationRuns', {
    workflow: workflowKey,
    label: workflow.label,
    units,
    unit: workflow.unit,
    hoursSaved,
    summary: outcome.summary,
    detail: outcome.detail ?? null,
    state: units > 0 ? 'completed' : 'no_op',
    completedAt: store.clock.iso()
  });

  scope.track('automation_task_completed', { workflow: workflowKey, hoursSaved });
  scope.audit('automation.run', { workflow: workflowKey, units, hoursSaved, state: run.state });
  return run;
}

/** Manual labour booked against a club. The denominator of the margin gate. */
export function logSupportHours(store, session, tenantId, { hours, category, note = '' }) {
  const scope = store.scoped(session, tenantId);
  scope.assert('ops.support');
  const entry = scope.insert('supportLog', { hours: Number(hours), category, note, loggedBy: session.email ?? session.role });
  scope.track('support_hours_logged', { hours: Number(hours), category });
  scope.audit('support.hours_logged', { hours: Number(hours), category });
  return entry;
}

export function completeOnboardingTask(store, session, tenantId, taskId, state = 'done') {
  const scope = store.scoped(session, tenantId);
  scope.assert('ops.support');
  const task = scope.update('onboardingTasks', taskId, { state, completedAt: store.clock.iso() });
  scope.audit('onboarding.task_updated', { key: task.key, state });
  return task;
}

export function openSupportTicket(store, session, tenantId, { subject, body, severity = 'normal' }) {
  const scope = store.scoped(session, tenantId);
  scope.assert('ops.support');
  const ticket = scope.insert('supportTickets', {
    subject, body, severity, state: 'open', openedBy: session.email ?? session.role
  });
  scope.audit('support.ticket_opened', { ticketId: ticket.id, severity });
  return ticket;
}

export function resolveSupportTicket(store, session, tenantId, ticketId, resolution) {
  const scope = store.scoped(session, tenantId);
  scope.assert('ops.support');
  const ticket = scope.update('supportTickets', ticketId, {
    state: 'resolved', resolution, resolvedAt: store.clock.iso()
  });
  scope.audit('support.ticket_resolved', { ticketId });
  return ticket;
}

/**
 * The unit-economics view behind the "Economics" validation gate:
 * support hours per club, hours saved by automation and gross margin.
 */
export function economicsFor(store, scope, tenant, { infraCostPerMonthMinor = 4500, supportCostPerHourMinor = 3500 } = {}) {
  const supportHours = scope.list('supportLog').reduce((n, e) => n + (e.hours || 0), 0);
  const hoursSaved = scope.list('automationRuns').reduce((n, r) => n + (r.hoursSaved || 0), 0);
  const plan = store.global('subscriptionPlans').find((p) => p.key === tenant.plan);
  const annualFeeMinor = plan?.annualFeeMinor ?? 0;
  const onboardingFeeMinor = plan?.onboardingFeeMinor ?? 0;

  const fees = scope.list('feeLedger').reduce((n, f) => n + (f.amountMinor || 0), 0);
  const sponsorShare = scope.list('revenueShareLedger').reduce((n, r) => n + (r.geronimoShareMinor || 0), 0);

  const monthlyRevenueMinor = Math.round(annualFeeMinor / 12) + fees + sponsorShare;
  const monthlyCostMinor = infraCostPerMonthMinor + Math.round(supportHours * supportCostPerHourMinor);
  const grossMarginPct = monthlyRevenueMinor > 0
    ? Math.round(((monthlyRevenueMinor - monthlyCostMinor) / monthlyRevenueMinor) * 100)
    : null;

  return {
    plan: plan ?? null,
    onboardingFeeMinor,
    annualFeeMinor,
    supportHours: Number(supportHours.toFixed(2)),
    automationHoursSaved: Number(hoursSaved.toFixed(2)),
    shopFeesMinor: fees,
    sponsorShareMinor: sponsorShare,
    monthlyRevenueMinor,
    monthlyCostMinor,
    grossMarginPct
  };
}
