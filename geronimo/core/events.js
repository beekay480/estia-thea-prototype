/**
 * Shared event dictionary.
 *
 * Spec: "Analytics & Event Taxonomy — shared event dictionary, dashboards for
 * club/commercial/platform ... Events reconcile to dashboard; no ambiguous metrics."
 *
 * Every metric shown on any dashboard must trace back to exactly one event name
 * defined here. `track()` rejects undeclared events and undeclared properties so
 * the dictionary cannot drift away from what is actually emitted.
 */

export const EVENT_TAXONOMY = {
  // --- Audience ---
  page_view: {
    surface: 'public',
    description: 'A public club page was rendered.',
    props: ['tenantId', 'route', 'referrer'],
    metrics: ['Page views', 'Sessions']
  },
  article_view: {
    surface: 'public',
    description: 'A published article was opened.',
    props: ['tenantId', 'contentId', 'route'],
    metrics: ['Article views']
  },
  match_centre_view: {
    surface: 'public',
    description: 'A match centre was opened.',
    props: ['tenantId', 'matchId', 'state'],
    metrics: ['Match centre views']
  },
  fan_registered: {
    surface: 'public',
    description: 'A fan identity was created and verified by one-time code.',
    props: ['tenantId', 'fanId', 'method'],
    metrics: ['New fans']
  },
  fan_followed_club: {
    surface: 'public',
    description: 'A verified fan started following a club.',
    props: ['tenantId', 'fanId'],
    metrics: ['Followers', 'Follower conversion']
  },
  fan_unfollowed_club: {
    surface: 'public',
    description: 'A fan stopped following a club.',
    props: ['tenantId', 'fanId'],
    metrics: ['Followers']
  },
  consent_changed: {
    surface: 'public',
    description: 'A fan granted or withdrew a consent purpose.',
    props: ['tenantId', 'fanId', 'purpose', 'granted'],
    metrics: ['Consent rate by purpose']
  },
  notification_sent: {
    surface: 'platform',
    description: 'A notification was dispatched after consent and suppression checks.',
    props: ['tenantId', 'fanId', 'channel', 'kind'],
    metrics: ['Notifications sent']
  },
  notification_suppressed: {
    surface: 'platform',
    description: 'A notification was withheld because consent was absent or the fan was suppressed.',
    props: ['tenantId', 'fanId', 'channel', 'reason'],
    metrics: ['Suppressed notifications']
  },

  // --- Football ---
  match_event_recorded: {
    surface: 'admin',
    description: 'A match operator recorded a match event.',
    props: ['tenantId', 'matchId', 'eventType', 'minute'],
    metrics: ['Match events', 'Fixture compliance']
  },
  match_event_delivered: {
    surface: 'public',
    description: 'A connected supporter received a match event. Carries the delivery latency.',
    props: ['tenantId', 'matchId', 'matchEventId', 'latencyMs'],
    metrics: ['Live latency p95']
  },
  result_locked: {
    surface: 'admin',
    description: 'A final result was approved and locked.',
    props: ['tenantId', 'matchId', 'onTime'],
    metrics: ['Results on time', 'Fixture compliance']
  },

  // --- Commercial ---
  ad_impression: {
    surface: 'public',
    description: 'A sponsor creative met the viewability rule (≥50% of pixels for ≥1s).',
    props: ['tenantId', 'campaignId', 'creativeId', 'placementId'],
    metrics: ['Viewable impressions', 'Fill rate']
  },
  ad_click: {
    surface: 'public',
    description: 'A sponsor creative was clicked.',
    props: ['tenantId', 'campaignId', 'creativeId', 'placementId'],
    metrics: ['Clicks', 'CTR']
  },
  ad_request_unfilled: {
    surface: 'public',
    description: 'A placement rendered with no eligible creative (out of flight, capped or unapproved).',
    props: ['tenantId', 'placementId', 'reason'],
    metrics: ['Fill rate']
  },

  // --- Commerce ---
  product_view: {
    surface: 'public',
    description: 'A shop product page was opened.',
    props: ['tenantId', 'productId'],
    metrics: ['Product views']
  },
  cart_item_added: {
    surface: 'public',
    description: 'A variant was added to a cart.',
    props: ['tenantId', 'productId', 'variantId', 'quantity'],
    metrics: ['Add-to-cart rate']
  },
  checkout_started: {
    surface: 'public',
    description: 'A cart was handed to the hosted payment page.',
    props: ['tenantId', 'cartId', 'amountMinor', 'currency'],
    metrics: ['Checkout starts', 'Conversion']
  },
  order_paid: {
    surface: 'platform',
    description: 'The payment provider confirmed an authorised payment.',
    props: ['tenantId', 'orderId', 'amountMinor', 'currency', 'feeMinor'],
    metrics: ['GMV', 'Orders', 'Geronimo fee', 'Conversion']
  },
  order_fulfilled: {
    surface: 'admin',
    description: 'The club or fulfilment partner shipped an order.',
    props: ['tenantId', 'orderId'],
    metrics: ['Fulfilment rate']
  },
  order_refunded: {
    surface: 'admin',
    description: 'An order was refunded in whole or in part.',
    props: ['tenantId', 'orderId', 'amountMinor'],
    metrics: ['Refund rate', 'GMV']
  },

  // --- Operations ---
  support_hours_logged: {
    surface: 'admin',
    description: 'Support or onboarding labour was booked against a club.',
    props: ['tenantId', 'hours', 'category'],
    metrics: ['Support hours per club', 'Gross margin']
  },
  automation_task_completed: {
    surface: 'platform',
    description: 'A CIRQ/Thriiv automation completed a task that would otherwise be manual.',
    props: ['tenantId', 'workflow', 'hoursSaved'],
    metrics: ['Support hours saved', 'Report turnaround']
  },
  report_exported: {
    surface: 'admin',
    description: 'A report was exported out of the platform.',
    props: ['tenantId', 'reportType', 'format', 'rows'],
    metrics: ['Reports delivered']
  }
};

export const EVENT_NAMES = Object.keys(EVENT_TAXONOMY);

export class TaxonomyError extends Error {
  constructor(message) {
    super(message);
    this.name = 'TaxonomyError';
  }
}

/**
 * Validate an event against the dictionary. Unknown names and unknown properties
 * both fail: an undeclared property is how ambiguous metrics get introduced.
 */
export function validateEvent(name, props = {}) {
  const def = EVENT_TAXONOMY[name];
  if (!def) throw new TaxonomyError(`Undeclared analytics event: ${name}`);
  if (!props.tenantId) throw new TaxonomyError(`Event ${name} must carry a tenantId`);
  for (const key of Object.keys(props)) {
    if (!def.props.includes(key)) {
      throw new TaxonomyError(`Event ${name} has no declared property "${key}"`);
    }
  }
  return def;
}

/** Which events feed a given dashboard metric. Used to render the metric glossary. */
export function eventsForMetric(metric) {
  return EVENT_NAMES.filter((n) => EVENT_TAXONOMY[n].metrics.includes(metric));
}

export function allMetrics() {
  const set = new Set();
  for (const def of Object.values(EVENT_TAXONOMY)) def.metrics.forEach((m) => set.add(m));
  return [...set].sort();
}

/** p95 of a numeric series, used for the live-latency and LCP targets. */
export function percentile(values, p) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, idx)];
}
