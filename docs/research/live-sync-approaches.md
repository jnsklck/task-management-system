# Live updates to the browser, with room for offline native apps

Research for [#7](https://github.com/jnsklck/task-management-system/issues/7) on the map [#2](https://github.com/jnsklck/task-management-system/issues/2).
Sources were read on 2026-12-03; versions and dates are noted where they matter, because these projects change fast.
Terms follow `GLOSSARY.md` (Owner, Agent, Action, Project).

## Answer

Four approaches fit one Owner with a handful of Agents.
Five do not fit now: four whose projects or hosted services are winding down or dormant, and the CRDT stores, which work against the fixed requirements.

1. **Server-authoritative API with Server-Sent Events (SSE) push, on Postgres.**
   The browser and the MCP server write through the same backend code, which records each change and its author in a change log and pushes it to open browser tabs.
   Main trade-off: no local cache that responds instantly and no offline mode out of the box; we write optimistic updates and the catch-up after reconnects ourselves.
   It keeps the most doors open: a later native app can use the same API, and offline sync can be added later with PowerSync on the same Postgres, because PowerSync reads from Postgres and sends writes through our own backend ([S1], [S2]).
2. **Zero on the same Postgres.**
   It gives the web app an instant local query cache, Agent writes reach the browser through Postgres logical replication, and server-side mutators run in a Postgres transaction where they can also write the change log ([Z3], [Z10]).
   Main trade-off: an extra service (`zero-cache`), TypeScript-only clients, a community-maintained Vue binding and no offline writes, so native apps would need another path ([Z2], [Z4], [Z5]).
3. **PowerSync on Postgres.**
   It is the only option here with a GA Swift SDK and offline writes, and our backend still decides every write, so who made a change and undoing it stay on the server ([S1], [S3]).
   Main trade-off: more parts to run and understand now (local SQLite in the browser, sync configuration, upload queue), the Vue composables are Beta, and managed hosting goes from a free tier that is deactivated after a week of inactivity to at least $49 per month; self-hosting is free ([S3], [S6], [S7]).
4. **Convex.**
   It is a managed, reactive backend whose queries update every subscribed client after any mutation, including mutations an Agent triggers over HTTP, and it has an official Swift client ([C1], [C4], [C8]).
   Main trade-off: the strongest lock-in (data and logic live in Convex, not in Postgres), Vue only through community packages, and no offline mode in the docs I read ([C5], [C6]).

Not a fit now:

- **ElectricSQL**: the company joined Databricks in August 2026, Electric Cloud is winding down, it only syncs reads, and it has no Swift client ([E1], [E2], [E4]).
- **Replicache**: in maintenance mode; its makers point users to Zero ([R1]).
- **Triplit**: no release since July 2025, and a co-founder joined Supabase in October 2025 ([T2], [T3]).
- **InstantDB**: sunsetting; Instant Cloud shuts down on 2027-08-31 and new signups are closed ([I1]).
- **Automerge and other CRDT stores**: excellent offline support and full history, but there is no server authority, Agents would query documents instead of tables, the built-in undo managers in CRDT libraries are local stacks rather than "undo this one Agent change", and the Automerge Swift repository layer has not changed since November 2024 ([A5], [A6], [A8], [Y1], [L1]).

Suggested default (my synthesis, not a sourced claim): start with option 1, and design the change log so it also serves as the SSE resume cursor and, later, as the native apps' feed of changes.
Run Postgres with logical replication available, so PowerSync (for offline native apps) or Zero (for an instant web cache) can be added later without changing how writes work.
Ticket [#10](https://github.com/jnsklck/task-management-system/issues/10) decides this.

## Comparison

### How changes travel, conflicts, history

| Option | Agent write (MCP server, on the backend) reaches the browser | Browser write reaches Agents | Conflict handling | Change history and per-change undo |
| - | - | - | - | - |
| API + SSE/WebSocket push | Backend writes Postgres, then pushes an event; across processes via Postgres `NOTIFY`, delivered on commit ([P3]) | Browser calls the API; Agents read Postgres through the MCP server, so they see it on their next call | The server orders all writes; we choose per-field last-write-wins or version checks | Not built in; a change-log table written in the same transaction is natural (design, see below) |
| Zero | MCP writes Postgres (directly or by running a mutator on the server) and logical replication carries it to `zero-cache`, then to clients ([Z3], [Z9]) | Client mutator runs locally, then on our server's mutate endpoint against Postgres ([Z3]) | Server reconciliation: the server's run wins and pending local mutations are rolled back and rebased ([Z3]) | Not built in; server mutators run in a Postgres transaction with an authenticated `ctx.userID`, so they can write a history row; `rocicorp/undo` is only a client-side undo stack ([Z3], [Z5]) |
| ElectricSQL | MCP writes Postgres; Electric streams shape changes over long-polling or SSE ([E3]) | Electric does no write-path sync; the browser writes through our API ([E2]) | Whatever our API does ([E2]) | Not built in; same as API + push |
| PowerSync | MCP writes Postgres; the PowerSync Service picks it up through logical replication and streams it ([S2]) | Local SQLite write, then the upload queue calls our backend endpoint ([S1], [S8]) | Server-authoritative; simplest backend gives per-field last-write-wins, custom rules possible ([S1]) | Not built in; our backend's upload handler can write a history row |
| Replicache | Our server must notify clients with a "poke" so they pull ([R2]) | Push endpoint we implement ([R2]) | Server authoritative; pending mutations rebased ([R2]) | Not built in |
| Triplit | Through the Triplit server, which owns the data (not Postgres) ([T1]) | Triplit sync over WebSockets ([T1]) | Property-level resolution ([T1]) | Not documented in the README |
| InstantDB | Admin SDK writes; Postgres WAL invalidation pushes new results over WebSockets ([I2], [I3]) | Local pending queue, then the server ([I2]) | Server can reject; rejected changes are removed from the pending queue ([I2]) | No general audit log in the architecture essay ([I2]) |
| Convex | MCP calls a Convex mutation over the HTTP API; every subscribed query updates ([C1], [C8]) | Browser calls mutations over a WebSocket ([C9]) | Serializable transactions with optimistic concurrency control; a client's mutations run in order ([C2], [C3]) | Not built in; a mutation can write a history document in the same transaction |
| Automerge | MCP server is another Automerge peer that changes the document and syncs it via a sync server ([A6]) | Same, in reverse | CRDT merge; concurrent writes to one property pick a deterministic winner and keep the loser as a conflict ([A1]) | Full history with actor, time, message and author per change; time travel with `view` and `diff`; no built-in per-change undo ([A2], [A3]) |

### Clients, hosting, maturity

| Option | Swift | Vue / plain web | Managed | Self-host | Maturity (as of 2026-12-03) | Lock-in |
| - | - | - | - | - | - | - |
| API + SSE/WebSocket push | `URLSessionWebSocketTask` (iOS 13+) and streamed `URLSession` bytes (iOS 15+) are built into Apple's SDK ([P4], [P5]) | Any; `EventSource` is built into browsers ([P1]) | Any host, any managed Postgres; Supabase Realtime is a managed push variant with JS and Swift clients ([P6]) | Yes | Standard web primitives | None beyond Postgres |
| Zero | No; TypeScript clients only ([Z2]) | `zero-vue` 0.8.1, community ([Z5], [Z12]) | Cloud Zero from $30/month; "full public availability" is a 2026 roadmap goal ([Z1], [Z8]) | Yes: `zero-cache` Docker image plus Postgres 15+ with logical replication ([Z6], [Z7]) | 1.0 GA in March 2026; 1.12.0 on 2026-11-12 ([Z1], [Z11]) | Medium: data stays in our Postgres; client code uses Zero queries and mutators |
| ElectricSQL | No; official clients are TypeScript and Elixir ([E4]) | Framework-agnostic TypeScript client ([E4]) | Electric Cloud winding down ([E1]) | Yes, Apache 2.0 ([E1]) | 1.0 in March 2025; sync service 1.8.1 on 2026-09-07; team moved to Databricks ([E1], [E5], [E6]) | Low: read path only |
| PowerSync | Swift SDK GA, native Swift since v1.14 ([S3], [S4]) | JS Web SDK GA; Vue composables Beta ([S3], [S5]) | Free (deactivated after 1 week of inactivity), Pro from $49/month ([S7]) | Open Edition, GA, Apache 2.0 ([S3], [S6], [S9]) | Postgres connector GA; service 1.29.1 on 2026-11-18 ([S3], [S9]) | Medium: Postgres stays the source of truth; clients use PowerSync's local SQLite |
| Replicache | No | JS only | No | Library plus our backend | Maintenance mode; 15.3.0 on 2025-07-02 ([R1], [R3]) | Medium |
| Triplit | No | Vue bindings per repo description ([T1]) | Unknown | Yes, AGPL-3.0 ([T1]) | Dormant; last release 2025-07-31 ([T3]) | High: own database |
| InstantDB | No Swift client in the docs index ([I6]) | `@instantdb/vue` ([I5]) | Shuts down 2027-08-31 ([I1]) | Yes, from about $30/month on a VPS ([I4]) | Sunsetting ([I1]) | High: own data model |
| Convex | Official `convex-swift`, 0.9.0 on 2026-11-30 ([C4], [C10]) | Community `convex-vue` and `nuxt-convex-module` ([C5]) | Free tier; Professional $25 per developer per month ([C7]) | Yes, FSL-1.1-Apache-2.0 ([C6]) | Active; `convex` 1.51.1 on 2026-12-02 ([C10]) | High: own database and function runtime |
| Automerge | `automerge-swift` 0.7.2 (December 2025); `automerge-repo-swift` unchanged since 2024-11-01 ([A7], [A8]) | Vanilla JS package, no Vue package ([A9]) | No; the public sync server is for experiments only ([A5]) | Yes: simple sync server, "unsecured" Express app ([A6]) | Core 3.5.0 on 2026-09-16, active ([A2]) | High: document format and model |

## Details

### Server-authoritative API with push (WebSocket or SSE)

**How changes travel.**
The backend owns every write.
The web app sends commands (create an Action, move it to Next, reorder a Project) to the API; the MCP server calls the same domain code, either in the same process or as a separate process against the same database.
After commit, the backend pushes a change event to every open browser tab.
If the MCP server runs in a separate process, Postgres `LISTEN`/`NOTIFY` can carry the signal: notifications are delivered only when the transaction commits, in commit order, and the payload must stay under 8000 bytes in the default configuration, so the docs recommend sending a key and storing the data in a table ([P3]).
The page describes no way for a session that starts listening later to receive earlier notifications, so a browser that was disconnected needs a separate catch-up path ([P3]).
Agents always read the current database through the MCP server, so browser changes are visible to them on their next tool call.

**SSE or WebSocket.**
SSE fits this shape: the server pushes, and the browser writes with ordinary HTTP requests.
SSE is one-way, and `EventSource` reconnects automatically after a dropped connection ([P1]).
When it reconnects, the browser sends the last received event `id` in the `Last-Event-ID` header, so the server can resume from that point ([P2]).
Without HTTP/2, browsers allow only 6 SSE connections per browser and domain across all tabs; with HTTP/2 the limit is negotiated and defaults to 100 streams ([P1]).
A WebSocket is the alternative when the browser should also send commands over the same connection.

**Conflicts.**
The server serializes writes, so the remaining question is the Owner and an Agent editing the same Action at nearly the same time.
Per-field last-write-wins, or a version check that rejects stale writes, are both easy here; the choice belongs to the map's open question about simultaneous edits.

**History and per-change undo.**
Nothing is built in, but this is where the approach is strongest: the change log row can be written in the same transaction as the change, with the authenticated author (the Owner or a named Agent).
See [A change log that serves several needs](#a-change-log-that-serves-several-needs).

**Swift and offline later.**
Apple's SDK has a WebSocket task since iOS 13 and macOS 10.15, and `URLSession.bytes(for:delegate:)` since iOS 15 and macOS 12, which can read an SSE stream ([P4], [P5]).
There is no built-in `EventSource` in Apple's SDK in the pages I read, so the SSE parsing is a small piece of code we write (not verified further).
For offline, a native app can later keep a local store and a queue of pending commands and pull "changes since N" from the change log, or the project can adopt PowerSync on the same Postgres (see below).

**Hosting.**
Any host that allows long-lived HTTP connections works; whether specific cheap platforms limit them belongs to [#5](https://github.com/jnsklck/task-management-system/issues/5).
Supabase Realtime is a managed way to get push: "Postgres Changes" streams inserts, updates and deletes to subscribers, with JavaScript and Swift client examples ([P6]).
Supabase notes that it checks authorization for every subscriber on every event and processes changes on a single thread, which does not matter for one Owner ([P6]).

**Maturity and lock-in.**
These are standard web and Postgres features with no vendor lock-in.
The cost is code we write and maintain: optimistic updates in the UI, catching up after reconnects, and the push fan-out.

### Zero (Rocicorp)

**Status.**
Zero reached 1.0 and general availability in March 2026, and the team aims to keep the API stable ([Z1]).
The latest release is 1.12.0 on 2026-11-12 ([Z11]); the code is Apache 2.0 ([Z13]).

**How changes travel.**
Zero replicates Postgres into a SQLite replica inside `zero-cache` and syncs the rows each client's queries need ([Z10]).
A client mutator runs first against the local store, then `zero-cache` sends the mutation to our server's mutate endpoint, which runs the server version of the mutator in a Postgres transaction ([Z3]).
The resulting database changes travel back to `zero-cache` through logical replication and from there to every client ([Z3]).
Because Zero follows Postgres logical replication, writes that the MCP server makes on the server also reach the browser; Zero documents a pattern for exposing mutators over REST so that non-Zero callers reuse the same code ([Z9]).
Zero needs Postgres 15 or newer with `wal_level = logical` ([Z7]).

**Conflicts.**
Zero uses server reconciliation: the server's run of a mutator is authoritative, and pending local mutations are rolled back once the server has applied them ([Z3]).
The server's code can differ from the client's, for example to add checks ([Z3]).

**History and undo.**
Server mutators receive a `ctx` that the client cannot control, such as `userID` ([Z3]), so they can write an attributed history row in the same transaction.
The community `undo` library is a client-side undo/redo stack, not a server-side history ([Z5]).

**Clients.**
Zero only supports TypeScript clients and calls itself a poor fit for native mobile apps ([Z2]).
Vue support comes from the community package `zero-vue`, version 0.8.1 from 2026-07-07 ([Z5], [Z12]).

**Offline.**
Zero is not local-first; it is "a client-server system with an authoritative server" ([Z2]).
While disconnected, reads work and writes are rejected ([Z4]).

**Hosting.**
Self-hosting needs `zero-cache` (Docker image `rocicorp/zero:1.12.0`), Postgres and our API server; a single node is the simplest setup ([Z6]).
Cloud Zero starts at $30 per month (Hobby) and is "now onboarding"; full public availability is on the 2026 roadmap ([Z1], [Z8]).

**Lock-in.**
The data stays in our own Postgres schema; queries and mutators in the client are written against Zero's API.

### ElectricSQL

**Status.**
Electric 1.0 shipped in March 2025 ([E6]).
On 2026-08-11 Electric announced that it is joining Databricks to build with Neon, that "Electric Cloud is winding down" and that cloud users "will need to self-host or move to another provider"; previously open-sourced projects, including Postgres Sync, stay open source ([E1]).
The latest sync service release I found is 1.8.1 on 2026-09-07 ([E5]); the team's recent posts focus on agents and Durable Streams.

**How changes travel.**
Electric only syncs reads, from Postgres into clients, and leaves writes to our own API ([E2]).
Clients first load a shape, then switch to live mode with long-polling or SSE ([E3]).
Agent writes land in Postgres and reach the browser like any other write.

**Clients.**
The documented clients are TypeScript and Elixir; the HTTP API is plain HTTP and JSON, and the docs include a guide to writing a client in any language ([E4]).

**Fit.**
It works like "API + push" with a ready-made read path, but its hosted service is going away and its future maintenance is unclear, so I do not recommend it.

### PowerSync

**Status.**
The Postgres connector, the Open Edition for self-hosting, and the JavaScript web, Swift, Kotlin and other main SDKs are GA; the Vue composables are Beta ([S3]).
The service is at 1.29.1 (2026-11-18) under Apache 2.0, and the Swift SDK at 1.17.0 (2026-11-02) ([S9], [S10]).

**How changes travel.**
The PowerSync Service replicates from Postgres through logical replication and streams changes to the local SQLite database on each client ([S2]).
Writes go into the client's local SQLite and an upload queue, which is drained in order against a write endpoint we implement in our backend ([S1], [S8]).
So Agent writes through the MCP server go straight to Postgres and reach every client, and browser writes pass through our backend code, the same place the MCP server's writes go through.

**Conflicts.**
PowerSync calls this "server-authoritative reconciliation"; the simplest backend yields per-field last-write-wins, deletes should win, operations must be idempotent, and custom resolution is possible ([S1]).

**History and undo.**
Not built in; our backend's upload handler knows the authenticated caller and can write the history row in the same transaction.

**Clients.**
The Swift SDK has been written natively in Swift on a shared Rust core since v1.14 ([S4]).
The Vue package `@powersync/vue` offers `useQuery` and `useStatus` composables ([S5]).

**Hosting.**
PowerSync Cloud is free with limits, but free projects are deactivated after 1 week of inactivity; Pro starts at $49 per month ([S7]).
The Open Edition runs from the Docker image `journeyapps/powersync-service`; the PowerSync dashboard is not available when self-hosting ([S6]).
Postgres can serve as PowerSync's own bucket storage (GA), so self-hosting needs no extra database type ([S3]).

**Why it matters even if not chosen now.**
PowerSync needs only a Postgres with logical replication and a backend write endpoint, so it can be added later on top of option 1 when the native apps need offline mode (my inference from [S1] and [S2]).

### Replicache

Replicache "is now in maintenance mode"; the team will support it but add no features, does not charge for it any more, and asks users to migrate to Zero ([R1]).
It is a JavaScript library: the server is authoritative, pending mutations are rebased onto server state, and the server must "poke" clients so they pull ([R2]).
The last release is 15.3.0 from 2025-07-02 ([R3]).

### Triplit

Triplit is a TypeScript "full stack database" with its own server and storage, property-level conflict resolution and WebSocket sync, licensed AGPL-3.0 ([T1]).
Supabase announced on 2025-10-08 that Triplit's co-founder joined Supabase, and that it does not plan to integrate Triplit into its platform ([T2]).
The last npm release is 1.0.50 from 2025-07-31 ([T3]).
It has no Swift client.

### InstantDB

Instant announced that it is sunsetting: Instant Cloud apps shut down on 2027-08-31, backups stay available until 2028-08-31, new signups are closed, and existing apps should move off Instant Cloud within 12 months, for example to self-hosting ([I1]).
Technically, the backend tracks the Postgres WAL and pushes new query results over WebSockets, and the Admin SDK can write as an admin from a server ([I2], [I3]).
The docs list a Vue package but no Swift client ([I5], [I6]).

### Convex

**How changes travel.**
Convex tracks which data each query function reads and updates every client subscription when that data changes ([C1]).
The JavaScript client keeps a WebSocket open and reconnects on its own ([C9]).
Public functions are also exposed as HTTP endpoints, optionally authenticated with a bearer token, so an MCP server can call the same mutations the web app calls ([C8]).

**Conflicts.**
Mutations are transactions under optimistic concurrency control, which commit only if nothing they read has changed in the meantime ([C2]).
From the React and Rust clients, a client's mutations run one at a time in order ([C3]).

**History and undo.**
Not built in; a mutation can insert a history document in the same transaction.

**Clients.**
There is an official Swift client for iOS and macOS, at 0.9.0 on 2026-11-30 ([C4], [C10]).
Vue integrations are community-maintained (`convex-vue`, `nuxt-convex-module`) ([C5]).
The pages I read do not describe offline support.

**Hosting and lock-in.**
Convex Cloud has a free tier and a Professional plan at $25 per developer per month ([C7]).
The backend can be self-hosted under FSL-1.1-Apache-2.0, which allows almost anything except a competing hosted product and turns into Apache 2.0 after two years ([C6]).
Data, schema and server functions all live inside Convex, so moving away later means a rewrite of the backend.

### Automerge and other CRDT stores

**How changes travel.**
Each browser and the MCP server would be peers holding Automerge documents, synced through a sync server over WebSockets ([A6]).
The reference sync server is "an unsecured Express app" ([A6]), and the public server `sync.automerge.org` is for experiments, with no reliability or data-safety guarantees ([A5]).

**Conflicts.**
Concurrent writes to the same property get a deterministic winner by operation ID, not wall-clock time, and the losing values remain readable as conflicts; concurrent list insertions are all kept, in the same order everywhere ([A1]).

**History and undo.**
Automerge keeps the full history: every change records its actor, sequence number, time, optional message and author, and `view` and `diff` show the document at, or between, any points in its history ([A2], [A3], [A4]).
The 3.5.0 JavaScript API lists no undo function ([A2]), so undoing one particular Agent change means computing its inverse and applying it as a new change (my inference).
The author and actor are set by the peer that writes the change, so they are not checked by a server the way an authenticated API caller is (inference from [A3] and [A6]).
Other CRDT libraries offer undo managers, but these are local stacks: Yjs undoes the most recent tracked change ([Y1]), and Loro deliberately undoes only the local peer's own operations ([L1]).
Neither offers "undo this one change an Agent made yesterday".

**Clients.**
Automerge has Swift bindings (`automerge-swift` 0.7.2 from December 2025), but the Swift repository layer for sync and storage has not changed since 2024-11-01 ([A7], [A8]).
The JavaScript repository has React, Svelte, Solid and vanilla JavaScript packages, but no Vue package ([A9]).
Yjs's Swift binding `yswift` was last updated in July 2024, while Loro's Swift binding is current (1.19.1 on 2026-11-24) ([Y2], [L2]).

**Fit.**
CRDTs are the strongest option for offline editing on many devices.
For ProductivityPad they work against the priorities: Agents would load and search documents instead of querying tables, the server does not decide or authenticate writes, and per-change undo with trusted attribution has to be built on top.

## A change log that serves several needs

This section is my synthesis for the follow-up tickets ([#10](https://github.com/jnsklck/task-management-system/issues/10), [#11](https://github.com/jnsklck/task-management-system/issues/11), [#13](https://github.com/jnsklck/task-management-system/issues/13)), not a sourced claim.

With option 1 (and equally behind Zero, PowerSync or Convex), one append-only change log written in the same transaction as each change can serve four needs at once:

- **Attribution**: each row names the author (the Owner or which Agent), taken from the authenticated session or token, never from the request body.
- **Per-change undo**: undoing a change writes a new change that restores the recorded previous values, after checking that nothing has changed those fields since.
- **Push and catch-up**: the row's sequence number is the SSE event `id`, so a reconnecting browser sends `Last-Event-ID` and receives exactly the changes it missed ([P2]).
- **Offline native apps later**: a native app can pull "changes since N" from the same log for its local store, or PowerSync can be added on the same Postgres.

The manual sort order of Actions and Projects fits all options if each item stores its own sort key (for example a fractional index), so a drag-and-drop reorder changes one row and concurrent reorders do not overwrite each other.

## What I could not verify

- Whether Cloud Zero is open to new sign-ups without onboarding; the pricing page says "now onboarding" while the status page lists full public availability as a 2026 goal ([Z1], [Z8]).
- Who will maintain ElectricSQL's Postgres sync long term after the Databricks move; the announcement only says it stays open source ([E1]).
- Whether Triplit Cloud still runs; triplit.dev returned no readable content.
- Whether Convex's Swift client keeps a local cache or queues mutations while offline; the Swift docs I read describe neither.
- Whether Convex free deployments are paused after inactivity; the pricing page does not say.
- Whether the PowerSync Vue composables will reach GA soon; they are Beta today ([S3]).
- InstantDB's conflict rule beyond "the server can reject a change"; the docs pages I read do not state it.
- That an SSE client in Swift needs custom parsing; I found no `EventSource` in Apple's SDK, but did not prove its absence.

## Sources

All read on 2026-12-03.
Package versions and dates come from the npm registry and GitHub releases on the same day.

Server-authoritative API with push:

- [P1] MDN, Using server-sent events.
- [P2] WHATWG HTML Living Standard (updated 2026-12-02), Server-sent events, the `Last-Event-ID` header.
- [P3] PostgreSQL 19 documentation, `NOTIFY`.
- [P4] Apple Developer documentation, `URLSessionWebSocketTask`.
- [P5] Apple Developer documentation, `URLSession.bytes(for:delegate:)`.
- [P6] Supabase docs, Realtime: Postgres Changes.

Zero:

- [Z1] Zero docs, Project Status.
- [Z2] Zero docs, When To Use Zero.
- [Z3] Zero docs, Mutators.
- [Z4] Zero docs, Connection Status (Offline).
- [Z5] Zero docs, From the Community.
- [Z6] Zero docs, Self-Hosting Zero.
- [Z7] Zero docs, Connecting to Postgres.
- [Z8] Zero home page, pricing.
- [Z9] Zero docs, REST.
- [Z10] Zero docs, llms.txt overview.
- [Z11] npm, `@rocicorp/zero` 1.12.0 (2026-11-12).
- [Z12] GitHub, `zero-vue` (npm 0.8.1, 2026-07-07).
- [Z13] GitHub, `rocicorp/mono` (Apache 2.0).

ElectricSQL:

- [E1] Electric blog, "Electric is joining Databricks" (2026-08-11).
- [E2] Electric docs, Writes guide.
- [E3] Electric docs, HTTP API.
- [E4] Electric docs, llms.txt (clients and client development guide).
- [E5] GitHub, Electric releases (sync service 1.8.1, 2026-09-07).
- [E6] Electric blog, "Electric 1.0 released" (2025-03-17).

PowerSync:

- [S1] PowerSync docs, Handling Update Conflicts.
- [S2] PowerSync docs, PowerSync Service architecture.
- [S3] PowerSync docs, Feature Status.
- [S4] PowerSync docs, Swift SDK.
- [S5] PowerSync docs, Vue Composables.
- [S6] PowerSync docs, Self-Hosting.
- [S7] PowerSync pricing.
- [S8] PowerSync docs, App Backend Setup.
- [S9] GitHub, `powersync-ja/powersync-service` (Apache 2.0, v1.29.1, 2026-11-18).
- [S10] GitHub, `powersync-ja/powersync-swift` releases (1.17.0, 2026-11-02).

Replicache:

- [R1] Replicache home page (maintenance mode notice).
- [R2] Replicache docs, How Replicache Works.
- [R3] npm, `replicache` 15.3.0 (2025-07-02).

Triplit:

- [T1] GitHub, `aspen-cloud/triplit` README (AGPL-3.0).
- [T2] Supabase blog, "Triplit joins Supabase" (2025-10-08).
- [T3] npm, `@triplit/client` 1.0.50 (2025-07-31).

InstantDB:

- [I1] Instant essay, "Instant team joins OpenAI" (sunset notice).
- [I2] Instant essay, Architecture.
- [I3] Instant docs, Instant on the Backend.
- [I4] Instant docs, Self hosting.
- [I5] Instant docs, Getting started with Vue.
- [I6] Instant docs, llms.txt.

Convex:

- [C1] Convex docs, Realtime.
- [C2] Convex docs, OCC and Atomicity.
- [C3] Convex docs, Mutations.
- [C4] Convex docs, iOS and macOS Swift.
- [C5] Convex docs, Vue.
- [C6] Convex docs, Self Hosting.
- [C7] Convex pricing.
- [C8] Convex docs, HTTP API.
- [C9] Convex docs, React client.
- [C10] GitHub, `convex/convex-swift` releases (0.9.0, 2026-11-30); npm `convex` 1.51.1 (2026-12-02).

Automerge and other CRDTs:

- [A1] Automerge docs, Conflicts.
- [A2] Automerge JavaScript API reference, v3.5.0.
- [A3] Automerge JavaScript API reference, `ChangeMetadata`.
- [A4] Automerge JavaScript API reference, `ChangeOptions`.
- [A5] Automerge tutorial, Network Sync.
- [A6] GitHub, `automerge/automerge-repo-sync-server` README.
- [A7] GitHub, `automerge/automerge-swift` releases (0.7.2, 2025-12-20).
- [A8] GitHub, `automerge/automerge-repo-swift` (last commit 2024-11-01).
- [A9] GitHub, `automerge/automerge-repo` packages.
- [Y1] Yjs docs, Y.UndoManager.
- [Y2] GitHub, `y-crdt/yswift` (last push 2024-07-20).
- [L1] Loro docs source, Undo.
- [L2] GitHub, `loro-dev/loro-swift` (1.19.1, 2026-11-24).

[P1]: https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events
[P2]: https://html.spec.whatwg.org/multipage/server-sent-events.html#the-last-event-id-header
[P3]: https://www.postgresql.org/docs/current/sql-notify.html
[P4]: https://developer.apple.com/documentation/foundation/urlsessionwebsockettask
[P5]: https://developer.apple.com/documentation/foundation/urlsession/bytes(for:delegate:)
[P6]: https://supabase.com/docs/guides/realtime/postgres-changes
[Z1]: https://zero.rocicorp.dev/docs/status
[Z2]: https://zero.rocicorp.dev/docs/when-to-use
[Z3]: https://zero.rocicorp.dev/docs/mutators
[Z4]: https://zero.rocicorp.dev/docs/connection
[Z5]: https://zero.rocicorp.dev/docs/community
[Z6]: https://zero.rocicorp.dev/docs/self-host
[Z7]: https://zero.rocicorp.dev/docs/connecting-to-postgres
[Z8]: https://zero.rocicorp.dev/#pricing
[Z9]: https://zero.rocicorp.dev/docs/rest
[Z10]: https://zero.rocicorp.dev/llms.txt
[Z11]: https://www.npmjs.com/package/@rocicorp/zero
[Z12]: https://github.com/danielroe/zero-vue
[Z13]: https://github.com/rocicorp/mono
[E1]: https://electric.ax/blog/2026/08/11/electric-joining-databricks
[E2]: https://electric.ax/docs/sync/guides/writes
[E3]: https://electric.ax/docs/sync/api/http
[E4]: https://electric.ax/llms.txt
[E5]: https://github.com/neondatabase/electric/releases
[E6]: https://electric.ax/blog/2025/03/17/electricsql-1.0-released
[S1]: https://docs.powersync.com/handling-writes/handling-update-conflicts
[S2]: https://docs.powersync.com/architecture/powersync-service
[S3]: https://docs.powersync.com/resources/feature-status
[S4]: https://docs.powersync.com/client-sdks/reference/swift
[S5]: https://docs.powersync.com/client-sdks/frameworks/vue
[S6]: https://docs.powersync.com/intro/self-hosting
[S7]: https://www.powersync.com/pricing
[S8]: https://docs.powersync.com/configuration/app-backend/setup
[S9]: https://github.com/powersync-ja/powersync-service
[S10]: https://github.com/powersync-ja/powersync-swift/releases
[R1]: https://replicache.dev/
[R2]: https://doc.replicache.dev/concepts/how-it-works
[R3]: https://www.npmjs.com/package/replicache
[T1]: https://github.com/aspen-cloud/triplit
[T2]: https://supabase.com/blog/triplit-joins-supabase
[T3]: https://www.npmjs.com/package/@triplit/client
[I1]: https://www.instantdb.com/essays/instant_team_joins_openai
[I2]: https://instantdb.com/essays/architecture
[I3]: https://instantdb.com/docs/backend
[I4]: https://instantdb.com/docs/self-hosting
[I5]: https://instantdb.com/docs/start-vue
[I6]: https://www.instantdb.com/llms.txt
[C1]: https://docs.convex.dev/realtime
[C2]: https://docs.convex.dev/database/advanced/occ
[C3]: https://docs.convex.dev/functions/mutation-functions
[C4]: https://docs.convex.dev/client/swift/overview
[C5]: https://docs.convex.dev/client/vue/overview
[C6]: https://docs.convex.dev/self-hosting
[C7]: https://www.convex.dev/pricing
[C8]: https://docs.convex.dev/http-api
[C9]: https://docs.convex.dev/client/react
[C10]: https://github.com/convex/convex-swift/releases
[A1]: https://automerge.org/docs/reference/documents/conflicts/
[A2]: https://automerge.org/automerge/api-docs/js/
[A3]: https://automerge.org/automerge/api-docs/js/types/ChangeMetadata.html
[A4]: https://automerge.org/automerge/api-docs/js/types/ChangeOptions.html
[A5]: https://automerge.org/docs/tutorial/network-sync/
[A6]: https://github.com/automerge/automerge-repo-sync-server
[A7]: https://github.com/automerge/automerge-swift/releases
[A8]: https://github.com/automerge/automerge-repo-swift
[A9]: https://github.com/automerge/automerge-repo/tree/main/packages
[Y1]: https://docs.yjs.dev/api/undo-manager
[Y2]: https://github.com/y-crdt/yswift
[L1]: https://github.com/loro-dev/loro-docs/blob/main/pages/docs/advanced/undo.mdx
[L2]: https://github.com/loro-dev/loro-swift
