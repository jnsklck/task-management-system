---
name: verify-owner-enrollment
description: "Formally check first-time Owner enrollment. Use when changing the passkey table, provisionOwner, canEnrollOwner, or the enrollment gate in server/api/auth/[...all].ts, including a backup-passkey change that replaces the one-passkey constraint."
---

# Verify Owner enrollment

Two clients can pass the setup-code check before either one inserts a passkey. The passkey table's unique Owner column is what keeps the second insert from succeeding. This skill checks that interleaving, and the guards around the setup code, for every order of those steps.

## Property and harm

- At most one passkey is created for the Owner. Harm: a second authenticator could sign in as the Owner.
- `provisionOwner` does not replace a setup code that has not expired. Harm: the code the Owner is holding would stop matching.
- `provisionOwner` does not replace the setup code once a passkey exists. Harm: provisioning would mint a setup code for an Owner who already enrolled.
- `canEnrollOwner` does not start enrollment once a passkey exists. Harm: the enrollment endpoints would open again after setup.
- `canEnrollOwner` does not accept an expired code. Harm: a code the Owner let lapse would still open enrollment.
- Registration rechecks the code and its expiry inside the passkey transaction.
  An in-flight request using an expired or replaced code must leave no passkey.

## Run

From the repo root:

```sh
node verification/owner-enrollment/check.mjs
```

The first run downloads Temurin JRE 21.0.13.1+2 for darwin-arm64 and TLC 1.7.4 (tla2tools) into `verification/owner-enrollment/.cache/` and needs network. Later runs reuse them. Another OS stops before TLC, because that JRE is the one pinned here. The check prints the guards it read from the source, writes `verification/owner-enrollment/Enrollment.cfg` (gitignored) beside the model, and runs TLC. Exit 0 means every rule holds for the model under those guards. Any other exit is a failure.

Read every TLC result with `/statechart` on `verification/owner-enrollment/Enrollment.tla`. Follow that skill for its own commands. When the check passes, the chart shows how enrollment moves. When a rule breaks, it shows the shortest path in plain words.

## What the model counts as one step

The model is `verification/owner-enrollment/Enrollment.tla`.

| Step | Code |
| --- | --- |
| `ProvisionOwner` | `provisionOwner` in `database/provision-owner.ts` takes a SHARE lock on `passkey` before the upsert so it sees any registration that committed while it waited |
| `ExpireSetupCode` | The database clock reaches `enrollment_expires_at`, set to `clock_timestamp() + interval '10 minutes'` |
| `CanEnrollOwner` | One `SELECT` in `canEnrollOwner` (`database/enrollment.ts`) |
| `InsertPasskey` | The final hash and wall-clock check in `server/utils/enrollment.ts` after the insert. The insert blocks provisioning until commit and the unique `"userId"` in `database/002-owner.sql` prevents a second passkey |

A client cannot insert unless that client has already passed `canEnrollOwner`. The check and the insert are not one statement. Two clients are enough to let both checks pass first. Codes are only "the current one" and "the other one"; a code that is not current never passes the SELECT.

## Bounds and what a pass does not cover

TLC explores at most two passkey rows, two clients, and two setup codes. A pass covers that model, not the whole app.

Left out:

- PostgreSQL lock scheduling and Better Auth transaction handling.
  The browser test in `tests/owner.spec.ts` pauses real inserts and verifies rollback with and without a requested session.
- WebAuthn ceremony, sessions, cookies, rate limits, and the hash function. The model assumes a different code never matches `enrollment_hash`.
- Backup passkeys. The schema comment says a later migration replaces the one-passkey constraint. That change breaks `AtMostOnePasskey` on purpose; update this skill in the same change so the new promise is what gets checked.
- Migrations, readiness, and challenge cleanup.

## Tell a bug from a stale model

The check copies seven booleans from the source into `Enrollment.cfg`.

- It exits before TLC if `canEnrollOwner`, `provisionOwner`, `public.passkey."userId"`, or the order "check then `auth.handler`" is gone. The model does not describe the code. Read those files and update the model. Do not weaken a rule to make the old model pass.
- If TLC breaks a rule and the printed boolean for that guard is false, the source is missing the guard the rule names. That is a bug in the enrollment code. The counterexample is a sequence of the steps above. `/statechart` writes it in plain words. Fix the code only when the Owner asked for a product change; otherwise report the path.
- If TLC breaks a rule while every printed boolean is true, and the guards named in `Enrollment.tla` are still in the source, the model has drifted. Say so. Do not delete the rule.

## Keep the model in step with the code

The model covers `database/002-owner.sql`, `database/provision-owner.ts`, `database/enrollment.ts`, `server/api/auth/[...all].ts`, `server/utils/auth.ts` and `server/utils/enrollment.ts`.

Sync commit: `6828f7becaeb9b19a5dc6c5d68a9bddd61cbfb2d1ab154bb42048f0f8bdf983a`

If `git diff 6828f7becaeb9b19a5dc6c5d68a9bddd61cbfb2d1ab154bb42048f0f8bdf983a -- database/002-owner.sql database/provision-owner.ts database/enrollment.ts 'server/api/auth/[...all].ts' server/utils/auth.ts server/utils/enrollment.ts` is non-empty, the covered code has changed since this model was last confirmed.
Run the check only after reading the diff against the steps above.
Move the sync commit forward only after you confirm the model still describes the code at the new commit and the check has been run there.
Replace the hash in both places.
