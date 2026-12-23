# v0.2 implementation plan, versioning, and checkpoints

Status: proposed. No application code changes until the design is approved (gate G1).

## Versioning and checkpoint strategy

- **Baseline first.** Before any v0.2 work: sync the pending v0.1 files, commit, and tag `v0.1.0`. Rollback target for everything below.
- **Branch:** `iteration/v0.2`. Each phase ends with an annotated tag `v0.2.0-alpha.N` on that branch. `main` stays at v0.1.0 until G7.
- **Additive, not in place.** The new experience is a new nerdlet (`audit-wizard`) beside the existing `fedramp-auditor` nerdlet, which stays untouched and launchable until v0.2.0 is accepted. A bad alpha costs nothing. The old nerdlet is removed in the release commit.
- **Docs travel with code:** `docs/iterations/v0.2/` (these files), `docs/adr/` for decisions, `CHANGELOG.md` updated per tag (Keep a Changelog format).
- **Saved-data compatibility:** every saved audit carries `schemaVersion`. Readers must handle all previous versions; there is no destructive migration.
- **Release:** bump `package.json` and root `nr1.json` description to 0.2.0 only at release.

| Gate | When | Who decides | Pass criteria |
|------|------|-------------|---------------|
| G0 | Now | Owner | v0.1.0 tagged; pending files pushed |
| G1 | After this round | Owner + Jake | Mockups and journeys reviewed; ADR 0001 and open questions answered |
| G2 | After spikes | Owner | Spike results recorded in ADRs; scope of stretch items decided |
| G3-G6 | Alpha 1-4 | Owner (+ Jake for G4, G6) | Phase demo on a real FedRAMP account (impersonation) and a non-FedRAMP account |
| G7 | Before release | Owner + Jake | Persona walkthroughs pass; a11y check; dependency/audit check; README updated |

## Phases

| Phase | Output | Tag | Effort |
|-------|--------|-----|--------|
| P0 Baseline and docs | v0.1.0 tag, this doc set, ADR 0001, CHANGELOG | v0.1.0 | done by owner in ~10 min |
| P1 Spikes (time-boxed) | Written results: (a) NerdStorage user-scope write/read with 64 KB chunking, (b) account-scope write by a non-admin user, (c) Joyride in a nerdlet: runs on the nerdlet's React 17, inside the iframe, measured bundle size, `npm audit` on its dependency tree, keyboard/focus. Source review of v3.2.0 already shows: MIT, peer React 16.8-19, ten direct dependencies, no network calls in `src`, built-in focus trap, inline styles (brandable) (d) `mailto:` opens from inside the nerdlet iframe (e) permalinks: `navigation.getOpenNerdletLocation` with `urlState` and `nerdlet.setUrlState` round-trip an audit ID, and the full URL shape for a copyable link | none (throwaway) | 1-2 d |
| P2 Data dictionary | `dataDictionary.js`, generated markdown, "Data source" drawer, drift test | alpha.1 | 1-2 d |
| P3 Audit core + wizard + results nav | `AuditResult` model, wizard (6 steps), Findings/Evidence results, source banners | alpha.2 | 3-5 d |
| P4 Saved audits (creator-only) | Snapshot save/list/open/delete, chunking, manifest, content hash | alpha.3 | 2-4 d |
| P4b Audit workspace and lifecycle | Status chips, next-action card, checklist, event log, supplements, report revisions, `.ics` reminder, permalinks; see [06](06-async-audit-lifecycle.md) and [ADR 0002](../../adr/0002-audit-lifecycle-supplements.md) | alpha.3 | 3-5 d |
| P5 Executive report | Self-contained HTML report with account-team box and limits statement | alpha.4 | 2-3 d |
| P5b Account-team request loop | Prefilled `mailto:` plus copy fallback; CSV parser accepts contact columns; template download; see [05](05-account-team-data-request.md) | alpha.4 | 1-2 d |
| P6a Tour (stretch) | Joyride or own coach marks, per spike | alpha.5 | 1-2 d |
| P6b Shared audits (stretch) | Per-account slices in account scope, reassembly by viewer | alpha.6 | 4-6 d |

Core (P2-P5 including P4b and P5b) is about 12-21 days; with both stretch items about 17-29. The lifecycle work (P4b) is the main addition since the first plan. P3 and P4 carry the most risk; P2 can start immediately after G1 because it depends on nothing in the spikes.

## Architectural decisions

1. **One `AuditResult` object.** Today `runAudit` merges five service results into component state. v0.2 produces a single serializable `AuditResult` (scope, run metadata, per-check results with per-account success/failure, derived statuses, schema version). The UI, the saved snapshot, and the report are all views of that object, which is what makes "point-in-time" true and keeps exports consistent with what was on screen. Existing services are reused unchanged inside it.
2. **Snapshots store results, not queries to re-run.** Re-running would not be point-in-time.
3. **Integrity:** a SHA-256 over the canonical result JSON (browser WebCrypto, no dependency) is stored and printed on the report as the report ID. This detects accidental changes and mismatched copies; it is not tamper-proof, since a user can edit stored documents, and the UI must not claim otherwise.
4. **Per-account slices from day one** in the snapshot format, even for creator-only saves, so shared audits (P6b) do not need a format change.
5. **Dictionary ids in the UI** (`data-dict-id`) from P2 onward, so every later feature is traceable by default.

## Risks and mitigations

| Risk | Mitigation |
|------|------------|
| Account-scope write is restricted for some roles | Spike P1b before committing P6b; creator-only works regardless |
| Partial access to a multi-account audit | Viewers see only the slices they can read, clearly labeled "N of M accounts visible"; never show totals for the whole audit |
| Joyride adds weight/supply-chain surface for public-sector reviewers | Spike gate; fallback to own coach marks; dependency stays out of core |
| Saved audits read as attestations | Fixed label "Generated by this tool from live data on <date>. Not an attestation by New Relic." on every saved view and report; no edit controls |
| Executive misreads "pass" as full FedRAMP authorization | Result wording limited to endpoint configuration; limits statement on page one |
| Old tabs users lose a habit | Old nerdlet stays until G7 |

## Follow-ups (not started; recorded 2026-12-23)

Names of internal people and internal source details are kept out of this public repository; they live in private notes.

| # | Follow-up | Blocks |
|---|-----------|--------|
| F1 | **Inventory the known internal data sources** that cover non-agent ingest (API, OpenTelemetry, integrations), as a prerequisite to the internal data-retrieval process. Validate the list with the two subject-matter experts first; the assistant then reviews the known internal sources to build the inventory. Output goes to private notes, not this repo | Final label and content of the "API & OpenTelemetry data" page; the account-team export runbook |
| F2 | **Define the account-team export steps** (who runs what to produce the CSV). Usually the solutions consultant or TSM; the account executive stays on all communication. Private runbook | The request loop being useful end to end; not the customer-side build |
| F3 | Owner sign-off on the status-color exception to the brand playbook (see [02](02-ux-design-options.md)) | Final styling of status pills |
| F4 | Decide on embedding brand fonts in the exported report; confirm logo policy | Report visual polish |
| F5 | Jake to confirm layout B (owner has chosen it) | None |

## Immediate next steps (owner)

1. Sync pending v0.1 files, commit, push, then `git tag -a v0.1.0 -m "v0.1 read-only auditor baseline"` and `git push origin v0.1.0` (commands in the chat reply).
2. Review `fedramp-auditor-v0.2-mockups.html` and the journeys with Jake; answer the open questions in 01 and the decisions at the end of the chat reply.
3. Approve, then start with P1 and P2 in parallel.
