------------------------------ MODULE Challenges ------------------------------
\* Expired passkey-challenge cleanup, one step per execution PostgreSQL may
\* perform for the single statement in deleteExpiredChallenges.
\*
\* database/challenges.ts
\*   WITH expired AS MATERIALIZED (
\*     SELECT id FROM public.verification
\*     WHERE "expiresAt" < now()
\*     LIMIT 100 FOR UPDATE SKIP LOCKED)
\*   DELETE FROM public.verification AS challenge
\*   USING expired WHERE challenge.id = expired.id
\*   A materialized CTE runs the SELECT once. The same SELECT inside IN ()
\*   can run again for each row of the DELETE. Each run locks up to LIMIT
\*   rows and skips rows this statement already locked, so a later run locks
\*   a fresh set.
\* server/api/auth/[...all].ts
\*   The GET handler inserts the new challenge, then deleteExpiredChallenges
\*   runs on the pool. Other transactions can commit while the DELETE runs.
\*
\* TLC constants come from that statement. SubqueryMayRerun is TRUE while the
\* SELECT sits inside IN () and the query is not materialized. Setting it
\* FALSE while the source still has that shape hides the bug.

EXTENDS Integers

CONSTANTS
  BatchLimit,
  SubqueryMayRerun,
  SkipLocked,
  OnlyExpired

ASSUME
  /\ BatchLimit \in Nat \ {0}
  /\ SubqueryMayRerun \in BOOLEAN
  /\ SkipLocked \in BOOLEAN
  /\ OnlyExpired \in BOOLEAN

VARIABLES
  freeExpired,      \* expired challenges no other transaction holds
  held,             \* 1 while the in-use expired challenge is still in the table
  holder,           \* "using" until the other transaction finishes with it
  holderLock,       \* "held" while that transaction's FOR UPDATE is open
  live,             \* the unexpired challenge this GET just inserted
  locked,           \* rows this DELETE has locked and will remove
  executions,       \* times the SELECT has run inside this DELETE
  sawSkip,          \* an execution skipped the in-use row because it was locked
  cleanupTookHeld,  \* a later execution of this same DELETE locked that row
  phase             \* "run", "done", or "blocked"

vars == <<freeExpired, held, holder, holderLock, live, locked, executions,
          sawSkip, cleanupTookHeld, phase>>

\* 101 expired rows nobody holds, one expired row another transaction has
\* locked, and the new unexpired challenge. Two SELECT executions are enough
\* to pass the LIMIT. The third execution is not enabled.
Init ==
  /\ freeExpired = BatchLimit + 1
  /\ held = 1
  /\ holder = "using"
  /\ holderLock = "held"
  /\ live = 1
  /\ locked = 0
  /\ executions = 0
  /\ sawSkip = FALSE
  /\ cleanupTookHeld = FALSE
  /\ phase = "run"

\* How many rows this execution of the SELECT can lock. Rows this DELETE
\* already locked are not in freeExpired or held, so they are not taken again.
TakeHeld == IF held = 1 /\ (holderLock = "free" \/ ~SkipLocked) THEN 1 ELSE 0
TakeFree ==
  LET room == BatchLimit - TakeHeld
  IN IF freeExpired < room THEN freeExpired ELSE room
SkippedHeld == SkipLocked /\ holderLock = "held" /\ held = 1 /\ TakeHeld = 0

\* One execution of SELECT ... LIMIT BatchLimit FOR UPDATE SKIP LOCKED.
\* SKIP LOCKED leaves the held row alone. Without it, this run can lock that
\* row while the other transaction still holds it.
SubqueryExecution ==
  /\ phase = "run"
  /\ executions < 2
  /\ executions = 0 \/ SubqueryMayRerun
  /\ TakeHeld + TakeFree > 0
  /\ freeExpired' = freeExpired - TakeFree
  /\ held' = held - TakeHeld
  /\ locked' = locked + TakeHeld + TakeFree
  /\ cleanupTookHeld' = IF TakeHeld = 1 THEN TRUE ELSE cleanupTookHeld
  /\ sawSkip' = IF SkippedHeld THEN TRUE ELSE sawSkip
  /\ executions' = executions + 1
  /\ UNCHANGED <<holder, holderLock, live, phase>>

\* The other transaction ends its FOR UPDATE and leaves the row in the table.
\* The challenge is still in use. Postgres can see that unlock before the
\* next execution of the SELECT in this same DELETE.
ReleaseLock ==
  /\ phase = "run"
  /\ holder = "using"
  /\ holderLock = "held"
  /\ holderLock' = "free"
  /\ UNCHANGED <<freeExpired, held, holder, live, locked, executions, sawSkip, cleanupTookHeld, phase>>

\* The other transaction deletes its own challenge and finishes. This DELETE
\* cannot collect a row that is already gone.
FinishUse ==
  /\ phase = "run"
  /\ holder = "using"
  /\ held = 1
  /\ ~cleanupTookHeld
  /\ holder' = "done"
  /\ holderLock' = "free"
  /\ held' = 0
  /\ UNCHANGED <<freeExpired, live, locked, executions, sawSkip, cleanupTookHeld, phase>>

\* FOR UPDATE without SKIP LOCKED waits when the scan meets the locked row.
BlockOnLock ==
  /\ ~SkipLocked
  /\ phase = "run"
  /\ held = 1
  /\ holderLock = "held"
  /\ phase' = "blocked"
  /\ UNCHANGED <<freeExpired, held, holder, holderLock, live, locked, executions, sawSkip, cleanupTookHeld>>

\* With no expiresAt filter the SELECT can lock the new challenge.
TakeLive ==
  /\ ~OnlyExpired
  /\ phase = "run"
  /\ live = 1
  /\ executions < 2
  /\ executions = 0 \/ SubqueryMayRerun
  /\ live' = 0
  /\ locked' = locked + 1
  /\ executions' = executions + 1
  /\ UNCHANGED <<freeExpired, held, holder, holderLock, sawSkip, cleanupTookHeld, phase>>

\* The DELETE removes every id the SELECT executions locked.
CommitCleanup ==
  /\ phase = "run"
  /\ executions >= 1
  /\ phase' = "done"
  /\ UNCHANGED <<freeExpired, held, holder, holderLock, live, locked, executions, sawSkip, cleanupTookHeld>>

\* A finished or blocked cleanup has nothing left to do.
Done ==
  /\ phase \in {"done", "blocked"}
  /\ UNCHANGED vars

Next ==
  \/ SubqueryExecution
  \/ ReleaseLock
  \/ FinishUse
  \/ BlockOnLock
  \/ TakeLive
  \/ CommitCleanup
  \/ Done

Spec == Init /\ [][Next]_vars

Bound ==
  /\ executions <= 2
  /\ locked <= (BatchLimit * 2) + 1
  /\ freeExpired >= 0
  /\ held \in {0, 1}
  /\ live \in {0, 1}

TypeOK ==
  /\ freeExpired \in Nat
  /\ held \in {0, 1}
  /\ holder \in {"using", "done"}
  /\ holderLock \in {"held", "free"}
  /\ live \in {0, 1}
  /\ locked \in Nat
  /\ executions \in 0..2
  /\ sawSkip \in BOOLEAN
  /\ cleanupTookHeld \in BOOLEAN
  /\ phase \in {"run", "done", "blocked"}

\* One cleanup deletes at most LIMIT rows.
\* Harm: one sign-in locks every expired challenge, not a batch of 100.
AtMostBatch == phase = "done" => locked <= BatchLimit

\* A row this cleanup already skipped, because another transaction held it,
\* is not deleted by a later execution of the same statement.
\* Harm: a challenge that was in use is removed while this DELETE is still running.
OnceSkippedStays ==
  phase = "done" /\ sawSkip => ~cleanupTookHeld

\* The challenge this GET just inserted is still there.
\* Harm: issuing a challenge would delete it in the same request.
LiveSurvives == phase = "done" => live = 1

\* The DELETE does not wait on a row another transaction has locked.
\* Harm: cleanup sits on the only pool connections and sign-in cannot reach Postgres.
DoesNotBlock == phase /= "blocked"

=============================================================================
