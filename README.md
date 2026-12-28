# FedRAMP Endpoint Compliance Auditor (`nr1-fedramp-auditor`)

A client-side [New Relic One](https://docs.newrelic.com/docs/new-relic-solutions/build-nr-ui/intro-to-sdk/) Nerdpack that lets a New Relic account
administrator audit their own accounts for **FedRAMP Moderate** endpoint
compliance across APM, Infrastructure, and Browser, and **export** the results as
evidence for an ATO package or internal security review.

It is a **read-only report visualizer** — it queries, visualizes, filters, and
exports. It does **not** save any user-edited state and never records a
compliance judgment of its own (the tool computes and displays; it does not
"attest" anything on New Relic's behalf).

- Runs **100% in the browser**, zero backend, **zero external egress**.
- Uses only the official `nr1` SDK read APIs (`NerdGraphQuery`, `NrqlQuery`,
  `AccountsQuery`). No writes, no `NerdStorage`, no `localStorage`.
- Never prompts for a User API key — relies on the signed-in `nr1` session.
- Inside a FedRAMP account, `NerdGraphQuery`/`NrqlQuery` target the gov API
  automatically, so no endpoint host is hardcoded.

> **Status: work in progress.** Core data services + an interactive design
> prototype (`demo/`) are in place. The nerdlet UI tabs, the Infrastructure and
> Browser services, and the `fedramp-scorecard` visualization are still being
> built — see [Roadmap](#roadmap).

---

## How the APM audit works

Per running instance:

1. **`ApplicationAgentContext` `fedramp` flag (where reported).** One NRQL query
   per account returns a per-instance `fedramp` boolean:

   ```sql
   FROM ApplicationAgentContext
   SELECT latest(fedramp) AS fedramp, latest(host) AS host,
          latest(`agent.version`) AS agentVersion, latest(`agent.language`) AS language
   FACET appName, instanceName, `entity.guid` SINCE 1 day ago LIMIT MAX
   ```

   `true` → **COMPLIANT**, `false` → **NON-COMPLIANT**. Not every account
   reports it. When checked (2026-12-28) it was `true` on every app across a
   set of 30 FedRAMP accounts, in six agent languages (Ruby, Java, .NET, Python,
   Node.js, Go). It was absent on a commercial account and on one other account
   that is marked FedRAMP but whose agents report a commercial collector host.
   We have not seen a `false` value, so a missing value is not treated as
   non-compliant. An instance whose row has no value is not covered by this
   step. The query never selects `licenseKey`.

2. **Collector host (everything else).** Read the collector host each agent
   reports from `applicationInstancesV2` (`agentSettingsAttributes` /
   `environmentAttributes`, keys `newrelic.host` or `newrelic.collector.host`).
   `gov-collector.newrelic.com` → **COMPLIANT**; anything else, including
   unset → **NON-COMPLIANT**; attribute absent → **CHECK MANUALLY**. Verified
   against real data on a commercial account (Node agent) and read back from
   `environmentAttributes` on a Ruby agent.

   **Conflicting signals show as a review item, not a failure.** If an instance
   reports a commercial collector host but also reports the FedRAMP browser
   beacon (`gov-bam.nr-data.net`), the result is **CHECK MANUALLY** with a
   reason starting "Review:". The tool does not yet know which signal is right,
   so it does not call that case non-compliant. Check the agent's configured
   endpoint against the FedRAMP endpoint documentation.

An application is treated as compliant only when **all** of its instances are.
This reflects what each agent reports about its own configuration, not
network-level proof of where traffic goes.

## Ingest coverage

Because the APM audit covers APM only, the **Ingest Coverage** view uses
`NrConsumption` to show every data type the account ingests and the gov endpoint
each must use, so non-APM telemetry (Logs, Metrics, Traces/OTLP, Browser, Infra)
isn't overlooked:

```sql
FROM NrConsumption SELECT sum(GigabytesIngested) AS 'GB' FACET usageMetric SINCE 1 week ago LIMIT MAX
```

Account-level FedRAMP routing status is not customer-queryable, so it is shown as
read-only context derived from the running environment — never an editable
"attested" field.

## FedRAMP endpoints

Compliant/commercial endpoint constants live in
`nerdlets/fedramp-auditor/constants/endpoints.js`, sourced from the public
[FedRAMP-compliant endpoints](https://docs.newrelic.com/docs/security/security-privacy/compliance/fedramp-compliant-endpoints/)
documentation (e.g. APM `collector.newrelic.com` → `gov-collector.newrelic.com`).

---

## Prerequisites

- Node.js LTS (≥ 16) and the New Relic One CLI (`nr1`) — see
  [Build on New Relic](https://docs.newrelic.com/docs/new-relic-solutions/build-nr-ui/intro-to-sdk/).
- Access to a New Relic FedRAMP Moderate account.

## Develop locally

```bash
nr1 nerdpack:uuid -gf    # assign a UUID (replaces the REPLACE_WITH_UUID_* placeholders)
npm install              # dev tooling (lint/test)
nr1 nerdpack:serve       # local dev server → open the printed ?nerdpacks=local link
```

## Test / lint

```bash
npm test                 # jest unit tests
npm run lint             # eslint
npm run audit:prod       # npm audit for shipped deps only
```

## Deploy (account owner)

```bash
nr1 nerdpack:publish
nr1 nerdpack:deploy -c STABLE
nr1 nerdpack:subscribe -c STABLE
```

> **FedRAMP High note:** customer-published Nerdpacks can't be self-published into
> FedRAMP High, which only allows signed, allowlisted first-party Nerdpacks. This
> Nerdpack targets FedRAMP **Moderate**. The code never hardcodes platform URLs
> and uses `nr1` navigation helpers instead.

## Project layout

```
nr1-fedramp-auditor/
├── nr1.json                                   # NERDPACK (UUID placeholder)
├── package.json
├── demo/prototype.html                        # interactive design prototype (synthetic data only)
├── launchers/fedramp-auditor-launcher/nr1.json
├── nerdlets/fedramp-auditor/
│   ├── nr1.json
│   ├── constants/endpoints.js                 # FedRAMP endpoints, ingest map, classifiers
│   ├── services/apmAuditService.js            # fedramp flag where reported + collector host (applicationInstancesV2)
│   └── utils/exportUtils.js                   # client-side CSV/JSON export
├── test/__mocks__/nr1.js
└── visualizations/fedramp-scorecard/nr1.json
```

## Roadmap

- Nerdlet UI (`index.js` + tab components) rendering the services read-only.
- `services/infraAuditService.js` (`SystemSample` + Inventory deep-links),
  `services/browserAuditService.js` + a DevTools console snippet (guided check).
- `fedramp-scorecard` dashboard visualization.

## Design notes

Built following the patterns in the public New Relic Labs example Nerdpacks
([nr-labs-pathpoint](https://github.com/newrelic/nr-labs-pathpoint),
[nr-labs-widget-pack](https://github.com/newrelic/nr-labs-widget-pack),
[nr-labs-components](https://github.com/newrelic/nr-labs-components)). Target
runtime is React 17 (`react`/`react-dom`/`nr1` are provided by the CLI).

## License

MIT. See [LICENSE](LICENSE).

## Disclaimer

Community project, not an official New Relic product. It reports what agents
self-report about their own configuration and which data types an account
ingests; it is an aid to a FedRAMP review, not a certification, and it never
attests compliance on New Relic's behalf. All sample data in `demo/` is
synthetic.
