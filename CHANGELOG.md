# Changelog

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow semantic versioning.

## [Unreleased] - v0.2 (planned)

Planning documents only; see `docs/iterations/v0.2/`.

## [0.1.0] - 2026-12-23

Read-only baseline. Persists nothing; export is the only save.

- Nerdlet with five views: Executive Summary, APM, Infrastructure, Browser, Ingest Coverage.
- APM audit using `ApplicationAgentContext.fedramp`, with a NerdGraph collector-host fallback.
- FedRAMP entitlement readiness banner per account.
- Ingest coverage from `NrConsumption`, with optional account-team CSV import (parsed in session).
- Browser check via a copyable console snippet and in-session grading of pasted JSON.
- CSV and JSON evidence export; "Data as of" stamp.
- `fedramp-scorecard` dashboard visualization.
