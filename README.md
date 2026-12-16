# ProductivityPad

This first slice serves the client-rendered German Inbox shell and a status-only API.
The Inbox is an empty shell until Owner access and Action capture land.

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
| App | `PORT`, `NUXT_ORIGIN` (public HTTPS origin), `DATABASE_URL` using the `pad` role | `node index.mjs` (image default) |

Provision separate login roles for the migration owner and the unprivileged app role named `pad`.
Use standard `postgresql://` URLs to the same database over the private network.
The migration initializes a fresh schema transactionally, grants the app read access to its readiness state and can be repeated on a compatible database.
If the public schema already contains relations but has no compatible schema marker, initialization fails without changing it.
A failed pre-deploy command must block rollout.
Existing data migrations require the [backup and maintenance protocol](docs/adr/0005-pause-writes-for-postgresql-migrations.md) before production use.

Set the health path to `GET /api/ready`.
Expect HTTP 200 with `{"status":"ready"}` when the schema matches and HTTP 503 with `{"status":"unavailable"}` during maintenance or loss of readiness.
Check `/api/openapi.json` and the German shell on the same origin.
For each deployment compare the platform's deployed SHA with the tested commit.
