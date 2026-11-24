# Decisions

This is the story of how Vantage was built: what it set out to do, why each choice was made, how it grew phase by phase, what the data showed along the way, and where it goes next.

**Reading guide**

- What was built and why: sections 1 to 5
- Key product decisions and tradeoffs: sections 6, 7, 8 and 11
- Interesting patterns in the data: section 9
- What comes next with more time: section 12

## 1. Where it started

The brief supplied a dealership group's leads and asked for a real-time dealer dashboard. The first question was who would open it. The answer was a CEO with about a minute and three questions: **what is healthy, what is not, and what to do about it.**

Most dashboards answer the first question with a wall of charts and leave the other two to the reader. Vantage sets out to answer all three on the first screen. So the Overview does not open with a chart. It opens with one sentence, written from the data:

> Lakeside Toyota converts 7.6% of its leads against 31.4% for the group: 6 cars from 79 leads.

That sentence, after the first working query, settled the direction of the product. Under it sit the numbers a dealership group lives by, then a ranked list of actions with the money at stake, then the branch league.

### What it brings the people who use it

- **The CEO** reads the state of the group in under a minute and knows which branch to call.
- **A branch manager** gets a ranked to-do list with a named owner and a next step, not a report to interpret.
- **Anyone** can trace a number: click through from group to branch to rep to the individual leads.
- **Nobody** has to trust a black box. Each action says why it ranks where it does, and each alert states the rupees at stake.

### What it found in the supplied data

| Finding                                                              | Size                                                        |
| -------------------------------------------------------------------- | ----------------------------------------------------------- |
| One branch converts far below the rest, across every one of its reps | 6 cars from 79 leads, about 19 cars short of the group rate |
| Lost deals the dealership could have kept (financing, no follow-up)  | 76 leads, ₹17.7 Cr                                          |
| Open pipeline with no activity for a week                            | 39 of 62 leads, ₹9.2 Cr                                     |
| Deliveries that ran late                                             | 72 of 160                                                   |

## 2. How the product was framed

Industrial IQ describes three layers. They became the spine of the product, not marketing words.

```mermaid
flowchart LR
    A["Data layer<br/>Excel import, connectors,<br/>validation, history"] --> B["Analytics layer<br/>KPIs, funnel, drill-down,<br/>compare, rankings, reports"]
    B --> C["Intelligence layer<br/>Action Center, patterns,<br/>forecast, AI summaries"]
    C --> D["Decision<br/>who to call, what to fix,<br/>what it is worth"]
```

The first screen of an empty workspace walks through these three steps, and one button loads the dataset. Import, connectors and settings are built properly because they are the data layer made real, not decoration.

One more decision came early: every view is a link. Filters (period, branch, source, model) live in the address bar, so a CEO can send a colleague the exact screen on display.

```mermaid
flowchart TB
    O["Overview<br/>headline, pacing, KPIs, actions"] --> B["Branches"]
    B --> BP["Branch page"]
    BP --> R["Rep page"]
    R --> L["Lead list"]
    O --> AC["Action Center<br/>ranked actions + patterns"]
    O --> F["Funnel"]
    O --> FC["Forecast"]
    O --> CMP["Compare<br/>period vs period"]
    O --> RK["Rankings"]
    O --> RP["Reports<br/>build a custom chart"]
    O --> AI["AI Assistant"]
    S["Settings<br/>rules, colours, layout"] -.-> O
```

## 3. What was built and why: phase by phase

The build ran in phases, each on its own branch and merged by pull request, so every step can be reviewed on its own. This is the order, with the reasoning at each step.

```mermaid
flowchart LR
    P1["1 Foundation<br/>repo, CI, design system,<br/>database, i18n"] --> P2["2 Analytics<br/>metrics, Overview,<br/>drill-down"]
    P2 --> P3["3 Data in and out<br/>S3 upload, Excel import,<br/>exports, jobs"]
    P3 --> P4["4 Intelligence<br/>Action Center,<br/>funnel, forecast"]
    P4 --> P5["5 AI<br/>summaries and Q&A<br/>on computed facts"]
    P5 --> P6["6 Deploy<br/>Vercel, EC2, RDS, S3"]
    P6 --> P7["7 Product depth<br/>rules, layout, compare,<br/>rankings, reports, patterns"]
```

**Phase 1, foundation.** The boring parts came first, on purpose: a monorepo, TypeScript end to end, CI from the first commit, design tokens for every colour and size, and every user-facing string as a translation key from day one. Retrofitting any of these later costs far more than doing them first, and they let every later phase move quickly.

**Phase 2, analytics.** The metrics went into SQL on Postgres. The data is relational and the questions are aggregations, so a database is the right tool, and plain SQL kept the logic easy to read and test. This phase also produced the Overview built around the one-sentence headline, and the drill-down from group to branch to rep.

**Phase 3, data in and out.** A dashboard that shows only a fixed sample is a demo. The next question was whether a group could bring its own data, and the answer was a real import: the browser uploads straight to S3 in signed parts, a mapping step says which column is which, a dry run shows what would happen, and a background job loads the rows. Rows that fail come back as an Excel file with the reason for each, so they can be fixed and sent again. Exports work the same way in reverse.

**Phase 4, intelligence.** Here the product moved from showing numbers to suggesting actions. Seven rules (lagging branch, overdue deals, stale leads, lagging rep, fixable losses, delivery delays, target gap) each carry a rupee value. The ranking puts urgency first and money second, because a deal that can still be saved today matters more than a gap that has already happened. The funnel highlights the loss reasons the dealership controls, and a 30-day forecast looks ahead.

**Phase 5, AI.** Written summaries and a question box arrived with one firm rule: the model explains figures the server already computed and never calculates anything itself. Section 10 covers it briefly.

**Phase 6, deploy.** The client went to Vercel. The API runs as a Docker image on EC2 behind HTTPS, with the database on RDS and files in S3, all in one region. The EC2 role grants S3 access, so no AWS keys live on the server. The aim was a live link that behaves like production, not like a demo.

**Phase 7, product depth.** Testing the first version showed that every dealership group judges itself differently, so nothing that sets a colour or raises an alert should be hard-coded. Settings now cover the business rules, status names and colours, and the Overview layout. Period comparison (this month against last month or last year), leaderboards for reps and branches, a guided report builder and repeating-pattern detection followed. A polish pass then covered responsive screens, a mobile navigation bar, formal wording and consistent dropdowns.

## 4. How it works

### The system

```mermaid
flowchart TB
    subgraph Browser["Browser - Vercel"]
        UI["React + Vite + Tailwind<br/>ECharts, 8 languages,<br/>light and dark"]
    end

    subgraph Server["API - Docker on EC2, HTTPS via Caddy"]
        API["NestJS + Fastify<br/>typed REST, Swagger"]
        MET["Metrics and insights<br/>plain SQL"]
        ING["Ingest<br/>connectors, Zod validation"]
        JOB["Job worker<br/>import and export"]
        AIS["AI service<br/>facts, provider, check"]
        SET["Settings and reports<br/>rules, layout, saved reports"]
    end

    DB[("Postgres on RDS")]
    S3[("S3<br/>uploads, exports")]
    LLM["Groq, then Gemini<br/>fallback"]

    UI -->|"REST, generated types"| API
    API --> MET --> DB
    API --> ING --> DB
    API --> JOB --> DB
    JOB --> S3
    UI -->|"signed multipart PUT"| S3
    API --> SET --> DB
    API --> AIS --> LLM
    AIS -->|"facts only"| MET
```

### Importing a file

Large files should not pass through the API, so the browser talks to S3 directly and the API only coordinates.

```mermaid
sequenceDiagram
    participant U as User
    participant B as Browser
    participant A as API
    participant S as S3
    participant W as Job worker
    participant D as Postgres

    U->>B: choose Excel file
    B->>A: request signed upload
    A-->>B: signed part links
    B->>S: upload parts directly
    B->>A: inspect sheet, columns
    U->>B: map columns, run dry run
    B->>A: start import
    A->>W: queue job
    W->>S: stream file in batches of 500
    W->>D: validate, upsert, record batch
    W->>S: write rejected rows with reasons
    B->>A: poll progress every 2 seconds
    A-->>B: done, link to rejected rows
```

Re-importing the same file never duplicates data, because loading is an upsert.

### From data to a ranked action

```mermaid
flowchart LR
    D[("Leads, deliveries,<br/>events, targets")] --> R["Seven rules<br/>lagging branch, overdue deals,<br/>stale leads, lagging rep,<br/>fixable losses, delivery delays,<br/>target gap"]
    R --> V["Rupees at stake<br/>and recoverable"]
    V --> K["Ranked<br/>urgency tier, then rupees"]
    K --> O["Action with owner,<br/>next step, evidence"]
    D --> PT["Pattern queries<br/>loss concentration, weak source,<br/>slow model"] --> O
```

The Action Center shows a total at stake, deliberately called a ceiling: actions overlap, so the sum overstates. Beside it sits a realistic recoverable figure, each action's amount times a recovery rate the client sets. That is the number to plan with.

### The report builder

The goal was a Power-BI-style builder without the risk of raw SQL. A report is a description, never a query.

```mermaid
flowchart LR
    U["User picks chart,<br/>group by, measures,<br/>filters"] --> C["Description<br/>not SQL"]
    C --> W["Server checks every id<br/>against a fixed list"]
    W --> Q["Parameterised read-only query<br/>5 s limit, 100 rows"]
    Q --> CH["Bar, line, pie,<br/>scatter, table"]
    CH --> S["Save, show on Overview"]
```

Free-text SQL would be more powerful. It stays held back until a read-only database role exists to run it under.

## 5. What is built

| Area          | What it gives the user                                                                                                                                                                                     |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Overview      | Headline, month pacing with projected landing, KPIs with change and target, running revenue against target, why revenue moved, rupee leaks, top actions, branch heatmap. Cards can be hidden and reordered |
| Drill-down    | Branches, branch page, reps, rep page: the same views, scoped                                                                                                                                              |
| Action Center | Ranked by urgency or by recoverable rupees, each with the amount, an owner and a next step; plus repeating patterns with the evidence behind them                                                          |
| Compare       | Any two periods side by side by branch, rep, source or model                                                                                                                                               |
| Rankings      | Sales leaderboard and best and weakest branches on revenue, cars, conversion or days to deliver                                                                                                            |
| Reports       | Guided builder: chart, group by, measures, filters, correlation; saved reports can be shown on the Overview                                                                                                |
| Funnel        | Where leads drop out and why they were lost                                                                                                                                                                |
| Forecast      | Next 30 days from run-rate and from the stage-weighted open pipeline, plus two what-if sliders                                                                                                             |
| Leads         | Search, filters, sort, select rows or everything matching, export to Excel or JSON                                                                                                                         |
| Import        | Excel upload, column mapping, dry run, background job, rejected rows returned with reasons                                                                                                                 |
| Settings      | Theme, language (8), display currency with live rates, stale-lead threshold, as-of date, business rules, status names and colours, Overview layout                                                         |

## 6. Key product decisions and tradeoffs: trustworthy numbers

A CEO who catches one wrong number stops trusting all of them, so these choices matter more than any feature.

- **"Today" is the last day in the data (31 Dec 2025).** The first attempt used the real date, and every lead looked abandoned. It is now a setting, and the screen says "Data as of 31 Dec 2025".
- **Money is shown in crore and lakh** (₹38.9 Cr), the way an Indian CEO reads it. Other currencies convert at a live rate, with a manual override.
- **Conversion is a cohort rate:** of leads created in a period, the share delivered. The newest month is still maturing, so it looks worse than it will end up. Honesty won over a flattering rate.
- **Targets are compared only when they can be.** Targets are per branch, so a view narrowed by rep, source or model shows no target instead of an invented one.
- **Stale means no activity for 7 days,** and that is a setting. 39 of the 62 open leads qualify.
- **The forecast is simple and labelled.** Run-rate from the last 90 days, and pipeline weighted by how often leads at the same stage ended delivered. The what-if panel says it is a scenario and writes its assumptions underneath.
- **Delivered leads from an import get a delivery record,** because revenue comes from deliveries and a delivered lead without one would vanish from revenue.

## 7. Making it the client's own

Rules live in the database, one settings row each, with defaults written on first start.

- **Business rules:** health thresholds, what counts as lagging, minimum sample sizes, severity cut-offs in rupees, recovery rates, how many best and weakest to show, which loss reasons are fixable.
- **Relative ranking:** the sample targets are about ten times the actual sales, so against targets every branch reads "Act now", which tells nobody anything. Ranking branches against each other (best third green, worst third red) still says where to look, so it became an option.
- **Status names, colours and the Overview layout** are saved the same way. Unknown saved ids are ignored and new widgets appear at the end, so a release never needs a settings migration.
- **One key can be reset** to its default without touching the others.

## 8. Engineering choices

| Choice                       | Why                                                                                                                                                                                                    |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Postgres, plain SQL          | Relational data and aggregation questions; queries over the sample take 15-40 ms, so no cache or materialized views were added                                                                         |
| NestJS + Fastify, connectors | A connector yields normalised rows; Excel and JSON are two connectors, and a REST connector to a dealer system plugs into the same interface                                                           |
| Files straight to S3         | The API stays small; download links are signed and expire                                                                                                                                              |
| Jobs in Postgres             | One worker is enough for one box; SQS is the upgrade path                                                                                                                                              |
| Types end to end             | Client types are generated from the server's Swagger; errors carry a code the client translates; every string is an i18n key                                                                           |
| ECharts, loaded lazily       | Colours are read from design tokens at draw time, so charts follow light and dark                                                                                                                      |
| Tests and CI                 | Server tests run against a throwaway Postgres; client tests cover screens, import, selection, export and a check that all eight languages have every key; CI runs format, types, lint, tests and build |

## 9. Interesting patterns in the data

Once the dashboard worked, running it on the supplied data surfaced things nobody had asked for.

- **One branch carries the problem.** Lakeside (Bangalore) delivered 6 cars from 79 leads (7.6%) while the others deliver 31-47. All five of its reps convert at 5-11%, so this is a branch-wide process issue (follow-up and finance approvals), not one weak salesperson.
- **A quarter of lost leads were avoidable.** Of 288 lost leads (₹69.7 Cr), 76 (₹17.7 Cr) were lost to "Financing not approved" or "Unresponsive after follow-up".
- **The pipeline is going cold.** 39 of 62 open leads (₹9.2 Cr) have had no activity for a week, and several are past their expected close date.
- **Deliveries run late.** 72 of 160 were late; the largest single cause is the customer changing the date (18 cases), then logistics and allocation.
- **The targets look mis-scaled.** They total about ₹313 Cr against ₹38.9 Cr delivered. The numbers are shown as they are, the target-gap insight is capped at "medium" so it cannot outrank actionable items, and the Forecast flags it. It is worth confirming with the client.
- **Some data quirks are visible, not hidden.** 14 December lost leads have no reason (shown as "Unknown"), and branch managers own no leads, so rep views list the 25 sales officers.

## 10. How the AI is kept honest

The model never queries data and never does arithmetic. The server hands it a compact pack of figures the dashboard already computed, and every number in an answer is checked against that pack afterwards; anything that does not match is flagged under the answer. No customer names or phone numbers leave the server. Groq is the first provider and Gemini the fallback, with caching and a rate cap so a free tier is enough.

This is the first version of the intelligence layer. The next phases add a knowledge graph of how leads, reps, branches and reasons connect, and stronger checks on top of it, so answers can cite the path they came from.

## 11. What was kept out on purpose

- No login, as the brief says; the public deployment has the demo reset switched off.
- One process and one database, with REST and a typed client. The brief's "real-time" is met by a connector model that can poll a dealer system, without streaming infrastructure the data size does not need.

## 12. What comes next with more time

1. **Import sets for branches, reps, targets and deliveries,** each with a template, so a group can start from spreadsheets alone.
2. **Alerts where managers already are** (WhatsApp, email): "5 leads at Highway have gone quiet" as a message, not a dashboard visit.
3. **Roles:** a branch manager sees their branch and reps; a CEO sees everything.
4. **Live connectors** to the dealer management system, so numbers refresh without a file.
5. **Knowledge graph and deeper AI checks,** following a lead's journey (who touched it, where it stalled) once there is enough history.
6. **New fields in the import:** response time, discounts and add-ons per car, finance approval by lender, test drives and calls per rep, stock age. The rules, patterns and reports pick up a new field through one short list each.
7. **Scale when needed:** SQS for jobs and materialized monthly aggregates.
