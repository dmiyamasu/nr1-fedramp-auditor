# Personas and user journeys (v0.2 draft)

Written for non-technical review. If a step reads wrong, that is useful feedback; please mark it up.

## Personas

### Persona 1: Customer admin (the auditor)

A New Relic administrator at a public-sector customer. They own the New Relic environment and have been asked, or have decided, to confirm that every account and entity is sending data to FedRAMP-compliant endpoints.

- **Why now:** an ad-hoc audit, usually before a security review, an ATO conversation, or after adding new accounts or agents.
- **Needs:** pick accounts, get a trustworthy answer fast, see what failed and why, keep a record, hand something to leadership.
- **Worries:** "Is this account even FedRAMP-enabled?", "Did the tool miss something?", "Can I defend this number to an auditor?"
- **Knows:** New Relic well. Does not necessarily know NRQL internals or what `ApplicationAgentContext` is.

### Persona 2: Customer executive (the report reader)

A VP or executive at the customer who receives the exported report from Persona 1. They may never open New Relic.

- **Needs:** one page, plain language, clear risk level, what decision is being asked of them.
- **Must not:** act on, or forward, a partial or misread result without talking to the New Relic account team first.
- **So the report always:** shows how to reach the account team, states what the audit does and does not cover, and carries a date, scope, and report ID so versions cannot be confused.

### Supporting stakeholder (not a persona)

The New Relic account team and internal technical staff. They read the data dictionary and are the people executives are told to contact.

## Journey 1: Set up and save a new audit (Persona 1)

**Before you start** (shown on the first wizard screen and in the tour):
- You can sign in to New Relic and see the accounts you want to audit.
- Your accounts have FedRAMP enabled (the tool checks this for you and tells you if not).
- Your APM agents and infrastructure agents have reported data in the last 24 hours; hosts that were off will not appear.
- Browser monitoring needs one optional manual step per app. The tool explains it when you reach it.

| Step | What you see | What you do | What the tool does |
|------|--------------|-------------|--------------------|
| 1. Start | A welcome screen: what this audit checks, what it does not, what you need | Read, click Start | Nothing yet; no data is read |
| 2. Choose accounts | A list of accounts you have access to, each with a "FedRAMP enabled" indicator | Tick one or many | Reads your account list; checks each account's FedRAMP entitlement |
| 3. Choose checks | APM, Infrastructure, Browser, API & OpenTelemetry data, all on by default, each with a one-line explanation | Untick any you do not need; optionally attach the account-team CSV | Nothing yet |
| 4. Describe the audit | Audit name, purpose, and "your New Relic account team contact" fields (optional) | Fill in what helps the reader | Prefills your name and today's date |
| 5. Run | One progress row per check and account; failures shown by row, not hidden | Wait; retry a failed row if offered | Runs read-only queries; never changes anything in New Relic |
| 6. Review and save | A summary of results with the scope and time stamp | Check it looks right; Save; optionally Export report | Saves a point-in-time snapshot you can reopen later |

**If something goes wrong:** an account with no FedRAMP entitlement or no data is reported as "nothing to audit here", not as a pass. A query that fails shows which check and which account, and the rest of the audit still completes.

**What "saved" means:** a frozen copy of what the tool saw at that moment. It cannot be edited. It is not an attestation by you or by New Relic.

## Journey 2: Reopen a saved audit (Persona 1)

1. Open the app; the first screen lists your saved audits (name, date, number of accounts, overall result).
2. Open one. You see exactly what was saved, labeled "As of" its run time.
3. Explore by data source (APM, Infrastructure, Browser, Ingest); every table says where its data came from.
4. Export the report again, or start a new audit to compare against it.
5. Delete a saved audit you no longer need (asks for confirmation).

Stretch: other people with access to the same accounts also see the audit in their list.

## Journey 3: Read the exported report (Persona 2)

1. Open the file you were sent. It is one self-contained page; no New Relic login needed.
2. Top of page: the overall result in words ("All checked systems use FedRAMP endpoints" / "Some systems need attention" / "Unable to verify some systems") and a count of what needs attention.
3. Below: scope (which accounts, when), the three or four findings that matter most, and what each means for the organization in plain language.
4. A box on every report: "Before acting on or sharing this report, contact your New Relic account team" with the contact the admin entered, or a general instruction if none was entered.
5. A last section states what this check covers (data endpoint configuration) and does not cover (full FedRAMP authorization status).

## Journey 4: Ask your account team for data you cannot see yourself (Persona 1)

This journey spans days and involves other people, so it happens in the saved audit, not in the wizard. Full design: [06-async-audit-lifecycle.md](06-async-audit-lifecycle.md).

1. **You:** finish the wizard and save. The audit shows as "Preliminary: action needed" with one next step.
2. **You:** click "Request by email". Your email app opens with the account team (your account executive copied), audit details and a link back to your audit filled in. If it does not open, copy the text.
3. **You:** send it, then tell the tool "I sent it". The audit now shows "Preliminary: waiting on account team". You can add a calendar reminder.
4. **Account team:** receives the request, prepares a file, and emails it to you with your account executive copied. You cannot see this step.
5. **You:** open the audit from your list (the home screen shows it is waiting) and attach the file. The tool checks the file against your audit before attaching.
6. **You:** the audit becomes "Complete". A new, complete report is created; the preliminary one is kept.
7. **You:** export the report, check with your account team, then share it with leadership.

You can export a clearly marked Preliminary report at any point, or mark the extra data "not needed" and close the audit without it. A closed audit is not shown as "Complete": it says that the audit may not be complete until your account team has validated that data, and so does its report.

## First-time experience

If you have no saved audit, a short tour starts when you open the app. You can skip it for now and reopen it any time with "Take the tour". It stops starting by itself once you save your first audit.

## Open questions for review

1. Should "Ingest coverage" appear in the executive report, or stay admin-only? (Proposed: one summary line only.)
2. Is the overall result wording above right for your executives?
3. What should the report show when there is no contact from the wizard or an imported file? (Proposed: "Contact your New Relic account representative or New Relic Support", with no hardcoded address.)
