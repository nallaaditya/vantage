# Data notes and metric definitions

What we found in `dealership_data.json`, and how each metric is defined. These are the judgement calls behind the numbers.

## About the data

| Finding                                          | Detail                                                                         | How we handle it                                                                                                                  |
| ------------------------------------------------ | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| Dates are Jun–Dec 2025                           | Latest activity is 2025-12-31                                                  | "Today" is the **as-of date**: the latest activity in the data (override with `asOf`). Otherwise every lead would look abandoned. |
| Only 62 of 510 leads are open                    | 288 lost, 160 delivered                                                        | Pipeline and stale-lead checks use current status.                                                                                |
| 39 of the 62 open leads are stale                | No activity for 7+ days as of 31 Dec (₹9.2 Cr of ₹15.2 Cr open)                | Stale threshold is a parameter (`staleDays`, default 7).                                                                          |
| Lakeside (B3) delivered 6 of 79 leads            | Other branches deliver 31–47                                                   | Surfaced as the top "lagging branch" insight.                                                                                     |
| Targets look mis-scaled                          | 1,426 target units and ₹313 Cr, against 160 delivered and ₹38.9 Cr (about 12%) | Shown as is. The target-gap insight is capped at medium so it cannot outrank actionable items.                                    |
| 14 lost leads have no reason and no `lost` event | All from December, history stops at the last stage reached                     | Lead `status` is the source of truth. Their loss stage comes from the last recorded event; their reason is shown as "Unknown".    |
| Branch managers own no leads                     | Leads belong to the 25 sales officers                                          | Rep views list sales officers only.                                                                                               |
| Every delivered lead has an `order_placed` event | 160 of 160                                                                     | Funnel reach is computed from events, so this is consistent.                                                                      |

## Metric definitions

- **Period**: `from`..`to`, both included. The comparison period is the range of equal length ending the day before `from`.
- **Leads**: leads _created_ in the period.
- **Units / revenue**: deliveries whose _delivery date_ is in the period; revenue is the lead's `deal_value`.
- **Conversion**: of the leads created in the period, the share that are `delivered`. This is a cohort rate, so the most recent cohort is still maturing.
- **Avg days to deliver**: mean of `days_to_deliver` for deliveries in the period.
- **Target**: each monthly target counts in proportion to how many of that month's days are in the period. Targets are branch-level, so they are only compared when the view is not narrowed by rep, source or model.
- **Attainment**: value / target. Health: 90%+ good, 60%+ watch, below 60% act now.
- **Open pipeline / stale**: leads that are not `lost` or `delivered`; stale means no activity for `staleDays` or more as of the as-of date.
- **Lagging**: conversion below half the group's, with at least 20 leads (branch) or 8 leads (rep).
- **Missed sales**: `leads x (group conversion - own conversion)` cars, at the group's average deal value.
- **Fixable losses**: lost for "Financing not approved" or "Unresponsive after follow-up", the two reasons the dealership controls.

## Insight ranking

Most urgent first, then most rupees: lagging branch, then live pipeline (overdue deals, stale leads), then lagging rep, then leaks that already cost money (fixable losses, delivery delays), then the target gap.

## Not built yet

Materialized views. Queries over 510 leads take 15–40 ms; they are the planned fix if data grows.
