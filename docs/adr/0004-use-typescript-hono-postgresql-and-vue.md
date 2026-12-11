---
status: accepted
---

# Use TypeScript, Hono, PostgreSQL, and Vue

Use TypeScript on Node.js 26 LTS with Hono for the backend and Vue 3 with TypeScript, Nuxt, Tailwind CSS, and Nuxt UI for the browser.
The Owner chose PostgreSQL for the hosted database.
This gives the app a single server runtime, shared command logic for the browser and Agents, and a standard database that can move with the app if the Owner self-hosts.

## Server and browser

Hono serves the OpenAPI-described HTTPS/JSON endpoints, the browser's Server-Sent Events stream, and the built Vue app from the same origin.
Use the official MCP TypeScript SDK v2 for Streamable HTTP, with Hono's integration passing standard HTTP requests directly to the SDK.
Both the browser API and MCP tools call the same backend write logic. [Hono MCP integration](https://ts.sdk.modelcontextprotocol.io/v2/serving/hono) · [Hono streaming](https://hono.dev/docs/helpers/streaming) · [Hono OpenAPI support](https://hono.dev/examples/zod-openapi)

Use the current HTML app as the reference for the general layout, German UI, and click paths.
Build reusable Vue components and use Nuxt UI controls and icons with Tailwind for the new styling. [Nuxt UI setup](https://ui.nuxt.com/docs/getting-started/installation/nuxt)
Generate the client-side app as static assets served by Hono on the API's origin. [Nuxt static deployment](https://nuxt.com/docs/4.x/getting-started/deployment#static-hosting)
The web and future iPhone and Mac apps use the same OpenAPI-described contract. [Sync ProductivityPad through one authoritative backend](0002-sync-through-the-backend.md)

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

Decided in [Which tech stack: runtime, backend framework, database and frontend framework?](https://github.com/jnsklck/task-management-system/issues/12).
The frontend choice was refined in [How will the Vue rebuild preserve the existing UI and click paths?](https://github.com/jnsklck/task-management-system/issues/28#issuecomment-7623508219).
