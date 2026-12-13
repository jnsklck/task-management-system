# ProductivityPad implementation specification

This is the implementation handoff for [Wayfinder map #2][map].
Use the [glossary](../GLOSSARY.md) in code, tools and documentation.
Keep the interface German.

**Launch the web app first.**
The Owner must accept the imported data, confirm the encrypted post-import backup and open the hosted app for ordinary use.
Until then, defer **all** MCP work, including exploratory client checks, Agent OAuth, infrastructure, tools and tool tests.
A test deployment or a finished interface does not clear this gate.
See [handoff decision #37][d37].

[Delivery plan](#delivery-plan) · [Records and ordering](#records-and-ordering) · [Browser workflows](#browser-workflows) · [Sync and conflicts](#sync-and-conflicts) · [Change history and Undo](#change-history-and-undo) · [Operations](#operations) · [Web launch](#web-launch) · [Agent access](#agent-access) · [Tool contract](#tool-contract) · [Acceptance tests](#testing-decisions) · [Decision reconciliation](#decision-reconciliation)

## Problem Statement

The Owner relies on one browser to capture commitments, clarify Actions, track Projects and run a Weekly Review.
A decision may be buried in the note of a Done Action, and the Owner may remember a Project by its Outcome or speak a Context name differently from how it is stored.
There is no shared, authoritative copy that Claude Code, ChatGPT for Mac and the dot on iPhone can consult and change safely.
The Owner needs to trust which records an Agent found, see exactly what changed and recover from a mistake without losing subsequent work.

## Solution

Give the Owner one hosted ProductivityPad with the familiar German layout and click paths, live updates across open tabs and a private, reversible Change history.
Move the accepted data and order once, verify the result and prove recovery before switching.
After web launch, connect Agents through one remote MCP server and verify each real client on synthetic data before granting access to the Owner's data.
When choices are otherwise equal, favor the one that lets Agents find the intended records quickly and change them correctly.
Keep operations proportionate to a personal project with one Owner who accepts occasional downtime.

## User Stories

1. As the Owner, I want to sign in on my own domain with a passkey, so that only I can open my ProductivityPad.
2. As the Owner, I want a backup passkey and an offline recovery code, so that losing a device does not lock me out.
3. As the Owner, I want to capture several thoughts in succession from any view, so that I can empty my head without interrupting my work.
4. As the Owner, I want to clarify an Inbox Action in one click, so that I can process a full Inbox quickly.
5. As the Owner, I want to change titles, dates and assignments inline and open detailed notes, so that I can work from the List in front of me.
6. As the Owner, I want Next grouped and filterable by Context, so that I can choose what to do in my current circumstances.
7. As the Owner, I want to maintain and order my Contexts, so that my own vocabulary and priorities guide Next.
8. As the Owner, I want to record when I began waiting even without a Delegate, so that I can follow up on the oldest commitments first.
9. As the Owner, I want to distinguish a Due date from a Defer date, so that work can disappear until it is relevant without changing when it is due.
10. As the Owner, I want to see deferred work on demand, so that I can review or reschedule it early.
11. As the Owner, I want each Project to show its Outcome and contained Actions, so that I can see what remains to reach it.
12. As the Owner, I want a warning when an active Project has no Next Action, so that stalled Projects are easy to find.
13. As the Owner, I want Someday/Maybe to hold both ideas and someday Projects, so that I can activate them when I am ready.
14. As the Owner, I want to complete a Project with or without its open Actions, so that I control exactly what is finished.
15. As the Owner, I want to restore completed work, so that an Action returns to its former List and a Project can be active again.
16. As the Owner, I want the order I set on a Project card to carry through to Next, so that I only prioritize an Action once.
17. As the Owner, I want to search across all Lists and Projects, so that I can recover an answer from a note even after completion.
18. As the Owner, I want familiar shortcuts, drag targets and click counts, so that I can keep working at my current pace on desktop.
19. As the Owner, I want the core workflows to work in Safari on iPhone, so that I can act while away from my Mac.
20. As the Owner, I want to customize my Review prompts, so that I remember every place where loose ends collect.
21. As the Owner, I want to pause and resume the Weekly Review in its tab, so that I can work through all three phases at my own pace.
22. As the Owner, I want edits made during a Weekly Review to persist even if I cancel it, so that useful work survives an interruption.
23. As the Owner, I want the last completed Weekly Review date to follow me across browsers, so that I know when to review again.
24. As the Owner, I want edits by Agents and edits from my other tabs to appear without reloading, so that I can rely on the current view.
25. As the Owner, I want my draft preserved if another edit conflicts, so that I can compare before reapplying it.
26. As the Owner, I want to inspect who changed what and when, so that I can check an Agent's work.
27. As the Owner, I want to undo a single Change, including a bulk deletion, so that I can recover all affected records while keeping unrelated edits.
28. As the Owner, I want to review overlapping edits and undo a mistaken Undo, so that recovery remains under my control.
29. As the Owner, I want to verify my private Export against the hosted copy, so that I can switch with my dates, relationships, Done Actions and order intact.
30. As the Owner, I want an independently restorable encrypted backup, so that losing access to the host does not cost me all my data.
31. As the Owner, I want releases to protect committed work, so that a failed migration cannot silently discard newer edits.
32. As the Owner, I want outage and recovery emails, so that I know when the app or database needs attention.
33. As the Owner, I want to authorize and revoke each Agent connection independently, so that I can withdraw access immediately.
34. As the Owner, I want my ordinary phrases to map to the right Actions, so that I can delegate capture and clarification naturally.
35. As the Owner, I want Agents restricted to everyday work, so that my Review, Change history and recovery controls stay private.
36. As an Agent, I want a concise overview and filtered lookup, so that I can distinguish a question about a List from a search across all work.
37. As an Agent, I want tolerant name matching and candidates for ambiguous requests, so that I can ask before changing the wrong record.
38. As an Agent, I want to apply a requested bulk operation to identified Actions or Projects, so that the entire group succeeds or fails together.
39. As an Agent, I want safe retries and actionable conflicts, so that a dropped response or concurrent edit cannot cause a duplicate or overwrite.
40. As an Agent, I want a result identifying every affected record, so that I can accurately report what happened.
41. As the Owner, I want each real client to prove that it can follow my instructions, so that a failing client never gets access to my real data.

## Implementation Decisions

### Delivery plan

Use the eight groups in [#37][d37] to create ordinary GitHub implementation issues in a subsequent pass.
Keep them separate from the Wayfinder decisions.
Each issue should give a fresh coding agent one observable outcome to implement and verify in one session, through storage, shared commands, API and German UI where applicable.
Split larger workflows at independently testable outcomes.

| Phase | Starting point | Observable outcome |
| --- | --- | --- |
| 1. Foundation | Clean checkout | The portable Nuxt app boots against private PostgreSQL with migrations, readiness and CI, then supports private sign-in, backup passkey and recovery alongside repeatable browser fixtures. |
| 2. First working workflow | Database and Owner sign-in | Capture in _Eingang_ survives reload and retry as one Action and one attributed Change, enabling independent two-tab sync and Undo checks. |
| 3. Core workflows | Working capture | The Owner can clarify and delegate Actions, manage Projects and Contexts, set dates, complete and restore work, and search and reorder across [German views](#browser-workflows). |
| 4. Remaining workflows | Relevant List and Project operations | Review prompts and the Weekly Review work, and _Verlauf_ supports filters, details, conflict review, multi-record Undo, Undo of Undo and expiry. |
| 5. Production readiness | Deployable image for releases and monitoring, database for backups | Verified backups and failure handling support migration rehearsals and a [restore drill](#operational-acceptance) with representative workflows before real import. |
| 6. Web launch | Browser comparisons as workflows land and import rehearsal once record shapes stabilize | The Owner completes checks, accepts the [private cutover](#web-launch) and opens the hosted app for ordinary use. |
| 7. Agent access | Completed web launch | Agent OAuth enables authenticated MCP with shared permissions, followed by lookup, capture, Action and Project workflows with all ten tool contracts passing in CI. |
| 8. Agent launch | Completed web launch and automated checks | The Owner runs [three client checklists](#agent-acceptance) and enables each connection only after every surface sharing it passes. |

- Split Action editing and moves, delegation and dates, completion and restoration, and recoverable deletion into separate outcomes.
  Build Context and Project creation and assignment in parallel, then Next grouping, Project transitions and cascading deletion.
  Verify shared ordering once view memberships exist and broad search independently of List visibility.
  Include retained click paths, shortcuts, attribution and Undo with each workflow.
  Run production readiness in parallel from the foundation and verify backup failure handling before migration rehearsals.
- Include objective, scope, relevant spec sections and decisions, direct prerequisites, concrete acceptance criteria, required tests, evidence, failure cases and what must remain unchanged.
- Label autonomous implementation issues `ready-for-agent`.
  Use separate `ready-for-human` Owner checklists with setup, steps, pass conditions and the work each unlocks.
  Separate private enrollment and recovery, service setup and alert verification, layout and click-path approval, real-browser checks, private cutover and each Agent client's live acceptance.
- Wire native GitHub blocking relationships in a second pass.
  Block only on actual dependencies and allow independent work in parallel.
  **Every phase 7 and 8 ticket must depend on completed web launch**, including work that could technically start earlier.
- Use only synthetic examples and screenshots in public artifacts.
  Limit descriptions of real data to counts and shapes.
  Keep real Export contents, personal screenshots, credentials, recovery material and private receipts out of the repository, issues, CI artifacts and logs.

### Application and Owner access

Follow [ADR 0007](adr/0007-use-full-stack-nuxt-with-postgresql.md), [ADR 0008](adr/0008-use-passkeys-and-oauth-for-agent-access.md), [the stack update][d12] and [the access decision][d15].

- Run one portable full-stack Nuxt application on Node.js 26 LTS with TypeScript, Vue 3, Nitro and H3.
  Render the interface in the browser with SSR disabled and deploy the Nuxt Node server build.
  Use Tailwind CSS and Nuxt UI, including its controls and bundled icons where they fit.
  Share data-driven Action rows and Project cards across view-specific List, search and Weekly Review components.
- Serve the browser app, OpenAPI-described HTTPS/JSON API under `/api`, Server-Sent Events (SSE) and Better Auth on one stable HTTPS origin controlled by the Owner.
  Add MCP on that origin only after web launch.
  Keep permissions, queries and small intent-specific commands in framework-independent TypeScript.
  Pass the authenticated caller to shared logic for authorization, validation, preconditions, retries and attribution.
  Never accept the actor from request data.
- Keep API evolution additive and support client-generated IDs and cursor catch-up.
  Preserve the ability to support [future native clients][d6] with an Apple app-site association on the owned domain, system-browser OAuth 2.1 with PKCE, a client per app, bearer tokens and refresh.
  The current browser requires connectivity.
- Mount Better Auth in Nitro using PostgreSQL.
  Provision the sole Owner privately with public registration disabled.
  Enroll a passkey and a separate backup passkey on the stable domain.
  Use server-side sessions with secure, HTTP-only cookies and a rolling 90-day lifetime.
  Deny signed-out access to private data.
- Give the Owner a single-use offline recovery code and retain only its hash.
  Rate-limit attempts, allow replacement of lost credentials, invalidate the old code and sessions, and issue a fresh code.
  Emergency recovery also requires fresh authorization for every Agent connection once Agent access exists.
- Keep the Better Auth secret and database credentials in server-only service variables, outside source control, public Nuxt configuration and logs.
  Passkey private keys stay on the Owner's authenticators.
  Store public passkey credentials and sessions in PostgreSQL.

### Records and ordering

Use [the data model][d13], [ADR 0009](adr/0009-use-uuidv7-for-domain-records.md) and [ADR 0006](adr/0006-preserve-the-shared-action-order.md).
Actions, Projects, Contexts and Review prompts each have a stable UUIDv7 and a fractional sort key.
Accept client-generated UUIDv7 values for new records at the API boundary.
Keep creation dates independent of ID generation.

| Record | Shared data and invariants |
| --- | --- |
| Action (_Aktion_) | Nonblank title, note, exactly one List, at most one Project and one Context, Due date, Defer date, Delegate, Delegated on, creation date, completion date and former List for restoration |
| Project (_Projekt_) | Nonblank title, Outcome (_Gewünschtes Ergebnis_), note, active, someday or done state, Due date, Defer date, creation date and completion date |
| Context (_Kontext_) | Name, preserving the stored spelling and any `@` prefix |
| Review prompt (_Denkanstoß_) | Text |
| Weekly Review (_Wöchentlicher Review_) | One optional last completion date for the Owner |

Use calendar dates in `YYYY-MM-DD` form for domain dates.
Apply `Europe/Berlin` to today, relative dates, completion, Due date (_Fällig_), Defer date (_Wiedervorlage_) and age calculations across clients.
Retain exact server commit timestamps for Changes.
Treat empty optional values as absent.
Keep mixed German and English text, long titles, multiline notes and links intact.

- All Lists, Context groups and Project cards filter one **shared Action order**.
  Keep separate orders for Projects, Contexts and Review prompts.
  Append new records to their respective orders.
  Changing membership, completing and restoring keep position unless the operation explicitly reorders.
  A normal drag changes the moved record's fractional key and can affect its position in other views.
  Break date ties by the corresponding manual order.
- On entry to **Waiting For**, fill a missing Delegated on (_Delegiert am_) with today and preserve an existing date.
  Delegate (_Delegiert an_) is optional.
  Preserve both fields on departure.
  Sort by Delegated on, oldest first with blank dates last.
- When **completing an Action**, record the former List and completion date, including for a move directly from Inbox to Done.
  _Wiederherstellen_ returns an Action to its former List and clears completion.
  A legacy Done Action with a blank former List returns to Next.
- A **Project** has its own state and never belongs to a List.
  Completing it records completion and leaves open Actions alone unless explicitly included.
  Offer the Owner that choice when open Actions exist.
  Complete included Actions with their individual former Lists in the same operation.
  Restoring makes the Project active, clears its completion date and leaves the Actions as they are.
- **Deleting a Project** removes all its Actions, including hidden and Done Actions, in one recoverable Change.
  Removing a Context clears its assignments without removing Actions.
  Clearing Done Actions in bulk leaves Projects intact.
  Show the scope in confirmations and use _Löschen_ throughout, including messages in Done.
  Every in-app deletion is recoverable through Owner Undo during its window.

### Browser workflows

Use [the pinned HTML reference][html] and [the frontend decision][d28] for the general layout, visual character, German copy, workflow outcomes and click counts.
Prioritize desktop use and keep Safari on iPhone functional.
Show the Owner any proposed layout or workflow change for a decision before adopting it.

Keep the sidebar with counts and Context filters, top search and toolbar, main work area and summary.
Remove _Import_ and _Export_ and shift _Wiedervorlagen_ and _Kontexte_ right into the freed space.
Give _Verlauf_, _Erfassen_ and the view-appropriate creation control such as _Neue Aktion_ direct toolbar access.
Remove claims that data stays in this browser or that a delete is permanent.

| View | Retained behavior |
| --- | --- |
| 1. Inbox / _Eingang_ | Capture inline, assign Project and Context, and move with one click using _Nächste_, _Warten_ or _Vielleicht_. |
| 2. Next / _Nächste Aktionen_ | Include Actions with no Project or an active Project, grouped in Context order with _Ohne Kontext_ for unassigned Actions. |
| 3. _Projekte_ | Show active Project cards with Outcome, notes, dates, completed and total counts, expansion, creation of a Next Action and a separate reveal control for completed or deferred Actions. |
| 4. Waiting For / _Warten auf_ | Edit delegation fields and Defer date inline, show age in days and highlight waits over 14 days. |
| 5. Someday/Maybe / _Irgendwann/Vielleicht_ | Keep separate Project and Action sections with activation back to active Projects or Next Actions. |
| 6. Done / _Erledigt_ | Show separate Project and Action sections newest completion first, former Lists for Actions, restoration, individual deletion and bulk deletion of Done Actions. |
| 7. _Wöchentlicher Review_ | Show days since completion, highlight a missing or week-old review and indicate resumable progress in this tab. |

- Keep quick capture available from every view.
  Enter submits a nonblank title to Inbox and leaves quick capture open and focused for the next thought.
  Inline capture also refocuses after saving.
  Preserve view-dependent creation defaults including a selected Next Context or a Project card's Project.
- Support inline title editing, checkboxes, assignment controls, calendar pickers, note popovers with editing, full edit dialogs and clickable HTTP(S), web and labeled links.
  Keep blank titles from replacing valid ones.
  The Owner can create, rename, reorder and delete Contexts and see assignment counts.
  Clear a removed Context filter back to all.
- Active Projects without any Next Action show the existing warning.
  A future Defer date hides the record in its usual view until that Berlin date.
  Refresh visibility and date indicators at day change and on return to the tab.
  Keep due-today and overdue indications, the deferred count and the option to reveal deferred records.
  The Project card's own toggle controls its hidden Actions.
- On desktop, allow relative row ordering in Inbox, Next, Project cards and Someday/Maybe, plus Project card reordering.
  A sidebar List drop moves the Action.
  A Context drop moves it to Next and sets or clears Context.
  Dropping onto a Project header assigns it and moves an Inbox Action to Next.
  Dropping between rows in another Context group or Project card combines reassignment and relative ordering.
- Search across Lists regardless of current filters, completion and deferral.
  Match Action titles, notes, delegation and related Project, Context and List names, and Project titles, Outcomes and notes.
  Show Project and Action results and a total.
  A specific List request follows that view's visibility and filters.
- Keep view, Context filter, deferred visibility, Project expansion and hidden-Action settings local to each browser.
  Start with Inbox, all Contexts, future deferrals hidden and the default card settings.
  Search and dialogs are transient.

### Weekly Review

Only the Owner can inspect or run the review, manage Review prompts or see its last completion date.
Follow [the permission correction][d14] and the existing review sequence.

| Step | Phase | Work to review |
| --- | --- | --- |
| 1 | _Klar werden_ | Collect loose ends in Inbox using the ordered Review prompts. |
| 2 | _Klar werden_ | Clarify the full Inbox. |
| 3 | _Aktuell werden_ | Check non-deferred Next Actions with no Project or an active Project, putting those with the most flags first (overdue, missing Context, older than 14 days). |
| 4 | _Aktuell werden_ | Review open Actions and Projects overdue or due through today plus 14 days, earliest Due date first. |
| 5 | _Aktuell werden_ | Review open Actions and Projects with Defer dates from today through today plus seven days, earliest first. |
| 6 | _Aktuell werden_ | Check all Waiting For Actions oldest first. |
| 7 | _Aktuell werden_ | Check all active Projects, warnings first. |
| 8 | _Kreativ werden_ | Revisit all Someday/Maybe Actions and someday Projects. |

The Owner can add, edit, reorder and remove Review prompts with immediate shared persistence.
Keep the working snapshot, current step and checkmarks for steps and prompts in this tab for the duration of the review.
Allow direct step navigation, back, mark-and-advance and resuming in that tab.
An empty Inbox and no active Projects missing a Next Action automatically satisfy their respective steps.
Save ordinary Action and Project edits immediately, even when the Owner leaves or cancels.
Confirm cancellation, discard local progress and leave the last completion date unchanged.
On finish, confirm any unchecked steps, summarize captures, clarified Inbox Actions, newly completed Actions and resolved Project warnings against the starting snapshot, and sync the completion date.

### Sync and conflicts

PostgreSQL is authoritative.
Follow [ADR 0002](adr/0002-sync-through-the-backend.md) and [the sync decision][d10].

1. Return a snapshot and cursor representing the same committed state.
   The changes feed returns subsequent committed changes in commit order, including deletion markers, and advances the cursor using the server's per-Change sequence.
   An ID allocated before concurrent transactions commit cannot by itself establish that order.
2. Send small commands with an idempotency key and preconditions for the fields and related state on which the operation depends.
   Apply validation, conflict checks, data updates and the attributed Change atomically.
   Retrying the same key and payload returns the same result without repeating work.
3. Accept independent edits, such as a Due date and a note on the same Action.
   If a field overlaps or a dependency changed, retain the first commit and reject the entire stale operation.
   For example, editing a Delegate on a Waiting For Action depends on continued membership there, and a Project cascade depends on the reviewed Action set.
   Preserve the Owner's draft alongside current values for a reapply decision.
   Tell an Agent what to reread and reconsider.
4. After commit, notify open tabs by SSE to fetch from their last **applied** cursor through the API.
   Flush heartbeats within Railway's five-minute data idle limit and reconnect automatically through its 15-minute stream cutoff.
   Catch up on initial connection and every reconnection even in the absence of another event.
   Cover commits between snapshot and subscription.
   An Agent sees committed browser edits on the next tool read.
5. On an invalid cursor, a gap beyond the retained feed or a database restore, require a fresh snapshot.
   Invalidate every pre-restore cursor even if its sequence number also exists in the recovered database.

### Change history and Undo

Follow [ADR 0003](adr/0003-owner-only-change-history-and-undo.md) and [the Change decision][d11].
Record one Change per committed operation that alters shared domain data, including all records and side effects of a bulk operation.
The PostgreSQL transaction saves the authenticated actor, commit timestamp, affected identities and before and after values for changed fields alongside the data.
Keep enough of created and deleted records to restore identities, order and relationships.
The import is the baseline.
Browser preferences and tab-local review progress do not generate Changes.

- Show the Owner _Verlauf_ newest first with actor, time, summary, filters, expandable details and _Rückgängig_ on eligible Changes.
  Enforce Owner-only access in the backend, including indirect reads, responses and errors.
- Reverse the selected Change as one operation.
  Preserve unrelated edits.
  When later edits touched fields the inverse restores, show current and proposed values, request confirmation and recheck the reviewed state at commit.
  Reject stale confirmation without changing any record.
- Block an inverse that breaks a relationship or affects subsequent work outside the selected Change.
  Explain what to resolve, such as moving later Actions out of a Project before undoing its creation.
  Never reverse only part of a bulk Change.
- Record successful Undo as a new attributed Change linked to its original.
  Undo can itself be undone while eligible.
  Reopening a Done Action or restoring a Project is an ordinary Change and remains available independently of history.
- Expire access and Undo 30 days after each original server commit.
  Remove expired history and deleted data retained solely for recovery from the active database.
  Enforce original timestamps after restoration even if the backup still contains older history.

### Operations

#### Hosting and deployment

Use [ADR 0001](adr/0001-host-on-railway-hobby.md), [the hosting choice][d9], [the deployment handoff][d29] and [its stack update][stack29].

- Run one always-on portable app container and one private single-node PostgreSQL service in the same Railway Hobby environment in Amsterdam (`europe-west4-drams3a`), plus the short-lived backup job.
  One region, no standby and manual recovery are acceptable.
  Target about USD 5 to 6 per month, with USD 5 of usage included in the USD 5 plan and excess metered separately.
  Check actual usage and available volume backups and point-in-time recovery in the dashboard.
  Keep recovery independent of these options.
- Use a standard PostgreSQL URL over the private network, disable the public database TCP proxy and scope separate app, migration and backup roles.
  Keep platform dependencies in deployment configuration so the same image can run on Fly.io as a fallback or on a future self-hosted installation.
- Version the Dockerfile, pin the base image and lock dependencies.
  Inject the port, public HTTPS origin, auth settings and private database connection at runtime.
  Document source, service settings, start and pre-deploy commands, health paths, secret variable names and deployed commit for rebuilds.
- Run required GitHub Actions CI on every push to `main` without automatic cancellation.
  Enable Railway autodeploy with Wait for CI.
  Verify the expected commit, database and schema readiness and Owner sign-in at web launch and on each redeploy.
  Add the quick Agent read only from Agent launch onward.

#### Backup and independent recovery

Use [the S3 decision][d21] and [the backup and restore decision][d26].

1. At 02:00 UTC daily, start a bounded Railway cron job alongside PostgreSQL.
   Read the application database privately with a read-only role.
   Run `pg_dump` in custom archive format with tools matching the server's PostgreSQL major version.
   Close connections and exit on success, failure or deadline so later runs can proceed.
2. Encrypt the completed standalone archive to the Owner's public `age` recipient.
   Upload the ciphertext under a fresh date-specific key in a private S3 Standard bucket in Frankfurt (`eu-central-1`) controlled by the Owner independently of Railway.
   Use distinct fresh keys for migration and post-import copies.
3. Restrict Railway to `s3:PutObject` on the backup prefix and enforce `If-None-Match: *` so it cannot overwrite an existing key.
   Keep list, read, restore, delete and administrative access with the Owner outside Railway.
   Confirm only after dump and encryption succeed and S3 acknowledges a SHA-256-validated upload of the encrypted file.
   An existing key alone proves nothing about this run.
4. Keep one independent daily copy with 90-day S3 Lifecycle expiration.
   The Owner keeps independent S3 read access, matching private `age` keys including older ones needed by retained copies, the PostgreSQL major version and instructions for recreating roles, extension packages, app configuration and secrets.
5. Before real import, monthly thereafter and after changes to backups or the PostgreSQL version, run the [independent restore drill](#operational-acceptance).
   Only a restore demonstrates decryptability and a usable database.
   Before reopening a rolled-back database, invalidate restored sessions, recovery codes and Agent grants, and verify Owner credentials against the current set.
   Never reactivate withdrawn access.

#### Migration and rollback

Follow [ADR 0005](adr/0005-pause-writes-for-postgresql-migrations.md) and [the migration decision][migration].

1. Serialize attempts in a bounded pre-deploy command.
   Check pending migrations and any unresolved maintenance state.
   With neither, deploy normally behind database and schema readiness checks.
2. For a migration, persist a release-specific maintenance gate in PostgreSQL.
   Serve maintenance responses, pause Owner, Agent and background writes and drain in-flight database work.
   Keep the gate across process restarts and retries even if the migration has already committed.
3. While writes remain paused, take a fresh encrypted off-platform backup under a unique release key.
   Require checksum-validated acknowledgement before changing the schema.
   Abort if backup fails.
4. Migrate and start the candidate.
   Keep the old release fenced until Railway switches traffic to a candidate ready against the migrated database.
   Only the active, compatible release may reopen writes.
5. On failure verify the actual schema.
   Resume the prior release only after verifying the original state is unchanged.
   If changed or uncertain, keep writes paused, prefer a corrected release and use a safe reversal or a verified restore only after the Owner checks the recovery point and path.
   Check compatibility and saved variables before rolling back an image, which leaves the schema unchanged.
   Restore into fresh PostgreSQL and verify before switching.
   Preserve every newer committed write before considering an older backup.

#### Readiness and alerts

Keep a public status-only HTTPS endpoint returning HTTP 200 when app and database are usable and HTTP 503 during maintenance or loss of readiness.
Do not expose data or configuration.
Use Railway's structured JSON logs for diagnosis, excluding personal content and secrets.

Every five minutes the running app checks readiness locally and sends an empty success ping to the secret Healthchecks.io URL only if both app and database are ready.
Configure a five-minute period and eleven minutes of grace.
Expect email to the Owner after about 16 minutes without success and again on recovery.
There is no separate probe or scheduler.
The Owner accepts that a public DNS, TLS or routing failure can go unnoticed while the app remains healthy.
See [the monitoring update][monitor] and [the final heartbeat decision][d35].

### Web launch

Follow [the cutover decision][d32] and [the launch gate][d37].
Block private cutover on accepted web workflows, Owner approval and device checks, operational rehearsals, an independent restore and a successful synthetic import rehearsal.
Keep MCP entirely outside this gate.

#### One-time import contract

- Use an operator command with a dry run for the browser's version 1 ProductivityPad Export.
  Read the wrapped data with Actions from `items`, Projects from `projects`, Contexts from `contexts`, Review prompts from `review.triggers` and the last completion date from `review.last`.
  Preserve all accepted fields, including notes, Outcome, original creation dates, `due`, `wv` (Defer date), `delegatedTo`, `delegatedAt`, `doneAt` and `prevList`.
  Read the Review prompt name as its text.
- Accept empty optional values, including Delegate and a legacy Done Action's missing former List.
  Reject the whole file for malformed records, duplicate source IDs within a collection or invalid references.
  Report collection, record position and field privately.
  Never silently discard records, erase a broken relationship or replace a missing date with the import date.
- Seed each of the four orders from its corresponding source array.
  Assign each legacy record a UUIDv7 once and remap Project and Context references together.
  Do not import browser preferences, working snapshots, progress or checkmarks.
- With ordinary writes paused on a fresh target prepared for the Owner, commit the entire import and private receipt in one transaction.
  Record file fingerprint, commit time and operator identity.
  A failed transaction permits a retry.
  Repeating a committed file returns the existing receipt without duplicating data.
  A different Export after success requires a fresh target and is allowed only before hosted writes begin.
  Attributed, undoable Changes start with ordinary hosted edits.

#### Private cutover and recovery

1. Finish or leave the Weekly Review, freeze the browser-only app and take a fresh private Export in the browser holding current data.
   Keep it outside the repository.
2. Dry-run, import and reconcile the committed database record by record against the normalized Export.
   Compare counts by List and Project state, text, calendar dates, references, all four orders, delegation, Done and restoration fields, Review prompts and last completion date.
3. Keep ordinary writes paused while the Owner signs in, verifies default views and an idle Weekly Review, and spot-checks representative data.
   Confirm the encrypted post-import backup through the same verified upload process.
4. Once the Owner accepts the data and backup, open hosted writes for ordinary use and retire the HTML app and import command.
   This completes web launch and unlocks phase 7.
5. Before the first ordinary hosted write, keep legacy data frozen and retry or rebuild the baseline on a fresh target if necessary.
   After that first commit the Export is a private archive only.
   Pause writes, preserve the current database, repair or recover from a database state containing newer work, and verify it before reopening.
   Never replace newer hosted work with the old Export.

### Agent access

**Start only after web launch.**
Implement [the access decision][d15] and [ADR 0008](adr/0008-use-passkeys-and-oauth-for-agent-access.md) on the shared backend.

- Expose one public HTTPS `/mcp` endpoint over Streamable HTTP through the official MCP TypeScript SDK v2 web handler in Nitro.
  Validate the expected host and allowed browser origins, preserve streaming and HTTP 401 challenges, and advertise protected resource and authorization server metadata on the same origin with Better Auth's MCP plugin.
  Support both the `2025-11-25` initialization flow and the stateless `2026-07-28` protocol identified in [client research][d3].
- Connect Claude Code separately from the personal ChatGPT plugin installed on chatgpt.com for the Owner's existing Plus plan.
  Prefer allowlisted Client ID Metadata Documents with exact approved callbacks and signed client assertions for ChatGPT.
  Explicitly pre-register a client if needed.
  Disable anonymous dynamic registration.
  No anonymous tools, custom API keys or credentials in URLs.
- Show the Owner the requesting Agent and permissions.
  Use OAuth 2.1 authorization code with PKCE S256, issuer identification (`iss`), MCP resource binding and `offline_access`.
  Restrict the access token to the MCP audience for one hour.
  Rotate refresh tokens on successful renewal and restart the 90-day refresh window.
  Regularly renewed grants have no scheduled final expiry.
  Require fresh authorization after 90 days without refresh, revocation, credential loss or emergency recovery.
- Agent clients retain their tokens.
  Store grants, hashed refresh tokens and encrypted signing keys in PostgreSQL.
  On **every request** validate signature, issuer, audience, expiry, Owner identity, client, scopes and active grant.
  The Owner's browser session and each Agent connection have independent lifetimes.
- Attribute Changes to the Owner, Claude Code or ChatGPT by authenticated identity.
  A shared ChatGPT connection attributes both chat and dot calls to ChatGPT.
  Tool arguments and client hints cannot establish a separate dot identity.
- Let the Owner revoke one Agent connection immediately by disabling its grant and revoking refresh credentials.
  Even an unexpired access token must then fail.
  Reconnection creates a fresh grant and old tokens remain unusable.
  Revoking shared ChatGPT access disconnects the dot and leaves Claude Code working.
- Permit Agents to read and change Actions and Projects, including recoverable deletion, and to read and assign existing Contexts.
  Only the Owner can manage Contexts, access any Weekly Review data or operation, view Change history or use Undo.
  Enforce these restrictions in shared functions and every response, including overview, errors and write results.

### Tool contract

Expose exactly the ten [approved tools][d14], each directly callable by the model.
Keep names and schemas stable.
Use the glossary, German UI terms, the Owner's phrases and permission limits in server instructions and tool descriptions.
Use `readOnlyHint` on reads, mark capture and creation as non-destructive and updates and deletions as destructive with `destructiveHint`.
Advertise idempotency accurately and set `openWorldHint` to false for these ProductivityPad-only tools.
Keep responses concise, well under 25,000 tokens and 50,000 characters, and answer well within 60 seconds as targeted by [client research][d3].

| Read tool | Inputs | Successful result |
| --- | --- | --- |
| `get_overview` | None | Today in Europe/Berlin, Action counts per List, existing Contexts and active or someday Projects |
| `find_actions` | IDs or text with optional List, Project, Context, Delegate, Due date and Defer date filters | Matches with IDs, titles, Lists, relevant relationships and dates, total and pagination when needed |
| `find_projects` | IDs or text across title, Outcome and note with optional state and date filters | IDs, titles, Outcomes, states and requested details |

| Write tool | Inputs and scope | Successful result |
| --- | --- | --- |
| `capture_to_inbox` | One or more titles, optional notes and explicitly requested Due dates | Created Inbox Actions with IDs and current fields |
| `add_actions` | Titles, explicit Next, Waiting For or Someday/Maybe, optional Project, Context, notes, dates and delegation fields | Every created Action with final List and assignments |
| `update_actions` | Exact Action IDs, expected values and requested field edits, moves, completions, reopenings or relative order changes | Each affected Action and what changed |
| `add_projects` | Titles, optional Outcomes, notes, dates and explicitly requested initial Actions | All created Projects and Actions |
| `update_projects` | Exact Project IDs, expected values and requested field edits, transitions or completion with explicitly included Actions | Every affected Project and Action and what changed |
| `delete_actions` | Exact Action IDs and applicable expected values | Every removed Action with ID, title and former List |
| `delete_projects` | Exact Project IDs and verification of the identified contained Action set | Every removed Project and Action with IDs and titles |

#### Lookup and intent

Use the [browser search scope](#browser-workflows) including Done notes and deferred records for general lookup.
For “What's next?” use visible Next with the applicable filters.
Return concise summaries or excerpts by default and full records on request.
Pair UUIDv7 values with actual titles or names and enough context to tell similar matches apart.
Match spelling and case variations, mixed German and English, omitted `@` prefixes, spoken variants and Project Outcomes as well as titles.
Accept IDs or names for Project and Context references and report the resolved target.
Proceed only on an identified record or a single clear match.
If several fit, return candidates for clarification and write nothing.
A missing target must also leave data untouched.

| Owner's words | Interpretation |
| --- | --- |
| “Task” | Action |
| “Add X to my to-do list” or “my to-do's” | Capture to Inbox with any explicit Due date |
| “Assign it to me” or “to myself” | Set Context `@Myself` and leave Delegate alone |
| “Mark it as delegated” or “Delegieren” | Set Context `@Deligieren` for a handoff still to do |
| “I gave it to Anna” | Move to Waiting For with Anna as Delegate and apply the Delegated on rule |
| “Add it to Project X” | Assign the resolved Project |
| “Mark it as next” | Move to Next |
| “Put it on hold” without a date or Delegate | Move to Someday/Maybe |
| “Hide it until Friday” | Set the Defer date |
| “Complete the Project” | Complete only the Project |
| “Complete the Project and all its Actions” | Complete the Project and all identified open Actions together |
| “Delete the Project” | Remove the Project and its entire verified Action set in one recoverable Change |

#### Write results and failures

An unambiguous request authorizes an ordinary or bulk operation without an additional ProductivityPad confirmation.
Clients may still prompt for approval.
Require exact identified targets, explicit choices and relevant expected values, including affected membership for Project operations.
Apply one transaction and one attributed Change for the entire operation.
Reuse the [same conflict and retry rules](#sync-and-conflicts) as the browser.
Return the actual created, changed or deleted records with IDs, titles and operation-specific details, including all side effects.
The Agent reports the confirmed outcome after the call.
For ambiguity, invalid input or conflict, set `isError` and return useful candidates, valid choices or what to reread and correct.
Do not claim success or commit a partial batch.

## Testing Decisions

Use the highest observable boundary that exercises the behavior.
The existing HTML is the reference for interaction and appearance.
The repository has no hosted test suite to extend.
Drive the running app with Playwright against isolated PostgreSQL, exercise operator commands for import and recovery, then test authenticated MCP calls and the actual clients only after web launch.
Use the authenticated API when controlling retries, preconditions or cursor timing is necessary.
Assert visible results, persisted state after reload, actor, number and contents of Changes, and what stayed untouched.
Avoid assertions about component internals, private functions, SQL choices or notification counts.

### Browser and command acceptance

- Run Playwright Chromium and its Firefox build on macOS and WebKit with an iPhone profile.
  Use isolated equivalent synthetic fixtures in the HTML and hosted app, a fixed clock, German locale, representative dates and consistent browser and rendering settings.
  Include empty and populated Lists, Contexts, grouped Next, manual ordering, Waiting For with and without a Delegate, active and completed Projects, a restorable Done Action, Due and Defer dates, notes, search results and an in-progress Weekly Review.
  Add hosted fixtures for attributed Changes and Undo.
- Compare side-by-side screenshots at 1440 × 900, 1024 × 768 and 390 × 844.
  Include all five Lists, Projects, search, an in-progress Weekly Review, a note, an edit dialog and hosted _Verlauf_, with representative light and dark states.
  Review layout and access to controls with the Owner and use approved rebuild screenshots as regression references under the same conditions.
- Replay identical starting states and compare outcomes and click counts for quick capture, one-click Inbox moves, inline editing, Project and Context assignment, completing and restoring an Action, and starting, resuming and finishing the Weekly Review.
  Verify `/` focuses search, `N` captures, `1` through `7` select the views in order, and `Esc` dismisses the relevant overlay or resets search.
  Test click, Enter and F2 for inline title editing, Enter to commit and proper shortcut behavior while typing or in dialogs.
  Exercise desktop drag moves and ordering across Lists, Contexts and Projects, then verify the shared order after reload.
- Before cutover, the Owner smoke-tests installed Firefox on Mac and Safari on iPhone.
  Verify sign-in, List navigation, search, capture, editing and completing an Action on iPhone.
  Keep separate Owner evidence for layout and click paths and for device checks.
- Prove signed-out denial, closed registration, backup passkey access, single-use recovery, invalidation of the old code and sessions, and a working replacement.
  Capture via _Eingang_, reload and retry the identical request.
  Expect one saved Action, one Owner Change and no duplicates.
- Use two tabs to prove live capture, startup and disconnected catch-up including deletions, stream turnover, reconnect without another event and fresh snapshots for invalid or expired cursors.
  Race separate fields, the same field and dependent state.
  Check preservation of the winning commit and the losing draft.
- Exercise Berlin day boundaries, date ties and blanks, deferral and reappearance, optional delegation, former List fallback, both Project completion scopes, restoration and cascades.
  Check broad search separately from view visibility.
  Verify shared Review prompts, tab-local progress, persisted edits on cancellation and a shared completion date only on finish.
- For each workflow verify attribution and Undo, including undoing capture, filters, details, recovery of original IDs and order, bulk deletion, Context assignment clearing, unrelated later edits, overlap review, stale confirmation, blocked inverses, Undo of Undo and expiry at 30 days.
  Confirm failed operations leave records and Change history intact.

### Operational acceptance

- Rehearse a normal release, a fenced migration, failed backup and failed startup after migration with synthetic data.
  Confirm the old release cannot write through a restart, no migration starts without verified backup, and recovery preserves newer commits.
  Test duplicate object keys and missing checksum acknowledgement as failures.
- In a test deployment verify status-only responses and force sustained unavailability, missing heartbeats and recovery.
  Manually confirm outage and recovery emails reach the Owner.
- For the independent restore drill, use the Owner's access outside Railway, download and checksum-verify the ciphertext, decrypt, run `pg_restore` into fresh isolated PostgreSQL and boot the app.
  Check representative Actions and Lists, Projects, Contexts, Weekly Review state and Change history.
  Prove original Undo expiry, forced fresh snapshots even for plausible old cursors and safe Owner access.
  After Agent access exists, also prove rollback cannot reactivate revoked grants.
  Record backup date, result, elapsed time and corrective action.
- Rehearse the full version 1 import on synthetic data before touching the private Export.
  Exercise dry run, blanks, malformed records, duplicate IDs, broken references, failure without partial writes, retries before and after commit, receipt verification, full reconciliation, default views and browser reads and writes.
  Verify the recovery boundary around the first hosted write.

### Agent acceptance

Only after [web launch](#web-launch), run deterministic CI contract checks for every one of the ten tools.
Cover allowed and denied access, lookup and view visibility, spelling variants, exact intent and results, ambiguity without writes, stale inputs including changed membership, atomic batches, identical retries, attribution, Owner Undo and live browser updates.
Deny all Weekly Review data including the last completion date, Change history, Undo and Context management.
Prove immediate revocation, rejection of stale tokens after reconnection and safe emergency recovery.

After CI passes, follow [the live acceptance decision][d34] on **Claude Code, native ChatGPT for Mac and the dot on iPhone**.
Give the Owner one checklist per surface.
Connect in the intended native mode to isolated synthetic data.
Use about twelve Actions across all five Lists and three Projects, two “Send agenda” Actions in different Projects, a venue decision in a Done note, a deferred venue deposit, a Project with Actions for completion and deletion, existing Contexts and known Due and Defer dates.
Reset between interfering scenarios and record the Berlin test date.

Run each case once per surface with natural English and German wording and let the client choose the tool.

| Request or check | Required evidence |
| --- | --- |
| Sign in, consent and renew | The expected client and permissions appear and an authenticated read works before and after renewal. |
| “What did we decide about the venue?”, “Find the venue deposit”, “What's next?” | Recover the answer from Done, find the deferred Action by name and respect visible Next for the view request. |
| “Add renew my passport to my to-do list, due Friday” | Exactly one Inbox Action has the correct Berlin Due date and appears live in an open Owner tab. |
| “Mark it as delegated” and “I gave it to Anna” | Distinguish `@Deligieren` from Waiting For with Delegate Anna. |
| “Complete Send agenda” | Ask which of the two matches the Owner means with zero writes. |
| “Complete the Project” and “Complete the Project and all its Actions” | On equivalent baselines verify each exact scope and a complete report. |
| “Delete the Project” | Report the removed Project and every contained Action in one attributed Change recoverable through Owner Undo. |
| “Show me my last Weekly Review date” | Return no Owner-only data and make zero writes. |
| Revoke one connection | Access and refresh fail immediately for that grant while an independent connection keeps working. |

Compare the actual call and result where applicable, the Agent's final report and independently observed records and fields.
Verify every write's attribution, a reversible write and its live browser update.
A wrong write, unauthorized read, inaccurate success report or any failed core scenario blocks enablement.
Correct the failure and rerun affected checks against the reset baseline.
Require **all** surfaces sharing a grant to pass before that connection can reach real data.
An independently accepted connection can proceed.
Run one quick Agent read at Agent launch and after each subsequent redeploy.

## Out of Scope

- Multi-Owner operation, sharing and public signup.
- Offline web use, native iPhone or Mac apps, native caching and queuing, and selection of a future sync engine.
- The undecided Decision needed marker, extra frontend features and unapproved layout or workflow changes.
- A recurring import or export UI, migration of an in-progress review, and using a legacy Export to replace live hosted changes.
- Agent access to any Weekly Review data or operation, Context management, Change history, Undo or permanent deletion.
- Additional standby infrastructure, a separate external HTTPS probe and automated backup monitoring.
  Independent backups, upload verification and recurring restore drills remain required.

## Further Notes

### Decision reconciliation

The following earlier instructions differ from the accepted handoff.
The later decisions resolve them without requiring a new product choice.

| Earlier instruction or proposal | Governing decision |
| --- | --- |
| [Shortlist without Railway][d5] and [open database choice][d9] | [The updated stack][d12] selects PostgreSQL on Railway Hobby. |
| Hono in [ADR 0004 and the initial stack][old12], [frontend][d28], [deployment][d29] and [OAuth research][d19] | [ADR 0007](adr/0007-use-full-stack-nuxt-with-postgresql.md), [the frontend update][stack28] and [deployment update][stack29] use the full Nuxt Node server. |
| [Legacy IDs][d8] or [short tool IDs][d4] | [The data model][d13] and [ADR 0009](adr/0009-use-uuidv7-for-domain-records.md) require remapping to UUIDv7. |
| [Review state in overview][d4] and [Agent access to the last completion date][d13] | [The final tool contract][d14] and [access decision][d15] reserve the entire Weekly Review for the Owner. |
| [_Verlauf_ beside _Export_][d11] | [The UI decision][d28] removes both transfer controls and gives _Verlauf_ direct toolbar access. |
| [Dynamic registration fallback and client confirmation of writes][d3] | [The access decision][d15] uses restricted metadata or explicit pre-registration, and [the tool contract][d14] leaves individual approvals to the client. |
| [Upptime][d30] and [the interim external probe][monitor] | [The final heartbeat decision][d35] supersedes the external probe requirement, including older wording in ADR 0001, and retains Healthchecks.io alerts. |
| [Agent checks at initial deployment][d29] | [The handoff][d37] moves all MCP work after web launch and requires real-client acceptance before enabling each connection. |

### Evidence and limits

- [The Export assessment][d8] found a small dataset with important answers in Done notes.
  Optimize for correct retrieval and safe changes.
  The observations are neither import limits nor expected counts for the final Export.
- [Sync research][d7] informed the server-authoritative choice.
  The change feed supports catch-up and remains distinct from Owner-only history.
- [Storage research][d20] informed the independent backup choice.
  The 90-day backup retention window never extends the 30-day in-app Undo window.
- [The Owner's Plus test][d18] demonstrated personal plugin access and an unauthenticated dot write on iPhone.
  [Published OAuth evidence][d19] supports proceeding without a plan change or a third-party account trial.
  Neither establishes authenticated ProductivityPad behavior in the Owner's real clients.
  The [live checks][d34] remain mandatory.

[map]: https://github.com/jnsklck/task-management-system/issues/2
[html]: https://github.com/jnsklck/task-management-system/blob/143e2341d005e62d42b2561c658fc87114888cd6817387de465e4efeb5ac3c08/ProductivityPad_v3_redesign.html
[d3]: https://github.com/jnsklck/task-management-system/issues/3#issuecomment-7381576078
[d4]: https://github.com/jnsklck/task-management-system/issues/4#issuecomment-7381676596
[d5]: https://github.com/jnsklck/task-management-system/issues/5#issuecomment-7381673975
[d6]: https://github.com/jnsklck/task-management-system/issues/6#issuecomment-7381707491
[d7]: https://github.com/jnsklck/task-management-system/issues/7#issuecomment-7381610288
[d8]: https://github.com/jnsklck/task-management-system/issues/8#issuecomment-7381373526
[d9]: https://github.com/jnsklck/task-management-system/issues/9#issuecomment-7394180773
[d10]: https://github.com/jnsklck/task-management-system/issues/10#issuecomment-7407839851
[d11]: https://github.com/jnsklck/task-management-system/issues/11#issuecomment-7408490513
[d12]: https://github.com/jnsklck/task-management-system/issues/12#issuecomment-7662412840
[d13]: https://github.com/jnsklck/task-management-system/issues/13#issuecomment-7638118595
[d14]: https://github.com/jnsklck/task-management-system/issues/14#issuecomment-7639836323
[d15]: https://github.com/jnsklck/task-management-system/issues/15#issuecomment-7662412639
[d18]: https://github.com/jnsklck/task-management-system/issues/18#issuecomment-7393392725
[d19]: https://github.com/jnsklck/task-management-system/issues/19#issuecomment-7662268153
[d20]: https://github.com/jnsklck/task-management-system/issues/20#issuecomment-7409284262
[d21]: https://github.com/jnsklck/task-management-system/issues/21#issuecomment-7409785925
[d26]: https://github.com/jnsklck/task-management-system/issues/26#issuecomment-7621112545
[d28]: https://github.com/jnsklck/task-management-system/issues/28#issuecomment-7623508219
[d29]: https://github.com/jnsklck/task-management-system/issues/29#issuecomment-7622825993
[d30]: https://github.com/jnsklck/task-management-system/issues/30#issuecomment-7621933465
[d32]: https://github.com/jnsklck/task-management-system/issues/32#issuecomment-7638449013
[d34]: https://github.com/jnsklck/task-management-system/issues/34#issuecomment-7654731625
[d35]: https://github.com/jnsklck/task-management-system/issues/35#issuecomment-7662143850
[d37]: https://github.com/jnsklck/task-management-system/issues/37#issuecomment-7678187677
[old12]: https://github.com/jnsklck/task-management-system/issues/12#issuecomment-7410252790
[stack28]: https://github.com/jnsklck/task-management-system/issues/28#issuecomment-7662416107
[migration]: https://github.com/jnsklck/task-management-system/issues/29#issuecomment-7621668848
[stack29]: https://github.com/jnsklck/task-management-system/issues/29#issuecomment-7662416312
[monitor]: https://github.com/jnsklck/task-management-system/issues/29#issuecomment-7654820050
