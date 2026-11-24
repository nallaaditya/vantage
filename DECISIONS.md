# Decisions

What I built, why, what I traded away, and what the data said.

## The idea

A CEO opens this to answer three questions: **what is healthy, what is not, and what do I do about it.** So the Overview does not start with charts. It starts with one sentence, built from the data:

> Lakeside Toyota converts 7.6% of its leads against 31.4% for the group: 6 cars from 79 leads.

Under it sit the six numbers a dealership group lives by (revenue, cars delivered, new leads, conversion, days to deliver, leads going cold), each with its change against the previous period and its target, then what needs attention, then the branch league. Everything drills down: group, branch, rep. Filters (period, branch, source, model) live in the address bar, so a view is a link you can send.

I framed the product after what Industrial IQ describes: a **data layer** (bring data in), an **analytics layer** (measure it) and an **intelligence layer** (say what to do). The empty first screen walks through those three steps and one button loads the dataset. Excel import, connectors and settings are the data layer made real, not decoration.

## What is built

| Area          | What it does                                                                                                                                                                                                                                                        |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Overview      | Opens on this month. Headline, month pacing with projected landing, KPIs, running revenue against target, why revenue moved (lead volume, conversion, deal size), rupee leaks, top actions, branch exception heatmap. Cards and numbers can be hidden and reordered |
| Drill-down    | Branches, branch page, reps, rep page: the same views, scoped                                                                                                                                                                                                       |
| Action Center | Seven rules, ranked by urgency or by recoverable rupees, each with the rupees at stake, who owns it and a next step; plus repeating patterns with the evidence behind them                                                                                          |
| Compare       | Any two periods side by side (this month against last month or last year, or your dates) by branch, rep, source or model                                                                                                                                            |
| Rankings      | Sales leaderboard and best/weakest branches on revenue, cars, conversion or days to deliver                                                                                                                                                                         |
| Reports       | A guided report builder: chart, group by, measures with an aggregate, filters, correlation; saved reports can be shown on the Overview                                                                                                                              |
| Funnel        | Stage reach and why leads were lost, with the two reasons the dealership controls highlighted                                                                                                                                                                       |
| Forecast      | Next 30 days from the recent run-rate and from the open pipeline weighted by stage odds, per branch, plus two what-if sliders                                                                                                                                       |
| Leads         | Search, filters, sort, infinite scroll, select rows or everything that matches, export to Excel or JSON                                                                                                                                                             |
| Import        | Excel upload straight to S3 in signed parts, column mapping wizard (several columns can join into one field), dry run, background job, rejected rows returned as an Excel file with the reason for each                                                             |
| Downloads     | Every export and rejected-rows file, with progress, kept 7 days                                                                                                                                                                                                     |
| Settings      | Theme, language (8), display currency with live rates and a manual override, stale-lead threshold, "as of" date, the business rules, status names and colours, and the Overview layout                                                                              |

The Action Center ranks by **urgency tier first, then rupees**, because a deal that can still be saved today is more urgent than a gap that has already happened: lagging branch, then live pipeline (overdue deals, stale leads), then lagging rep, then leaks that already cost money (fixable losses, delivery delays), then the target gap.

## Product decisions and trade-offs

- **"Today" is the last day in the data (31 Dec 2025), not the real date.** Judged against the real date every lead is abandoned. It is a setting, and the screen says "Data as of 31 Dec 2025".
- **Money is in rupees and shown as crore and lakh** (₹38.9 Cr), the way an Indian CEO reads it. Any other display currency converts at a live rate with a manual override, because a number you cannot trace is a number nobody trusts.
- **Conversion is a cohort rate**: of leads created in the period, the share delivered. The newest cohort is still maturing, so the latest month looks worse than it will end up. I chose honesty over a flattering rate.
- **Targets are only compared when they can be.** Targets are per branch, so any view narrowed by rep, source or model shows no target instead of a made-up one.
- **The Action Center total is a ceiling.** Actions overlap (a lagging branch and its fixable losses count the same leads), so the sum of "at stake" overstates. The page also shows "realistically recoverable": each action's amount times a recovery rate the client sets, which is the number to plan with.
- **Stale means no activity for 7 days** (a setting). 39 of the 62 open leads qualify as of 31 Dec.
- **The forecast is deliberately simple and labelled.** Run-rate is the last 90 days of deliveries projected to 30 days. Pipeline value weights each open lead by the share of settled leads that reached the same stage and ended delivered; a branch uses its own history once 10 settled leads reached that stage, otherwise the group's (the table says "Group odds"). The what-if panel is marked as a scenario, with its assumptions written under it.
- **Imported delivered leads get a delivery dated on their delivery date (or last activity).** Revenue in the dashboard comes from deliveries, so a delivered lead without one would vanish from revenue.
- **Language of the data stays as it is.** Loss reasons and delay reasons come from the source and are not translated; everything the app says is.

## Configurable by the client

Different dealerships judge themselves differently, so nothing that decides a colour or an alert is hard-coded.

- **Rules** (health thresholds, ranking branches against each other instead of against targets, what counts as lagging, minimum sample sizes, severity cut-offs in rupees, going-cold shares, recovery rates, how many best and weakest to show, which loss reasons are fixable) live in the database as one settings row each. Defaults are written on first start, one key can be reset, and a stored value that stops validating falls back to its own default only.
- **Relative ranking exists because the sample targets are mis-scaled**: against targets every branch is "Act now", which tells nobody anything. Ranking branches against each other, best third green and worst third red, still says who to look at.
- **Status names and colours** can be overridden; empty keeps the translated name and the theme colour.
- **The Overview layout** (which cards, which headline numbers, their order and width) is saved the same way. Saved ids that no longer exist are ignored and new widgets appear at the end, so a release never needs a settings migration.
- **Reports are descriptions, not SQL.** A report names a chart, a dimension, up to three field and aggregate pairs and filters. The server only accepts ids from a fixed list, builds a parameterised query from fixed fragments, runs it read-only with a five-second limit and a 100-row cap. Typed SQL would be more powerful and is deliberately left out until there is a read-only database role to run it under.
- **Two measures on one chart share an axis.** A report mixing rupees and counts will look flat; make two reports or use the scatter.

## Patterns and what the AI is given

Repeating patterns are found by plain queries, not by the model: a branch whose lost deals concentrate on one reason far more than the group's, a lead source that brings leads but few deliveries, a model that is slow to deliver. Each reports how many past deals it rests on and a confidence from that number, the rupees at stake and recoverable, and a ranked plan keyed to the cause (financing losses get lenders and tenure; no response gets another channel). The model is handed these as facts so it can explain them, never to invent them. Seasonality is not claimed: the data covers seven months and the facts say so, and the page says a year of history is needed.

## Engineering choices

- **Postgres, not Mongo.** The data is relational and the questions are aggregations. Plain SQL with an upsert path (`jsonb_to_recordset`, per-row fallback) loads the 740 rows of the sample, and re-importing never duplicates. Queries over 510 leads take 15-40 ms, so I did not add materialized views or a cache yet.
- **NestJS + Fastify, with connectors.** A connector yields normalised rows; ingest validates them with Zod and saves them. JSON is one connector, Excel another; a REST connector to an ERP or DMS plugs into the same interface.
- **Files never pass through the API.** The browser asks the API to sign an S3 multipart upload and PUTs each part itself; downloads are short-lived signed links. The API stays small and large files cost it nothing. Excel is read and written with a streaming reader and writer, in batches of 500, so memory stays flat.
- **Jobs live in Postgres.** One in-process worker, progress polled every 2 seconds, interrupted jobs failed on restart. Enough for one box; a real queue (SQS) is the upgrade if the API scales out.
- **Types end to end.** The client's API types are generated from the server's Swagger, errors carry a code the client translates, and every user-facing string is an i18n key, so there are no raw server messages on screen.
- **ECharts, tree-shaken and lazy**, with colours read from the design tokens at draw time so charts follow light and dark.
- **Deployment.** Client on Vercel. API as a Docker image built on a laptop and pushed to ECR, run on one EC2 box behind Caddy (automatic HTTPS), database on RDS in the same region, S3 for files. The EC2 role gives S3 access, so no AWS keys sit on the server.
- **Tests.** 95 server tests (metrics, insights, ingest, files, jobs, import, export, forecast, settings, currency, AI) run against a throwaway Postgres; client tests cover screens, the import mapping, uploads, selection and export, formatting, and a check that all eight languages have every key.

## Patterns in the data

- **One branch carries the problem.** Lakeside (Bangalore) delivered 6 cars from 79 leads (7.6%). The other branches deliver 31-47. All five of its reps convert at 5-11%, so it is a branch-wide process problem (follow-up and finance approvals), not one weak salesperson. At the group rate it would have sold about 19 more cars.
- **A quarter of lost leads were avoidable.** 288 leads were lost, worth ₹69.7 Cr. 76 of them (₹17.7 Cr) were lost to "Financing not approved" or "Unresponsive after follow-up": reasons the dealership controls. The other reasons are spread evenly, which is why there is no single market story.
- **The pipeline is going cold.** Of 62 open leads (₹15.2 Cr), 39 (₹9.2 Cr) have had no activity for a week. Several deals are past their expected close date.
- **Deliveries run late.** 72 of 160 deliveries were late; the biggest single cause is the customer asking to change the date (18 cases), followed by logistics and allocation.
- **The targets look mis-scaled.** They add up to about ₹313 Cr and 1,426 cars against ₹38.9 Cr and 160 delivered (about 12%). Rather than hide it, I show the numbers, cap the target-gap insight at "medium" so it cannot outrank actionable items, and say so on the Forecast. Someone should confirm the targets with the client.
- **14 lost leads (all December) have no loss reason and no "lost" event.** Their status is the source of truth; their reason shows as "Unknown".
- **Branch managers own no leads.** Rep views list the 25 sales officers.

## What needs data the import does not carry yet

Response time and speed-to-lead, discounts and add-on revenue per car, finance approval by lender, test drives and calls per rep, orders against deliveries and cancellations, and stock and its age. None of these columns exist, so none is invented. The import is the place to add them; the rules, patterns and reports above pick up new fields through a short list in one file each.

## What I would build next

1. **Import sets for branches, reps, targets and deliveries**, each with a template and a mapping, so a group can start from spreadsheets alone. Leads are done first because they carry the value.
2. **Alerts where managers already are** (WhatsApp, email): "5 leads at Highway have gone quiet" as a message, not a dashboard visit.
3. **Roles**: a branch manager sees their branch and their reps, a CEO sees all.
4. **Live connectors** to the dealer management system, so numbers refresh without a file.
5. **Real queue and materialized views** if data or traffic grows (SQS for jobs, materialized monthly aggregates).
6. **A knowledge-graph view of a lead's journey** (who touched it, where it stalled) once there is enough history to make it more than a picture.

## How the AI is kept honest

The model never queries data and never does arithmetic.

- **Facts, not access.** The server builds one compact pack from what the dashboard already computes (KPIs, branches, reps, sources, funnel, ranked actions, forecast), with every figure pre-formatted the way it appears on screen ("₹38.9 Cr", "7.6%"). The model is told to copy figures exactly and to say so when the data does not answer a question.
- **No customer data.** The pack has branches, reps and aggregates only; no customer names or phone numbers leave the server. A test checks this against the database.
- **Checked afterwards.** Every number in the answer is compared with the pack. A figure the model could not have copied (a sum it worked out, or a slip) is listed under the answer as "check these figures". An answer can still be wrong in words, which is why every answer says what it was written from and when.
- **Data caveats travel with the facts.** The pack tells the model that targets in this dataset are far above sales, so it does not call a branch a failure for missing them.
- **Provider and cost control.** Groq first, Gemini as fallback, plain `fetch`, no SDK. Answers are cached for 10 minutes, there is a shared per-minute cap, and summaries are written only when someone asks, so a free tier is enough. With no key set, no AI screen appears at all.
- **Model names are config, not code.** Free-tier model lineups change every few months. The defaults (`openai/gpt-oss-120b` on Groq, the `gemini-flash-latest` alias on Gemini) can be overridden in `.env`, and `GET /ai/models` lists what each key can use, so a retired name is a one-minute fix. A failed call returns the provider's own reason.
- **Not streamed.** Answers arrive whole with a skeleton while they are written. Streaming is a later polish.

## Things I chose not to do

- No login (the brief says skip it), so the public deployment has the demo reset switched off.
- No Redis, no microservices, no GraphQL: one process, one database, REST with a typed client.
- No ERP "real-time" streaming. The brief says real-time in its title; the honest version of that is a connector that polls, which I listed above instead of faking.
