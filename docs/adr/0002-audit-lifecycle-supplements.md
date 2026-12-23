# ADR 0002: Audits are a base snapshot plus supplements plus an event log

- Status: **Proposed**
- Date: 2026-12-22
- Builds on: [ADR 0001](0001-saved-audit-snapshots.md)

## Context

An audit cannot always be finished in one sitting. API and OpenTelemetry data needs a file from the customer's account team, delivered by email days later and attached to the audit. ADR 0001 made saved audits immutable; attaching a file must not break that.

## Decision

Store an audit as three parts, none of which is ever edited after it is written:

1. **Base snapshot:** results of the run, with `schemaVersion` and content hash (ADR 0001).
2. **Supplements:** files attached later (the account-team CSV, parsed). Each has its own as-of date, source description, and hash.
3. **Events:** an append-only log: run, saved, request reported sent, file attached, marked not needed. Events record what the user told the tool; they never change results.

Reports are rendered from the base plus the supplements present at that time. Each report has a revision number and a hash covering what it includes. Earlier revisions stay available.

A "Not needed for this audit" event is allowed (owner, 2026-12-23); it is a scope choice stated in the report, not an attestation. The audit it produces is never labeled "Complete": the status and the report say that it may not be complete until the account team has validated the data.

## Consequences

- "Immutable" holds: adding data creates a supplement and a new report revision; nothing is overwritten.
- The events document is the only part that is rewritten (append). It is metadata; the hash does not cover it, and the UI does not present it as tamper-proof.
- Reports can carry two as-of dates (run time and file date).
- Storage layout must keep each part under the 64 KB document limit, with manifests, and per-account slices for later sharing.
- The CSV spec gains an audit reference and contact columns (see [05](../iterations/v0.2/05-account-team-data-request.md)).

## Alternatives considered

- **Mutate the saved audit when the file arrives:** simplest, but loses point-in-time meaning and the earlier report.
- **A new audit that copies the first one's results:** duplicates data and splits one process into two records.
