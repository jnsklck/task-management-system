# ProductivityPad

The privately provisioned Owner signs in with a passkey to open the German Inbox.
The Inbox remains empty until Action capture lands.

## Verify from a clean checkout

Use the Node 26 version in `.nvmrc`, npm, Docker with Compose, OpenSSL and curl.
Start Docker, leave local port 43139 free (or set `TEST_PORT`) and run the same checks as GitHub Actions.

```sh
npm ci
npm run typecheck
npx playwright install --only-shell chromium
npm test
```

On Linux add `--with-deps` to the browser installation command.
The suite builds the application image, generates a temporary certificate and serves HTTPS on loopback.
It creates its own PostgreSQL 18 instance on an internal network without publishing a database port.
Playwright starts with readiness checks and leaves a migrated fixture for Chromium.
The Owner test uses a virtual authenticator, exercises the private command and public endpoints, and ages the synthetic session to check renewal and expiry.
Run `npm test -- tests/owner.spec.ts` for this flow and its readiness prerequisites.
All credentials in `tests/` belong to this disposable fixture.
The script removes the containers, database volume, certificate and test image tag on exit.

## Run the image

Build from a known commit of `main` and record that SHA alongside the deployment settings.

```sh
docker build -t "productivitypad:$(git rev-parse HEAD)" .
```

Use one app instance and a dedicated private PostgreSQL database.
On Railway use Amsterdam (`europe-west4-drams3a`), disable the database TCP proxy, enable Wait for CI on `main` and terminate HTTPS at the app's public domain.
Use service variables at runtime and keep database URLs out of build arguments, source control and logs.

| Process | Runtime settings | Command |
| --- | --- | --- |
| Pre-deploy | `MIGRATION_DATABASE_URL` using the database owner | `node database/migrate.ts` |
| App | `PORT`, `NUXT_ORIGIN` (stable HTTPS origin without a trailing slash), `BETTER_AUTH_SECRET`, `DATABASE_URL` using the `pad` role | `node index.mjs` (image default) |

Provision separate login roles for the migration owner and the unprivileged app role named `pad`.
Use standard `postgresql://` URLs to the same database over the private network.
The migration initializes a fresh schema transactionally, grants the app read access to its readiness state and can be repeated on a compatible database.
It can also upgrade the version 1 foundation when its only table is the readiness marker.
It refuses to initialize an unknown populated schema or upgrade version 1 over application data.
A failed pre-deploy command must block rollout.
Existing data migrations require the [backup and maintenance protocol](docs/adr/0005-pause-writes-for-postgresql-migrations.md) before production use.

Set the health path to `GET /api/ready`.
Expect HTTP 200 with `{"status":"ready"}` when the schema matches and HTTP 503 with `{"status":"unavailable"}` during maintenance or loss of readiness.
Check `/api/openapi.json` and the German sign-in screen on the same origin.
For each deployment compare the platform's deployed SHA with the tested commit.

## Enroll the Owner

Set a persistent, randomly generated `BETTER_AUTH_SECRET` (for example from `openssl rand -hex 32`) in the app's private runtime variables.
Use the final Owner-controlled HTTPS domain from the first enrollment and preserve its Host header at the proxy.
WebAuthn uses that hostname as its relying party ID.
The proxy must also replace any client-supplied `X-Real-IP` header with the client's address, because sign-in rate limits count requests per address.
Confirm this on the deployed origin: more than 100 quick requests to `/api/auth/passkey/generate-authenticate-options`, each with a different forged `X-Real-IP`, must end in HTTP 429.
Meanwhile the same request from another network must still return HTTP 200.

1. After migration, open a private interactive shell in the image with the migration role's `MIGRATION_DATABASE_URL`.
   Run `node database/provision-owner.ts` once.
   Keep the printed setup code out of logs, CI and shell history.
2. Open the configured origin, select **Erste Einrichtung**, paste the code into **Einrichtungscode** and select **Passkey erstellen**.
   Confirm on a device that supports discoverable passkeys and user verification.
   The authenticator retains the private key.
3. Check that **Eingang** opens, use **Abmelden**, then select **Mit Passkey anmelden** to sign in again.

Only a hash of the setup code is stored.
The code expires after ten minutes and stops working as soon as the first passkey is registered.
If an unused code expires, repeat the private command for the same Owner.
It cannot create a second Owner or replace a registered credential.
[Backup passkey enrollment and lost-device recovery](https://github.com/jnsklck/task-management-system/issues/41) are separate launch prerequisites.
That migration must replace the one-passkey-per-Owner constraint with an authenticated backup enrollment path while preserving single-use setup.

The browser holds a secure HTTP-only cookie.
Authenticated API access renews the PostgreSQL session and cookie for 90 days.
`GET /api/owner` returns the Owner ID and expiration while signed in and HTTP 401 otherwise.
