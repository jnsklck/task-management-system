# ProductivityPad

A personal GTD-style system for capturing, clarifying and tracking everything one person has to do.
Its Owner uses it directly, and their Agents read and change it on the Owner's behalf.

## Language

### People

**Owner**:
The one person whose ProductivityPad it is.
_Avoid_: user, account

**Agent**:
An AI assistant, such as Claude or ChatGPT, that reads and changes the Owner's data on the Owner's behalf.
_Avoid_: bot, assistant, integration

**Agent connection**:
Access the **Owner** grants to an **Agent** and can revoke as a unit.
When ChatGPT and the dot share a connection, their **Changes** are attributed to ChatGPT.

### Actions and Lists

**Action**:
Anything the **Owner** has captured to do.
An **Action** is always on exactly one **List** and can have one **Project** and one **Context**.
Shown in the UI as _Aktion_.
_Avoid_: task, item, todo, entry

**List**:
One of the five fixed places an Action lives: Inbox, Next, Waiting For, Someday/Maybe or Done.
_Avoid_: status, column, folder

**Inbox**:
The List of captured Actions that have not been clarified yet.
Shown in the UI as _Eingang_.
_Avoid_: to-do list, entrance

**Next**:
The List of concrete Actions that can be done right away.
Shown in the UI as _Nächste Aktionen_.
_Avoid_: backlog

**Waiting For**:
The List of Actions handed to someone else and awaited from them.
Shown in the UI as _Warten auf_.

**Someday/Maybe**:
The List of ideas and intentions with no current commitment.
Shown in the UI as _Irgendwann/Vielleicht_.

**Done**:
The List of completed Actions, each of which can be restored to the List it came from.
Shown in the UI as _Erledigt_.

### Organizing

**Project**:
An outcome that takes more than one Action to reach.
It is active, someday or done, and it is not on a List.
Shown in the UI as _Projekt_.
_Avoid_: goal, epic

**Outcome**:
The result that marks a Project as finished.
Shown in the UI as _Gewünschtes Ergebnis_.
_Avoid_: goal, objective

**Context**:
The circumstance under which an Action gets done, such as a time of day, a meeting, doing it personally, or still having to delegate it; used to group Next.
Shown in the UI as _Kontext_.
_Avoid_: tag, label, category

### Dates and delegation

**Due date**:
The date by which an Action or Project must be finished.
Shown in the UI as _Fällig_.
_Avoid_: deadline

**Defer date**:
The date on which a deferred **Action** or **Project** reappears in its usual view.
Shown in the UI as _Wiedervorlage_.
_Avoid_: start date, tickler, reminder, resurface date

**Delegate**:
The person an **Action** was handed to, if recorded.
Shown in the UI as _Delegiert an_.
_Avoid_: assignee

**Delegated on**:
The date the **Owner** handed off an **Action** or began waiting on someone for it.
It can be recorded without a named **Delegate**.
Shown in the UI as _Delegiert am_.

### Review

**Weekly Review**:
The Owner's guided weekly pass through every List and Project, in three phases: getting clear, getting current and getting creative.
Shown in the UI as _Wöchentlicher Review_.

**Review prompt**:
A reminder of a place to collect loose ends from during the Weekly Review, such as the email inbox or the calendar.
Shown in the UI as _Denkanstoß_.
_Avoid_: trigger

### Change history

**Change**:
A saved operation that alters ProductivityPad's data, including an operation that affects several records together.

**Change history**:
The **Owner**'s record of recent **Changes** and who made them.
Shown in the UI as _Verlauf_.

**Undo**:
A **Change** that reverses a selected **Change** from the **Change history** while preserving unrelated work.
Shown in the UI as _Rückgängig_.
