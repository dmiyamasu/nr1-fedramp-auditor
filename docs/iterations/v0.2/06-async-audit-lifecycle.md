# Handling the out-of-band steps: audit lifecycle (v0.2 draft)

Mockup: screen 4 "Audit workspace" and screen 6 "Report" in `fedramp-auditor-v0.2-mockups.html`.

## The problem

A complete audit needs steps by other people, over days:

1. Customer sends the request email. 2. Account team receives it. 3. A solutions consultant (SC) or TSM prepares the data. 4. Account team emails the CSV back. 5. Customer receives it. 6. Customer attaches it to the unfinished audit. 7. Customer views the final report. 8. Customer exports it. 9. Customer shares it with management.

Steps 2 to 4 cannot be seen by the tool at all. A wizard that waits for them breaks (tab closed, session ended, days pass) and an audit that looks finished when it is not is worse. So the design has to keep the user aware that the audit is incomplete, say what the single next step is, and never block the parts that are already useful.

## Options considered

| Option | Verdict |
|--------|---------|
| Keep the wizard open until the file arrives | Rejected. Cannot survive days; hides that the audit is unfinished |
| Wizard ends at Save; saved audit gets a status, one next action, a checklist and an activity log (**audit workspace**) | **Recommended** |
| Treat the account-team file as a separate second audit | Rejected. Splits one story across two records and two reports |
| In-app request inbox with notifications | Rejected. Needs a backend; the tool is client-side only |

## Recommended design

**1. The wizard ends at Save** (step 6 "Save and next steps"). It states plainly: "This audit is not finished yet" and what happens next.

**2. A saved audit has an explicit status**, shown as a chip everywhere it appears (home list, workspace header, report):

| Status | Meaning | Next action offered |
|--------|---------|---------------------|
| Preliminary: action needed | Saved; account-team data not requested yet | Request by email, or "Not needed for this audit" |
| Preliminary: waiting on account team | User reported the request as sent | Attach the file; send again; add calendar reminder |
| Complete | Account-team file attached | View final report, export |
| Closed: API & OpenTelemetry data not verified | User chose "Not needed for this audit" | Request it now |

Status always has words and a symbol, never color alone.

**"Not needed" is not "complete".** The owner accepted this state (2026-12-23) with a condition: it must say the audit may not be complete until the data has been validated by the account team. So it is never labeled "Complete" and never shown with a success color. It uses the "could not verify" tint with a "!" symbol, the workspace says "This audit may not be complete until your account team has validated that data", and the report opens with a scope note saying the same. It is still a scope choice recorded in the log, not an attestation.

**3. One next action, big.** A card at the top of the workspace shows the single thing to do, with secondary actions beside it.

**4. A phased checklist with two lanes.** Seven customer-visible steps; the account team's three steps are shown as one dashed "waiting" step, labeled as not visible to the user. The nine real-world steps are reduced to what the user can act on.

**5. An activity log.** Run, saved, request reported sent, file attached, marked not needed, each with date and "by you". Because the tool cannot see email, "request sent" and "file received" are recorded when the user says so; the screen says this.

**6. Home surfaces waiting audits.** A banner on the home screen names audits waiting on others and how long they have waited, so the audit is not forgotten between sessions.

**7. A calendar reminder file.** "Add calendar reminder" downloads an `.ics` file generated in the browser (no backend, no dependency; works in any calendar app). It is the only reminder mechanism; the tool cannot send notifications.

**8. Reports are revisions, never edits.** Report 1 is "Preliminary" and says so in a highlighted banner and in its scope section. When the file is attached, Report 2 "Complete" is created with its own ID. Report 1 stays unchanged. Both appear in the audit's report list.

**9. Two as-of dates.** A report that includes the account-team file shows self-service data "as of" the run time and the file's data "as of" its own date. The file check warns when they are days apart.

**10. File check before attaching.** The CSV is validated in the browser: do its account IDs match the audit, does an audit reference match, how old is the data. Mismatches block nothing silently; the user sees them and decides.

**11. Honest preliminary exports.** The user can export a Preliminary report at any time. It cannot be mistaken for a final one: banner, "not yet included" section, and a different report ID.

**12. Accountability stays in the loop.** The account executive is copied on every request email, and both the AE and the SC or TSM appear in the report's contact box.

## Data model (informs ADR 0002)

An audit is three things, each stored separately:

- **Base snapshot:** immutable results from the run, with a hash.
- **Supplements:** immutable attachments added later (the account-team file), each with its own as-of date and hash.
- **Events:** an append-only log (run, saved, request reported sent, file attached, not needed).

Reports are rendered from base plus supplements at a point in time and carry a revision number and a hash of what they include.

## Account-team side (to define)

The steps the account team follows to produce the file are not defined yet. This is a follow-up item owned outside this repository; the CSV spec in [05](05-account-team-data-request.md) is the contract it must meet, so the customer-side build is not blocked. The runbook belongs with the other internal notes, not in this public repo.

## Decided

1. "Not needed for this audit" is allowed (owner, 2026-12-23), with the "may not be complete until validated" wording above.
2. The connected progress list (state-aware vertical line) is adopted; rationale in [02](02-ux-design-options.md), Decision 9.

## Open decisions

1. At what gap between run time and file date do we warn? Proposed: show both dates always; flag "3 or more days apart".
3. Should an audit older than N days still waiting be flagged on home? Proposed: show elapsed days only, no alarms.
