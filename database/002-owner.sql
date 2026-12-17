-- Better Auth's PostgreSQL models. Only the private provisioning command can insert the Owner.
CREATE TABLE public."user" (
  id text PRIMARY KEY CHECK (id = 'owner'),
  name text NOT NULL,
  enrollment_hash bytea,
  enrollment_expires_at timestamptz,
  email text NOT NULL UNIQUE,
  "emailVerified" boolean NOT NULL DEFAULT false,
  image text,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.session (
  id text PRIMARY KEY,
  token text NOT NULL UNIQUE,
  "expiresAt" timestamptz NOT NULL,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now(),
  "ipAddress" text,
  "userAgent" text,
  "userId" text NOT NULL REFERENCES public."user" ON DELETE CASCADE
);
CREATE INDEX ON public.session ("userId");

CREATE TABLE public.account (
  id text PRIMARY KEY,
  "accountId" text NOT NULL,
  "providerId" text NOT NULL,
  "userId" text NOT NULL REFERENCES public."user" ON DELETE CASCADE,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  scope text,
  password text,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.account ("userId");

CREATE TABLE public.verification (
  id text PRIMARY KEY,
  identifier text NOT NULL,
  value text NOT NULL,
  "expiresAt" timestamptz NOT NULL,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.verification (identifier);

CREATE TABLE public.passkey (
  id text PRIMARY KEY,
  name text,
  "publicKey" text NOT NULL,
  -- Two simultaneous first enrollments must never both succeed.
  "userId" text NOT NULL UNIQUE REFERENCES public."user" ON DELETE CASCADE,
  "credentialID" text NOT NULL UNIQUE,
  counter bigint NOT NULL,
  "deviceType" text NOT NULL,
  "backedUp" boolean NOT NULL,
  transports text,
  "createdAt" timestamptz,
  aaguid text
);

GRANT SELECT, INSERT, UPDATE (counter) ON public.passkey TO pad;
GRANT SELECT ON public."user", public.account TO pad;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.session, public.verification TO pad;

UPDATE public.schema_state SET version = 2;
