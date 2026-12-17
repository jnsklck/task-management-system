------------------------------ MODULE Enrollment ------------------------------
\* Owner enrollment, modeled one step per indivisible step in the code.
\*
\* database/provision-owner.ts provisionOwner
\*   Under a SHARE lock on passkey, INSERT ... ON CONFLICT DO UPDATE creates
\*   the Owner or, only when
\*   the WHERE matches, replaces the setup code. That WHERE is
\*   enrollment_expires_at <= now() AND NOT EXISTS (SELECT FROM public.passkey).
\* database/enrollment.ts canEnrollOwner
\*   One SELECT. True only for the current unexpired code while no passkey exists.
\* server/api/auth/[...all].ts
\*   Awaits canEnrollOwner, then calls auth.handler. Those are not one statement.
\* server/utils/enrollment.ts ownerDatabase
\*   The passkey INSERT excludes provisioning until the transaction ends.
\*   Model success at the final code check. The UNIQUE constraint on "userId"
\*   in database/002-owner.sql rejects a second passkey.
\*
\* Codes are 1 and 2 so a replacement is visible. Two clients can pass the check
\* before either insert. TLC constants come from those source guards; a missing
\* guard is FALSE and the matching rule breaks.

EXTENDS Integers

CONSTANTS
  UserIdUnique,
  RefuseRotateWhenPasskey,
  RefuseRotateWhenUnexpired,
  EnrollRequiresNoPasskey,
  EnrollRequiresLiveCode,
  RecheckHash,
  RecheckExpiry

ASSUME
  /\ UserIdUnique \in BOOLEAN
  /\ RefuseRotateWhenPasskey \in BOOLEAN
  /\ RefuseRotateWhenUnexpired \in BOOLEAN
  /\ EnrollRequiresNoPasskey \in BOOLEAN
  /\ EnrollRequiresLiveCode \in BOOLEAN
  /\ RecheckHash \in BOOLEAN
  /\ RecheckExpiry \in BOOLEAN

VARIABLES
  userCode,  \* 0 when the Owner row is absent, otherwise the current setup code
  userLive,  \* the current code has not expired
  passkeys,  \* rows in public.passkey
  hold,      \* per client: 0, or the code that already passed canEnrollOwner
  nextCode   \* the code the next provision prints

vars == <<userCode, userLive, passkeys, hold, nextCode>>

Clients == {1, 2}

Init ==
  /\ userCode = 0
  /\ userLive = FALSE
  /\ passkeys = 0
  /\ hold = [c \in Clients |-> 0]
  /\ nextCode = 1

\* The provisioning transaction cannot interleave with a passkey write.
ProvisionOwner ==
  LET absent == userCode = 0
      expired == userCode # 0 /\ ~userLive
      replace ==
        /\ ~absent
        /\ (~RefuseRotateWhenUnexpired \/ expired)
        /\ (~RefuseRotateWhenPasskey \/ passkeys = 0)
  IN
    /\ absent \/ replace
    /\ userCode' = nextCode
    /\ userLive' = TRUE
    /\ nextCode' = IF nextCode = 1 THEN 2 ELSE 1
    /\ UNCHANGED <<passkeys, hold>>

\* The ten-minute setup code reaches enrollment_expires_at.
ExpireSetupCode ==
  /\ userCode # 0
  /\ userLive
  /\ userLive' = FALSE
  /\ UNCHANGED <<userCode, passkeys, hold, nextCode>>

\* canEnrollOwner. Grants only the current code. A different code is a no-op
\* in the product (the SELECT matches zero rows), so it is not a step.
CanEnrollOwner(client) ==
  /\ hold[client] = 0
  /\ userCode # 0
  /\ (~EnrollRequiresLiveCode \/ userLive)
  /\ (~EnrollRequiresNoPasskey \/ passkeys = 0)
  /\ hold' = [hold EXCEPT ![client] = userCode]
  /\ UNCHANGED <<userCode, userLive, passkeys, nextCode>>

\* A stale request rolls back, as does a conflicting second insert.
InsertPasskey(client) ==
  /\ hold[client] # 0
  /\ passkeys' = IF (UserIdUnique /\ passkeys >= 1)
                    \/ (RecheckHash /\ hold[client] # userCode)
                    \/ (RecheckExpiry /\ ~userLive)
                 THEN passkeys ELSE passkeys + 1
  /\ hold' = [hold EXCEPT ![client] = 0]
  /\ UNCHANGED <<userCode, userLive, nextCode>>

\* Enrollment can sit still. This keeps a finished setup from looking stuck.
Wait == UNCHANGED vars

Next ==
  \/ ProvisionOwner
  \/ ExpireSetupCode
  \/ \E client \in Clients : CanEnrollOwner(client)
  \/ \E client \in Clients : InsertPasskey(client)
  \/ Wait

Spec == Init /\ [][Next]_vars

\* A second row is past the bug we are looking for.
PasskeyBound == passkeys <= 2

\* Two first enrollments never both leave a passkey. Harm: two authenticators
\* could sign in as the Owner.
AtMostOnePasskey == passkeys <= 1

\* Every successful registration uses the live code at the final check.
NoStaleRegistration ==
  [][
    passkeys' > passkeys =>
      userLive /\ \E client \in Clients : hold[client] = userCode /\ hold'[client] = 0
  ]_vars

\* provisionOwner does not replace a code that is still live.
\* Harm: the code the Owner is holding would stop matching.
LiveCodeStays ==
  [][userCode' # userCode => userCode = 0 \/ ~userLive]_vars

\* provisionOwner does not replace the code once a passkey exists.
\* Harm: provisioning would mint a new setup code for an Owner who already enrolled.
PasskeyBlocksRotation ==
  [][userCode' # userCode => passkeys = 0]_vars

\* canEnrollOwner does not start another registration after a passkey exists.
\* Harm: the enrollment endpoints would open again for an enrolled Owner.
NoGrantAfterPasskey ==
  [][
    (\E client \in Clients : hold[client] = 0 /\ hold'[client] # 0)
    => passkeys = 0
  ]_vars

\* canEnrollOwner does not accept an expired code.
\* Harm: a code the Owner already let lapse would still open enrollment.
NoGrantWhenExpired ==
  [][
    (\E client \in Clients : hold[client] = 0 /\ hold'[client] # 0)
    => userLive
  ]_vars

=============================================================================
