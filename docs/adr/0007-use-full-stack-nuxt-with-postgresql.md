---
status: accepted
---

# Run the Vue app and HTTP backend together in Nuxt

Use TypeScript on Node.js 26 LTS with Nuxt for both the browser app and the server.
Vue 3 renders the interface, and [Nuxt's Nitro server uses H3](https://nuxt.com/docs/4.x/guide/concepts/server-engine) to handle HTTP.
This keeps one application build and one routing system while preserving a standard HTTPS API for the browser and future native apps.

## Request handling

- Serve the German, client-rendered Vue app from the API origin.
  Keep the existing HTML app as the reference for layout and click paths, with reusable Vue components, Tailwind CSS and [Nuxt UI](https://ui.nuxt.com/docs/getting-started/installation/nuxt).
  Use `ssr: false` for the interface and deploy the [Nuxt Node server build](https://nuxt.com/docs/4.x/getting-started/deployment) so server routes remain available.
- Use [Nuxt server routes](https://nuxt.com/docs/4.x/directory-structure/server) for the OpenAPI-described HTTPS/JSON API under `/api` and the browser's Server-Sent Events stream.
  A notification prompts the browser to [fetch committed changes since its cursor](0002-sync-through-the-backend.md).
- Mount [Better Auth](0008-use-passkeys-and-oauth-for-agent-access.md) in Nitro and expose its discovery metadata on the same origin.
  Route `/mcp` to the [official MCP TypeScript SDK v2 web handler](https://ts.sdk.modelcontextprotocol.io/v2/serving/web-standard) over Streamable HTTP.
  Preserve authorization challenges and streaming responses, and validate the expected host and allowed browser origins.
- Keep permissions, queries and commands in framework-independent TypeScript modules.
  The API and MCP tools pass the authenticated caller to the same functions, including conflict detection, retry handling and [Change recording](0003-owner-only-change-history-and-undo.md).

## Considered options

This supersedes [Use TypeScript, Hono, PostgreSQL, and Vue](https://github.com/jnsklck/task-management-system/pull/27).
The earlier design served a static Nuxt build from Hono, which kept HTTP routing independent of the frontend framework.
Nuxt already supplies the routes, [streaming](https://nuxt.com/docs/4.x/directory-structure/server#sending-streams) and middleware we need, so we accept coupling the HTTP layer to Nuxt to avoid maintaining a second framework.
Both approaches use one app container.

## PostgreSQL on Railway

Deploy the app container and one PostgreSQL node as two services in the same Railway project environment in Amsterdam.
The app connects over Railway's private network using a standard PostgreSQL connection URL, and the database port stays private. [Railway PostgreSQL](https://docs.railway.com/databases/postgresql) · [Private networking](https://docs.railway.com/networking/private-networking)

SQLite would have fit the current workload in one service.
The Owner prefers PostgreSQL, and the separate database service keeps its lifecycle independent of app redeploys.
Railway Hobby's $5 monthly charge includes $5 of metered usage across both services, with additional usage billed above that allowance.
The hosting estimate included PostgreSQL and put the two services within budget, subject to measured usage. [Railway Hobby pricing](https://docs.railway.com/pricing/plans#included-usage) · [Hosting decision](https://github.com/jnsklck/task-management-system/issues/9#issuecomment-7394180773)

Keep the data update and its attributed Change in one PostgreSQL transaction.
The sync cursor must advance in commit order, since sequence IDs allocated by concurrent transactions can become visible in a different order. [Sync decision](0002-sync-through-the-backend.md) · [PostgreSQL sequence semantics](https://www.postgresql.org/docs/current/functions-sequence.html)
Use the PostgreSQL deployment as the source for the separate daily S3 backup workflow. [How do we create and test-restore the daily off-platform backup?](https://github.com/jnsklck/task-management-system/issues/26)

The [deployment and migration rules](0005-pause-writes-for-postgresql-migrations.md) still apply to the Nuxt service.

[Which tech stack: runtime, backend framework, database and frontend framework?](https://github.com/jnsklck/task-management-system/issues/12) and [How will the Vue rebuild preserve the existing UI and click paths?](https://github.com/jnsklck/task-management-system/issues/28)
