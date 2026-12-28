# Changelog

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow semantic versioning.

## [Unreleased]

### Planned: v0.2

Planning documents only; see `docs/iterations/v0.2/`.

## [0.1.1] - 2026-12-28

Bug-fix release found in the first real-data test (a commercial account running the demo data stack). Also carries the v0.2 planning documents; no v0.2 features are included.

### Fixed

- Infrastructure and Ingest Coverage showed no data even when the account had it. The NRQL calls used the wrong account parameter and read the wrong part of the result. Found in the first real-data test.
- Browser check never counted commercial beacons. The DevTools snippet's pattern for the commercial host required a dot or the start of the string before `bam`, but real beacon URLs have a `/` there, so they were missed. The pattern now matches the URL host.
- Browser check now falls back to the agent's configured `beacon` and `errorBeacon` hosts when no beacon requests were observed (a quiet page or a full resource-timing buffer). The Browser tab shows which evidence the result is based on.
- Ingest Coverage showed "0.00 GB" for small accounts. Volumes now display in MB or KB when under 0.01 GB, and the column is titled "Volume (7d)".
- Opening the app with many accessible accounts (for example an enterprise or internal login) no longer audits all of them automatically. With more than 5 accounts, nothing is selected until the user chooses up to 25 and clicks Refresh audit.

### Verified on real data

- APM collector-host fallback, Infrastructure, Ingest Coverage, Browser listing and classification, and the entitlement banner, on a commercial account.

### Not yet verified

- The `ApplicationAgentContext.fedramp` attribute. It is absent from a commercial account's events, and has not been checked on a FedRAMP account.
- The gov (`gov-bam`) path of the Browser check.

## [0.1.0] - 2026-12-23

Read-only baseline. Persists nothing; export is the only save.

- Nerdlet with five views: Executive Summary, APM, Infrastructure, Browser, Ingest Coverage.
- APM audit using `ApplicationAgentContext.fedramp`, with a NerdGraph collector-host fallback.
- FedRAMP entitlement readiness banner per account.
- Ingest coverage from `NrConsumption`, with optional account-team CSV import (parsed in session).
- Browser check via a copyable console snippet and in-session grading of pasted JSON.
- CSV and JSON evidence export; "Data as of" stamp.
- `fedramp-scorecard` dashboard visualization.
