# UX design options (v0.2 draft)

Mockups for every option below: `fedramp-auditor-v0.2-mockups.html` (static, synthetic data).

## Principles applied

- **Show system status:** every screen shows scope, "as of" time, and where the data came from.
- **Progressive disclosure:** the first screen explains; detail appears when asked for.
- **Error prevention over error messages:** entitlement and access checks happen before the run, not after.
- **Honest empty and partial states:** "nothing to audit" is never shown as a pass; a failed query is shown by account and check.
- **Recognition over recall:** a persistent header carries audit name, accounts, and as-of time on every view.
- **Plain language first, technical detail on demand:** NRQL and endpoint names live in a "Data source" drawer, not in headings.
- **Accessibility:** WCAG 2.1 AA targets: keyboard-operable wizard, visible focus, status never conveyed by color alone, labelled form fields.
- **Built from `nr1` components** so it looks native in New Relic One; the wizard stepper is custom (the SDK has none).

## Decision 1: Navigation and information architecture

The problem: the v0.1 tabs mix a rollup (Executive Summary) with data sources, and none says where its data came from.

| Option | Shape | Pros | Cons |
|--------|-------|------|------|
| A. Overview + source tabs, each with a source banner | Tabs stay, but are renamed "Overview" and "APM / Infrastructure / Browser / Ingest"; each tab opens with a banner: what is checked, query type, accounts, as-of; a "Data source" button opens the dictionary entry | Smallest change, keeps familiar tabs, answers "where does this come from" on every screen | Still tab-based; account dimension is secondary |
| B. Left rail grouped by "Findings" and "Evidence by source" | Findings (what needs attention, sorted by risk) separate from Evidence (per-source tables) | Splits "what should I act on" from "how do I know"; fits both personas | More layout work; rail uses width in the nerdlet |
| C. Single scrolling report | Everything on one page with anchors | Closest to the exported report | Poor for exploring hundreds of rows |

**Decided 2026-12-23 (owner): B**, with A's source banner inside each evidence page. Findings gives the admin a worklist; Evidence keeps the exploration the tabs were useful for. If B proves too heavy in build, fall back to A, which is a strict subset. **C is kept as a possible later stretch goal**, as a read-only "report view" of the same data; not in v0.2 scope. Jake has not yet confirmed; this is the owner's call for now.

## Decision 2: Wizard shape

| Option | Pros | Cons |
|--------|------|------|
| Linear 6-step wizard (Start, Accounts, Checks, Describe, Run, Review/Save) | Matches Jake's "guided wizard"; best for first-time users; natural place for preconditions | Slower for repeat users |
| Single-page form | Fast | Does not guide; preconditions get skipped |
| Wizard first-time, "quick run" repeat | Best of both | Two paths to maintain |

**Recommendation: the linear wizard now**, with Back and step-jumping on completed steps, and a "Start from a previous audit's settings" shortcut once saved audits exist. Defer a quick-run mode until real usage shows it is needed.

Decision rule for steps: a step exists only if the user must decide something or must be told something. That is why "Start" and "Describe" stay and there is no separate "Confirm accounts" screen.

## Decision 3: Home screen

The app opens on **Saved audits** (list plus a primary "New audit" button). First-time users with no saved audits see the welcome content and one button. This replaces v0.1's immediate-run behavior, which was the main source of "I opened it and it showed zeros".

## Decision 4: Executive report format

| Option | Pros | Cons |
|--------|------|------|
| Self-contained HTML with print stylesheet | No dependency, opens anywhere, prints to PDF from the browser, can embed the report ID and hash | Not a native PDF |
| Generated PDF via a library | Native PDF | New dependency, larger bundle, harder layout |
| Extend CSV/JSON only | Nothing new to build | Fails Persona 2 |

**Recommendation: self-contained HTML.** CSV and JSON remain for the admin's evidence.

Layout rule for the report: one screen of conclusions first (overall result in words, counts, what needs attention), then scope, then findings, then method and limits, with the account-team contact box fixed near the top and repeated at the end.

## Decision 5: Product tour

Joyride is a stretch goal behind a spike (see assessment). Proposed tour: 5 stops across the wizard (preconditions, account picker, checks, run, save). It teaches interactions and preconditions only; it never explains compliance.

**Auto-start rule (owner's call):** the tour starts automatically for any user who has no saved audit. "Has no saved audit" is read from the user's saved-audit list, so no separate flag is stored. Guardrails, so the rule does not become a trap:

- It never auto-starts until the saved-audit list has loaded successfully. If loading fails, no tour.
- "Skip for now" is always visible and silences the tour for the current session only (kept in memory; not persisted).
- "Take the tour" is always available on the home screen.
- It starts at most once per session.

Because tour libraries manage focus and overlays, keyboard and screen-reader behavior is part of the spike's pass criteria. The library's source (v3.2.0, uploaded) shows a built-in focus trap and `aria-modal` on tooltips, which helps; it still needs testing inside the nerdlet.

## Decision 6: Requesting data the customer cannot verify

A "Request additional FedRAMP data from your account team" action appears in the wizard (checks step), on the Ingest coverage page, and in the Review step. It opens a prefilled email with a copy fallback. Full spec: [05-account-team-data-request.md](05-account-team-data-request.md).

## Decision 7: Name of the non-agent data page

"Ingest coverage" is not a term New Relic documentation uses, so it is renamed. The FedRAMP endpoints documentation itself uses: **data-ingest APIs** (Metric, Event, Log, Trace), the **OTLP API**, and **integrations that use those APIs**.

| Option | Verdict |
|--------|---------|
| "Non-agent data (API, OTLP)" (owner's suggestion) | Clear in intent, but "non-agent" is not a documented term, and it overstates (see accuracy notes) |
| **"API & OpenTelemetry data"** | **Recommended.** Uses documented words, short enough for a tab, with a one-line subtitle: "Data sent by API, OpenTelemetry (OTLP) or integrations. Cannot be checked from inside your account." |
| "Data by type" | Accurate to the table, but says nothing about why it matters |

Accuracy notes that shape the page, not just the label:

- The usage numbers (`NrConsumption` by `usageMetric`) mix agent-sent and API-sent data. Metrics, logs and traces volumes can be either. The page must show them as context ("data volume seen") and never as "this volume is non-agent".
- Per the FedRAMP endpoints documentation, on-host integrations that report through the infrastructure agent follow that agent's FedRAMP setting. So "on-host integrations" is not always unverifiable; the subtitle says "integrations that use these APIs".
- Internal ids (`ingest.*`, `IngestCoverageTab`, `ingestService`) stay as they are; only user-facing labels change. The dictionary maps label to id.

Status 2026-12-23: the label "API & OpenTelemetry data" is accepted **for now**. Follow-up: once all non-agent ingest data sources are validated with the people who know them, revisit the label and the page's contents (see the private follow-up list in [04-implementation-plan.md](04-implementation-plan.md)).

## Decision 9: Progress list with a connecting line

Owner suggestion: connect the steps with a vertical bar so they read as one sequence. UX review result: **yes, with refinements**, now in the mockup.

- A line makes the list read as one path (Gestalt continuity), which is the point. A plain uniform line would also imply every step is equal and finished, so the line is state-aware: **solid** after a completed step, **dashed** ahead of the current step, **dotted** after a skipped step. The pattern differs, not just the color (WCAG: never color alone; the gray stays above 3:1 on the card).
- Each node keeps an icon (check, arrow, dash, empty) and the words ("do this next", "skipped") so the state survives grayscale and screen readers.
- Semantics: an ordered list with `aria-current="step"` on the current item and hidden text ("Done", "Not started") per item. The line is decoration only.
- Vertical, not a horizontal stepper: seven steps with sentences do not fit a horizontal bar in a nerdlet column.
- The line shows the main path only. Branches ("Export preliminary report", "Not needed for this audit") stay as actions in the next-action card above, so they do not look like steps everyone must pass through.
- The account-team step stays on the line with a different lane label and a dashed node, so the hand-off between "you" and "them" is visible.
- No animation, so reduced-motion settings need no special case.
- Found while reviewing: in the "closed without the data" state, the last steps must not show a green "complete" check. That state now shows the report step as the current step, labeled "data not verified".

## Decision 8: Permalinks (links to a specific audit or view)

The SDK has the pieces. `navigation.getOpenNerdletLocation({ id, urlState })` builds a location with state, and `nerdlet.setUrlState({...})` updates the current page's URL state, so the browser address bar can already be a shareable link. Found in the SDK reference; not yet tried in this project (spike P1e).

Proposed use:

- Link state holds identifiers only: `view` and `auditId` (and report revision). Never results, never account lists beyond what is needed.
- "Copy link" on the audit workspace, and the same link inside the request email so the customer can return to the right audit.
- Limits to state in the UI: a user-scope audit opens only for the user who saved it; anyone else with the app sees "not found or no access"; the recipient needs the Nerdpack available to their accounts.
- Not offered: links that embed result data, or links inside the exported executive report (the report has no login and no app).

## Visual style

Source: New Relic Brand Playbook v1.0 (provided by the owner).

| Use | Value |
|-----|-------|
| Core | New Relic Green `#1CE783`, System Black `#080F11`, Bright White `#FDFCF0` |
| Neutrals | System White `#F1F0E4`, Space Gray `#888C8D`, Absolute White/Black as fallbacks |
| Extended (one family at a time, tints as needed) | Green 1 `#AAF2CE`; Blue 1 `#A3E5E5`, Blue 2 `#3D9DFF`; Magenta 1 `#ECAAD3`, Magenta 2 `#DC466F`; Ember 1 `#F7D354`, Ember 2 `#FF7F4D` |
| Fonts | Mona Sans Variable Condensed Black (headlines), Inter Variable Medium (text), Geist Mono Regular (labels and code, never paragraphs) |
| Rules to respect | Green is the dominant color; build from base, type, accent; check WCAG AA; no colored body copy; no text on gradients; no gradients in dense content |

Choices made, and why:

- **Status colors.** The playbook says not to mix extended color rows in one composition, but a status needs at least three distinguishable states. Proposed: fills of Green 1 (passes), Ember 1 (could not verify), Magenta 1 (needs attention), with Black text, a symbol and words. Black on each tint is 10 to 15:1. Needs sign-off as a product-UI exception.
- **Secondary text.** Space Gray `#888C8D` is 3.3:1 on white, below AA for text, so it is used only for borders and decoration. Secondary text uses a darker derived neutral (`#4B5557`).
- **Fonts are not embedded in mockups or exports.** Fallbacks apply (Inter, then system fonts). In the live nerdlet the platform font applies. Embedding fonts in the exported report adds file weight and needs a license check; open item.
- **Logo.** Not used. The repo is a personal public repository; the playbook restricts logo use, and "New Relic" appears as text only. Confirm before adding any mark.
- **Voice.** The playbook asks for plain language and no jargon. All mockup copy follows that.

In the real nerdlet, `nr1` components and platform theming apply; brand styling is for custom elements and the exported report.

## Not proposed

- Any editing of results, status override, or "mark as compliant" control (see ADR 0001).
- A dashboard-style home with charts before the user has run anything.
