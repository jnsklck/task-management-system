---
status: accepted
---

# Sync ProductivityPad through one authoritative backend

The hosted database is the source of truth for ProductivityPad's shared data.
The browser sends HTTPS commands and the MCP server uses the same write logic, with permissions checked for each authenticated caller.
An Agent sees committed browser changes on its next tool read.
Each change commits together with its change log entry, which records the authenticated Owner or Agent.

## Live updates and catch-up

After a commit, Server-Sent Events (SSE) tell open browser tabs to fetch changes through the HTTPS/JSON API.
SSE fits because only the server needs to push, the browser already supports reconnection, and the same catch-up path works for browser tabs and future native apps.
The server flushes heartbeat messages, and the browser reconnects automatically when Railway ends a stream after 15 minutes. [Railway public networking limits](https://docs.railway.com/networking/public-networking/specs-and-limits#technical-specifications) and [HTML standard for Server-Sent Events](https://html.spec.whatwg.org/multipage/server-sent-events.html#server-sent-events)

A snapshot includes a cursor for the same committed state.
The changes feed advances that cursor in commit order and includes deletion markers, so clients can recover changes committed during startup or while disconnected.
On connection or reconnection, the browser fetches from its last applied cursor, even when it receives no new event.
If the cursor is invalid, such as after a backup restore that rewound history, the client takes a fresh snapshot.

## Concurrent edits

The browser and Agents send small commands with preconditions for the fields and related state the command depends on.
If the Owner edits an Action's Due date while an Agent edits its note, both edits can commit.
If both edit the Due date, or one changes related state that the other command relies on, the first committed edit stands and the stale command returns a conflict without applying any part of it.
For example, a command to set a Delegate checks that the Action is still on Waiting For.
The browser keeps the Owner's draft on conflict and shows the current state so the Owner can decide whether to reapply it.
An Agent receives a conflict it can use to reread and reconsider the change.
Retrying an identical command with the same idempotency key cannot apply it twice.

## Future native apps

The browser requires a connection.
The OpenAPI-described API accepts client-generated UUIDs and supports retry-safe commands and cursor-based catch-up, so a future native app can cache data locally and replay commands through the same conflict checks.
Native storage, queuing and any choice of sync engine belong to the native-app effort. [Native iPhone and Mac app research](https://github.com/jnsklck/task-management-system/issues/6#issuecomment-7381707491)

WebSockets avoid Railway's stream duration cap but would still need a catch-up path after disconnects.
A sync engine would bring another service or client data layer to the hosted web app for offline capabilities it does not need today. [Live sync research](https://github.com/jnsklck/task-management-system/issues/7#issuecomment-7381610288)

Decided in [How do the browser, the Agents and future apps stay in sync?](https://github.com/jnsklck/task-management-system/issues/10).
