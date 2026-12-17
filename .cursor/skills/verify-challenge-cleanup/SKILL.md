---
name: verify-challenge-cleanup
description: "Formally check expired passkey-challenge cleanup. Use when changing deleteExpiredChallenges, the GET cleanup call in server/api/auth/[...all].ts, or the verification-table expiry delete."
---

# Verify challenge cleanup

`deleteExpiredChallenges` deletes expired rows from `public.verification`. The batch is one `SELECT ... LIMIT 100 FOR UPDATE SKIP LOCKED` inside `WITH expired AS MATERIALIZED`, and the `DELETE` uses that result. PostgreSQL runs a materialized CTE once. The same `SELECT` written inside `IN ()` can run again for each row of the `DELETE`, and each run can lock a fresh batch because rows this statement already locked are skipped. This skill checks that statement for every order of those runs and of one other transaction locking a challenge.

## Property and harm

- One cleanup deletes at most its LIMIT. Harm: one sign-in locks every expired challenge. The pool has two connections and a 1500ms statement timeout, so two such cleanups can occupy the database while sign-in waits.
- A row this cleanup already skipped, because another transaction held it, is not deleted by a later run of the same statement. Harm: a challenge that was in use is removed while this DELETE is still running.
- The unexpired challenge this GET just inserted is still there when cleanup finishes. Harm: issuing a challenge would delete it in the same request.
- The DELETE does not wait on a row another transaction has locked. Harm: cleanup sits on a pool connection and sign-in cannot reach Postgres.

On the materialized statement every rule holds. The first two rules fail when the `SELECT` sits inside `IN ()` again. The last two rules hold while the statement still filters on `"expiresAt" < now()` and still says `SKIP LOCKED`.

## Run

From the repo root:

```sh
node verification/challenge-cleanup/check.mjs
```

The first run downloads Temurin JRE 21.0.13.1+2 for darwin-arm64 and TLC 1.7.4 (tla2tools) into `verification/challenge-cleanup/.cache/` and needs network. Later runs reuse them. Another OS stops before TLC, because that JRE is the one pinned here. The check prints the statement flags it read from the source, writes `verification/challenge-cleanup/Challenges.cfg` (gitignored) beside the model, and runs TLC once per rule. Exit 0 means every rule holds for the model under those flags. Any other exit is a failure. `TypeOK` failing means the model is wrong; ignore the other rules until that is fixed.

Read every TLC result with `/statechart` on `verification/challenge-cleanup/Challenges.tla`. Follow that skill for its own commands. When a rule breaks, it shows the shortest path in plain words. When every rule holds, the chart shows how cleanup moves.

## What the model counts as one step

The model is `verification/challenge-cleanup/Challenges.tla`.

| Step | Code |
| --- | --- |
| `SubqueryExecution` | One execution of the `SELECT ... LIMIT FOR UPDATE` inside `deleteExpiredChallenges` (`database/challenges.ts`). Postgres may run it again for the next row of the same `DELETE`. Each execution locks up to the LIMIT, and it does not return rows this DELETE has already locked. |
| `ReleaseLock` | Another transaction ends `FOR UPDATE` on an expired challenge and leaves the row in `public.verification`. The challenge is still in use. |
| `FinishUse` | That other transaction deletes its own challenge. This DELETE cannot collect a row that is already gone. |
| `BlockOnLock` | `FOR UPDATE` waits on the locked row. Enabled only when the statement has no `SKIP LOCKED`. |
| `TakeLive` | The SELECT locks the unexpired challenge this GET just inserted. Enabled only when the `"expiresAt" < now()` filter is gone. |
| `CommitCleanup` | The DELETE removes every id the SELECT executions locked. |

The GET handler in `server/api/auth/[...all].ts` calls `auth.handler`, which inserts the new challenge, and then calls `deleteExpiredChallenges`. Those are separate statements. Two executions of the SELECT are enough for the LIMIT not to cover the rows.

## Bounds and what a pass does not cover

TLC uses the LIMIT from the source. It explores at most two executions of the SELECT, one other transaction, one locked expired challenge, one new unexpired challenge, and one more expired challenge than the LIMIT. A pass covers that model, not the whole app.

Left out:

- A plan that runs the SELECT once deletes at most the LIMIT and keeps a row that stays locked for the whole statement. Postgres 18 chooses that plan on a freshly analyzed table, and chooses the re-executing plan when its row estimate is stale. The check is the executions the statement allows, including the re-executing plan.
- WebAuthn ceremony, cookies, and rate limits. Clock skew between the app and Postgres. The model treats the challenge this GET just inserted as unexpired.
- Better Auth's own delete of expired `verification` rows inside `findVerificationValue`.
- Enrollment. That interleaving is `verify-owner-enrollment`.

## Tell a bug from a stale model

The check copies four values from the source into `Challenges.cfg`.

- It exits before TLC if `deleteExpiredChallenges`, the DELETE from `public.verification`, the LIMIT, or the order "GET, after `auth.handler`, then cleanup" is gone. The model does not describe the code. Read those files and update the model. Keep the rules as they are.
- `SubqueryMayRerun` is true while the SELECT is inside `IN ()` and the query is not a materialized CTE. `AtMostBatch` or `OnceSkippedStays` failing with that flag true is the cleanup bug. The counterexample is a sequence of the steps above. `/statechart` writes it in plain words. Fix the code only when the Owner asked for a product change; otherwise report the path. Setting `SubqueryMayRerun` to false while the SELECT is still inside `IN ()` hides the bug.
- `LiveSurvives` failing while `OnlyExpired` is false means the expires filter is missing. `DoesNotBlock` failing while `SkipLocked` is false means `SKIP LOCKED` is missing. Both are bugs in the statement.
- A rule failing while its flag still matches a statement the model describes, and the steps above are still the code's steps, is model drift when a step in the trace cannot happen. Say so. Keep the rule.

## Keep the model in step with the code

Covered files: `database/challenges.ts`, `server/api/auth/[...all].ts`.

Sync commit: `fc316727d56013be9dd26cf5caaf661d8d1de9ce4c9122264c8e2dccd3162ea9`

If `git diff fc316727d56013be9dd26cf5caaf661d8d1de9ce4c9122264c8e2dccd3162ea9 -- database/challenges.ts server/api/auth/[...all].ts` is non-empty, the covered code has changed since this model was last confirmed. Run the check only after reading the diff against the steps above. Move the sync commit forward only after you confirm the model still describes the code at the new commit and the check has been run there. Replace the hash in both places.
