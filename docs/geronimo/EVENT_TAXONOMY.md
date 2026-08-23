# Event taxonomy

Companion to *Development Build Specification v2.3*, section 12: **"Event taxonomy and
analytics definitions signed off before dashboard build."**

This table is generated from `geronimo/core/events.js`, which is also the runtime
validator. Every write is checked against it: an undeclared event name is rejected,
and so is an undeclared property. That is what stops a dashboard and a sponsor report
counting the same thing differently.

## The rules

1. **One event, one meaning.** A metric on any dashboard traces to exactly one event
   name below. Nothing is derived from a second, parallel counter.
2. **Every event carries `tenantId`.** Analytics is tenant-scoped like everything
   else; there is no cross-club event stream.
3. **An impression means one thing everywhere.** "Viewable" is at least 50% of the
   creative visible for at least one second, decided once in
   `components.observeSponsorUnits` and recorded once in `recordImpression`.
4. **Reach is people, not impressions.** Reach on a sponsor report is distinct
   supporters actively following the club.
5. **Withheld is recorded as well as sent.** `notification_suppressed` carries the
   reason, so "consent honoured" is evidenced rather than asserted.
6. **Latency is measured, not asserted.** `match_event_delivered.latencyMs` is the
   operator-to-supporter time; the p95 gate reads that series.

|---|---|---|---|---|
| `page_view` | public | A public club page was rendered. | `tenantId`, `route`, `referrer` | Page views, Sessions |
| `article_view` | public | A published article was opened. | `tenantId`, `contentId`, `route` | Article views |
| `match_centre_view` | public | A match centre was opened. | `tenantId`, `matchId`, `state` | Match centre views |
| `fan_registered` | public | A fan identity was created and verified by one-time code. | `tenantId`, `fanId`, `method` | New fans |
| `fan_followed_club` | public | A verified fan started following a club. | `tenantId`, `fanId` | Followers, Follower conversion |
| `fan_unfollowed_club` | public | A fan stopped following a club. | `tenantId`, `fanId` | Followers |
| `consent_changed` | public | A fan granted or withdrew a consent purpose. | `tenantId`, `fanId`, `purpose`, `granted` | Consent rate by purpose |
| `notification_sent` | platform | A notification was dispatched after consent and suppression checks. | `tenantId`, `fanId`, `channel`, `kind` | Notifications sent |
| `notification_suppressed` | platform | A notification was withheld because consent was absent or the fan was suppressed. | `tenantId`, `fanId`, `channel`, `reason` | Suppressed notifications |
| `match_event_recorded` | admin | A match operator recorded a match event. | `tenantId`, `matchId`, `eventType`, `minute` | Match events, Fixture compliance |
| `match_event_delivered` | public | A connected supporter received a match event. Carries the delivery latency. | `tenantId`, `matchId`, `matchEventId`, `latencyMs` | Live latency p95 |
| `result_locked` | admin | A final result was approved and locked. | `tenantId`, `matchId`, `onTime` | Results on time, Fixture compliance |
| `ad_impression` | public | A sponsor creative met the viewability rule (≥50% of pixels for ≥1s). | `tenantId`, `campaignId`, `creativeId`, `placementId` | Viewable impressions, Fill rate |
| `ad_click` | public | A sponsor creative was clicked. | `tenantId`, `campaignId`, `creativeId`, `placementId` | Clicks, CTR |
| `ad_request_unfilled` | public | A placement rendered with no eligible creative (out of flight, capped or unapproved). | `tenantId`, `placementId`, `reason` | Fill rate |
| `product_view` | public | A shop product page was opened. | `tenantId`, `productId` | Product views |
| `cart_item_added` | public | A variant was added to a cart. | `tenantId`, `productId`, `variantId`, `quantity` | Add-to-cart rate |
| `checkout_started` | public | A cart was handed to the hosted payment page. | `tenantId`, `cartId`, `amountMinor`, `currency` | Checkout starts, Conversion |
| `order_paid` | platform | The payment provider confirmed an authorised payment. | `tenantId`, `orderId`, `amountMinor`, `currency`, `feeMinor` | GMV, Orders, Geronimo fee, Conversion |
| `order_fulfilled` | admin | The club or fulfilment partner shipped an order. | `tenantId`, `orderId` | Fulfilment rate |
| `order_refunded` | admin | An order was refunded in whole or in part. | `tenantId`, `orderId`, `amountMinor` | Refund rate, GMV |
| `support_hours_logged` | admin | Support or onboarding labour was booked against a club. | `tenantId`, `hours`, `category` | Support hours per club, Gross margin |
| `automation_task_completed` | platform | A CIRQ/Thriiv automation completed a task that would otherwise be manual. | `tenantId`, `workflow`, `hoursSaved` | Support hours saved, Report turnaround |
| `report_exported` | admin | A report was exported out of the platform. | `tenantId`, `reportType`, `format`, `rows` | Reports delivered |

## Metrics and where they appear

| Metric | Surface it appears on |
|---|---|
| Followers, Follower conversion | Club overview, Analytics → Club, Network |
| Page views, Article views | Analytics → Club |
| Posts in the last 7 days | Club overview, Analytics → Club, Pilot scorecard (Content cadence) |
| Fixture compliance | Club overview, Football, Analytics → Club, Pilot scorecard (Operator discipline) |
| Live latency p95 | Match day, Analytics → Club, Pilot scorecard (Reliability) |
| Viewable impressions, Clicks, CTR | Sponsors, Sponsor delivery report, Analytics → Commercial |
| Fill rate | Sponsors, Analytics → Commercial |
| GMV, Orders, Conversion, Geronimo fee | Shop & orders, Analytics → Commercial |
| Support hours per club, Support hours saved | Operations → Support, Club overview, Network |
| Gross margin | Club overview, Network, Pilot scorecard (Economics) |
| Reports delivered | Pilot scorecard (Sponsor value) |

## Reconciliation

Two acceptance tests hold this together:

- *analytics: every dashboard figure is backed by counted events* — each club
  dashboard number equals a direct count of its source event.
- *sponsors: the delivery report reconciles with the analytics dashboard* — the sum of
  every campaign report equals the dashboard's impression and click totals.

If a new metric is added without an event behind it, the first test fails. If an event
is emitted that the dictionary does not declare, the write itself throws.
