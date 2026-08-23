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

export const AUTOMATION_WORKFLOWS = {
  onboarding_content_seed: {
    label: 'Seed club content from templates',
    hoursSaved: 3.5,
    description: 'Creates the standard page set, tags and placeholder squad records for a new tenant.'
  },
  fixture_calendar_import: {
    label: 'Import season fixture calendar',
    hoursSaved: 2,
    description: 'Turns a supplied fixture list into fixtures, opponents and venues.'
  },
  weekly_sponsor_report: {
    label: 'Generate weekly sponsor delivery report',
    hoursSaved: 1.5,
    description: 'Assembles impressions, clicks and reach per campaign and files the export.'
  },
  content_prompt_pack: {
    label: 'Issue weekly content prompts to the club editor',
    hoursSaved: 1,
    description: 'Suggests two posts per club per week against the content-cadence gate.'
  },
  matchday_readiness_check: {
    label: 'Match-day readiness check',
    hoursSaved: 0.5,
    description: 'Confirms squads, operator access and sponsor flighting the day before a fixture.'
  },
  support_triage: {
    label: 'Triage inbound support tickets',
    hoursSaved: 0.75,
    description: 'Classifies tickets, links the tenant and proposes the first response.'
  }
};

export function runAutomation(store, session, tenantId, workflowKey, detail = {}) {
  const scope = store.scoped(session, tenantId);
  scope.assert('ops.support');
  const workflow = AUTOMATION_WORKFLOWS[workflowKey];
  if (!workflow) throw new Error(`Unknown automation workflow: ${workflowKey}`);

  const run = scope.insert('automationRuns', {
    workflow: workflowKey,
    label: workflow.label,
    hoursSaved: workflow.hoursSaved,
    detail,
    state: 'completed',
    completedAt: store.clock.iso()
  });
  scope.track('automation_task_completed', { workflow: workflowKey, hoursSaved: workflow.hoursSaved });
  scope.audit('automation.run', { workflow: workflowKey, hoursSaved: workflow.hoursSaved });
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
