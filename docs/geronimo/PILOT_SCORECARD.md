# Pilot scorecard

Companion to *Development Build Specification v2.3*, section 10 and the 30/60/90-day
mandate in section 17. Live version: **Admin console → Network** (platform role only).

The point of a scorecard is to make a stop decision possible. Each gate below has a
pass standard, a measurement the product actually takes, and the stop signal that
should trigger a redesign conversation.

| Gate | Pass standard | Measured from | Stop signal |
|---|---|---|---|
| Paid demand | Design partners confirmed; ≥2 paid or a sponsor/federation prepayment | Tenant records and commercial terms | Clubs like it but will not pay |
| Operator discipline | ≥ 90% of fixtures/results updated on time | `result_locked.onTime` ÷ played fixtures, per club | The club expects Geronimo to run match day |
| Content cadence | ≥ 2 posts per club per week; homepage current | `content.published` transitions in the last 7 days | Sites go stale; content supply collapses |
| Fan adoption | Follower conversion and monthly returning fans at the agreed per-club baseline | `fan_registered`, `fan_followed_club`, `page_view` | Fans do not return beyond the launch spike |
| Sponsor value | One exportable report with credible impressions/clicks/reach, and a renewal conversation | `report_exported` plus the campaign report | No sponsor can understand value or pay for inventory |
| Economics | Support hours per club, infra cost and gross margin inside target | `support_hours_logged`, `automation_task_completed`, fee and revenue-share ledgers | Manual support or provider cost grows faster than revenue |
| Reliability | Uptime, live p95 ≤ 5s, restore test, incident response | `match_event_delivered.latencyMs`, restore in the ops console | Match-day trust fails |
| Repeatability | The same onboarding playbook works for three clubs | Count of clubs carrying bespoke modules | Every club needs a bespoke build or process |

## What the demo data shows

Two gates fail on purpose. Atlas United is the club still in onboarding: it locked one
result 30 hours after kick-off (75% compliance against a 90% standard) and carries 6.5
support hours against a Pilot Club licence, leaving a 19% gross margin.

That is the shape of a real pilot problem — one club that is not operating the system
and is consuming the margin — and it is exactly what the stop-loss rules in section 15
exist to surface in week three rather than month three.

## Weekly review

The scorecard is designed to be read weekly during the 90-day pilot, alongside:

- **Cash collected**, not contracted — the onboarding fee and prepaid annual licence.
- **Named operators**, per club, still in post and still trained.
- **Support hours by category** — onboarding hours should fall to near zero; match-day
  hours that do not fall mean the club is not operating the system.
- **Automation hours displaced**, which is the counterweight to support burden and the
  reason pillar H was funded in Release 1.

## Package pricing

Section 9 asks for three modelled packages. These are in the seed as
`SUBSCRIPTION_PLANS` and drive the economics view:

| | Pilot Club | Pro Club | Sponsor-Underwritten |
|---|---|---|---|
| Onboarding fee | 2,500 | 4,500 | 0 (sponsor-funded) |
| Annual licence | 4,800 | 12,000 | 9,000 |
| Modules | Site, CMS, match centre, fan follow, basic sponsor inventory | + shop-light, full inventory, analyst seats, video | + contracted inventory guarantee |
| Support SLA | Next business day, match-day cover on request | 4-hour response, guaranteed match-day cover | 4-hour response, guaranteed match-day cover |
| Club obligations | 2 posts/week, results within 2h | 3 posts/week, results within 1h | Underwritten by the sponsor agreement |
| Reporting | Monthly scorecard | Weekly commercial + monthly scorecard | Fortnightly sponsor delivery, contractual |
| Overage | Change orders at day rate, reusable modules only | Same | Sponsor pays platform fee; club pays bespoke |

Figures are USD and illustrative — they exist so the margin calculation has real inputs,
not as a pricing recommendation.
