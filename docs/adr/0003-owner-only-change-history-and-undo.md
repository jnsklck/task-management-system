---
status: accepted
---

# Keep 30 days of change history and undo for the Owner

The Owner needs to check what an Agent changed and recover from a mistaken edit or deletion.
Record one Change for each committed operation that alters shared data, including bulk operations and their side effects.
Store who made it, when it committed, which records it affected, and the previous and new values of the fields it changed.
Store enough of created and deleted records to reverse those operations and preserve their identities.
Field-level changes let Undo reverse a single operation while keeping unrelated edits, which a full-record restore could overwrite.
The current data and its Change commit in the same transaction. [Sync ProductivityPad through one authoritative backend](0002-sync-through-the-backend.md)

## Undo a Change

The Owner selects a Change and the backend applies its inverse as one operation, including every affected record in a bulk Change.
Undo records a new attributed Change linked to the original, so the history explains how the current state came about.
An Undo can itself be undone while it is eligible.

If a later edit touched another field, keep it.
If a later edit touched a field Undo would restore, show the current and proposed values and ask the Owner to confirm.
At commit, check that the reviewed state is still current.
If an inverse would invalidate a relationship or affect later work outside the selected Change, explain what blocks it and leave the data intact.
For example, the Owner can move Actions added to a Project before undoing the creation of that Project.

All in-app deletes are recoverable during the Undo window, including deleting a Project and its Actions, deleting a Context and clearing its assignments, and clearing Done Actions in bulk.
Use _Löschen_ for these operations and update the Done labels and confirmations that currently promise permanent deletion.
_Wiederherstellen_ in Done remains an ordinary operation on a completed Action or Project.

## Access and retention

Only the Owner can read Change history or use Undo.
Agents can change the current state through their permitted operations, such as reopening a Done Action, and those operations produce their own attributed Changes.
The backend enforces the Owner-only boundary, including in MCP tools and tool responses.

In the browser, _Verlauf_ is directly accessible from the toolbar and lists the newest Changes first, with actor, time, summary, filters, and expandable details. [How will the Vue rebuild preserve the existing UI and click paths?](https://github.com/jnsklck/task-management-system/issues/28#issuecomment-7623508219)
Eligible entries offer _Rückgängig_, with a review step for conflicts.

History and Undo expire 30 days after the server commits each Change.
Remove expired history and the deleted data kept solely for recovery from the active database.
If a sync client requests changes older than the retained feed, send it through the fresh-snapshot path.

Decided in [How are changes recorded so each can be attributed and undone?](https://github.com/jnsklck/task-management-system/issues/11).
