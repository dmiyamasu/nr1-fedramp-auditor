# Account-team data request loop (v0.2 draft)

## Why this exists

Customers can see how much data they ingest by type (`NrConsumption` by `usageMetric`), but nothing they can query shows which endpoint a given payload arrived on. For agent-based sources the auditor has a signal (APM, partly infrastructure). For on-host integrations, direct OTLP and API ingest it has none. Today the answer is the optional account-team CSV; v0.2 turns that into a complete, guided loop.

## The loop

1. **Request.** In the wizard (or from the Ingest coverage page, or the report), the admin clicks "Request additional FedRAMP data from your account team". A `mailto:` link opens a prefilled email.
2. **Internal export.** The account team runs its internal queries and produces the ingest-routing CSV. This step and its tooling are internal and not part of this repository.
3. **Import.** The admin attaches the CSV in the wizard (step "Checks", ingest option). It is parsed in the browser and kept inside the saved audit only if the admin saves.
4. **Report.** Ingest coverage shows routing results; the report's contact box uses the contact from the file.

## Assumption check

Assumption: the account team needs internal staging NRQL to produce this data.

- Consistent with what has been established: customers have no query that shows endpoint of arrival, and you have stated that staging is available to account teams and not customers.
- Not confirmed: which exact queries or metrics are run, and which inputs they need (account ID only, org ID, time range, data types). Names from an earlier AI-generated summary were never verified and must not be relied on.
- Treatment: the email asks for inputs that are cheap to include and plausibly needed (account IDs and names, time window, data-type volumes). The input list is a draft until an account-team member who runs these queries confirms it. This is not a blocker for design.

## Email request (mailto) spec

| Part | Content |
|------|---------|
| To | The solutions consultant or TSM, if the user entered one (they are the person likely to run the export). Otherwise the account executive. No address is hardcoded in the public repo |
| Cc | The account executive (AE), always, when the To address is someone else. The AE stays on every communication |
| Subject | `FedRAMP data request: <audit name> (accounts <ids>)` |
| Body | Organization name; each selected account with ID, name and FedRAMP entitlement status; audit name, run time, tool version; an **audit reference** (e.g. `FA-9f3c1a`) the file should echo back; a link back to the audit (see permalinks in [02](02-ux-design-options.md)); data types seen with GB for the last 7 days; "Requested by" placeholder; the ask: run the internal endpoint review and email back the ingest-routing file (.csv) |
| Never included | License keys, API keys, user emails (placeholder only), per-application or per-host lists |
| Length | Many mail clients truncate long `mailto:` URLs (around 2,000 characters is a safe limit). Above that, the link is replaced by "Copy request text" only |
| Fallback | A "Copy request text" button always sits beside the link. It uses the same copy method as the existing console-snippet buttons, because the async clipboard API is blocked in the nerdlet iframe |

The tool never sends anything. The user's own email app sends it, so the user reviews and edits it first.

Unverified: whether a `mailto:` link opens from inside the New Relic nerdlet iframe. Sandboxed frames can block navigation to external schemes. This is spike item P1d; the copy fallback makes the feature work either way.

## Account-team CSV, v1 spec (public, so any internal tool can target it)

Existing columns (already parsed): `account_id` (required), `request_type`, `percent_non_gov`, `percent_gov`, `notes`, `snapshot_date`.

New optional columns:

- `audit_ref`: the audit reference from the request email. If present and different from the audit it is attached to, the tool warns before attaching.
- Contacts by role: `ae_name`, `ae_email`, `sc_name`, `sc_email`, `tsm_name`, `tsm_email`. The first non-empty value across rows is used. If the wizard field is also filled, the wizard value wins and the file value is shown as a suggestion.

Checks run in the browser before the file is attached (results shown, nothing blocked silently): every `account_id` is in the audit; `audit_ref` matches; `snapshot_date` is shown next to the audit's run date.

Rules:

- Contact details from a file are labeled "from imported file" in the report, because a CSV can be edited by whoever holds it.
- Unknown columns are ignored and listed to the user, as today.
- The spec is versioned in `docs/` with an example file the wizard can download as a template.

## Who runs it

Per the owner: usually the solutions consultant or technical success manager; the account executive stays on all communications. The steps they follow to produce the file are **not yet defined** (open follow-up, owner outside this repo). It belongs in an internal runbook, not this public repository.

## How the customer sees the wait

This loop spans days and nine steps. The customer-facing design for that (status, one next action, activity log, preliminary vs complete reports, reminder file) is in [06-async-audit-lifecycle.md](06-async-audit-lifecycle.md).

## Open questions

1. Who owns the internal runbook and the private query notes, and where do they live (Confluence page, private repo)?
2. Which inputs does the account team actually need in the email?
3. Should the report say how long such requests usually take? (Proposed: no; timing is not ours to promise.)
