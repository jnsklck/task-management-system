# Hosting options: inexpensive managed platforms vs an upgraded home server

Research for [ticket #5](https://github.com/jnsklck/task-management-system/issues/5) on the map [#2](https://github.com/jnsklck/task-management-system/issues/2).
All prices and limits were read on 2026-12-03 from the provider's own pages, linked in [Sources](#sources).
Prices change often, so recheck them before committing.
USD prices are as listed by the provider; whether VAT is added for a German consumer was not checked.
"Estimate" marks a number I calculated from listed rates and an assumed workload, not a number the provider states.

## Answer

The workload is tiny (one Owner, a few thousand records), so cost is driven by one thing: whether the platform bills for time an instance stays awake.
Live push keeps a WebSocket or SSE connection open whenever the Owner has ProductivityPad open, and request-billed serverless platforms count that whole time as active.
Flat-priced small machines (a micro VM, a VPS, a home server) and Cloudflare's hibernating WebSockets avoid that cost.

Shortlist for the Owner to decide from:

| # | Option | Monthly cost | Main trade-off |
|---|---|---|---|
| 1 | **Fly.io, Frankfurt**: one always-on Machine with SQLite on a volume | $0 inside the Free plan's $5 monthly allowance (usage about $2.70 to $4.40, estimate); about $6.50 to $8.30 if Fly Managed Postgres Developer is added instead of SQLite | Any language (Docker image), no cold start, low lock-in. The data sits on one volume on one host, so the daily snapshots need an off-platform copy (Litestream); billed in USD, and going over $5 bills the whole month. |
| 2 | **Cloudflare Workers + Durable Objects (SQLite) or D1, EU jurisdiction** | $0 on Workers Free; $5 on Workers Paid (recommended) | Cheapest and fastest: no container cold starts, hibernating WebSockets, built-in point-in-time restore (D1: 7 days free, 30 days paid; Durable Objects: 30 days). It fixes the stack to JavaScript or TypeScript (Python Workers and Rust or other Wasm languages also run) on Cloudflare's own runtime and storage APIs, so lock-in is the highest of all options. |
| 3 | **Small German VPS** (IONOS VPS S+, or Hetzner CPX02) | IONOS: €5.00 incl. VAT plus €10 setup; Hetzner: €7.72 incl. VAT plus about €1.54 for daily backups (estimate) | Any stack, no lock-in, EU company and EU data centre, no home network exposed. The Owner administers the operating system, which is most of the self-hosting effort without the hardware. Hetzner's pages showed every shared plan as "currently unavailable" on the day of reading. |
| 4 | **Home server + Cloudflare Tunnel** | About €1 to €8 running cost (electricity €0 to €4, domain about €1, off-site backup €0 to €3.20), plus any hardware upgrade | Full control, data at home, any stack. Uptime depends on home power and internet, maintenance is the highest, and Cloudflare terminates TLS (it sees the traffic). |

How to choose:
- If the stack should stay open, option 1 is the managed default: it runs whatever the stack decision picks, costs nothing or a few dollars, and moves to a VPS or home server later without code changes.
- If the stack decision lands on TypeScript anyway, option 2 is the cheapest and has the best live-push and backup story, at the price of being tied to Cloudflare.
- Options 3 and 4 make sense only if the Owner wants to administer a Linux server; between them, the VPS trades a few euros for not depending on home power and internet.

Not shortlisted, with the reason:
- **Railway** (Amsterdam): Hobby is $5 with $5 usage included, so app plus Postgres likely lands at $5 to $6 (estimate).
  It is a viable alternative to Fly.io, but its docs do not say which plans get volume backups, and Railway's support forum says they need Pro at $20 (not verified).
- **Render** (Frankfurt): $7 web service plus $6 Postgres is $13 per month with 3-day point-in-time recovery; simple, but above "a few euros".
  Its free tier sleeps after 15 minutes and takes about a minute to wake, and free Postgres expires after 30 days.
- **Koyeb**: the cheapest paid plan is $29 per month plus compute; the free instance sleeps after an hour without traffic, and free Postgres is labelled "Free 5h" of compute.
- **Google Cloud Run, Scaleway Serverless Containers, Vercel**: request-billed or duration-capped serverless with no persistent disk, so the database must live elsewhere and live push either keeps an instance billed as active or is cut off after a fixed time.
- **Supabase** as the whole backend: the free plan has no automatic backups, and Pro costs $25.

## What the workload asks of a host

- **Public HTTPS at all times.** ChatGPT Dot and other Agents reach the MCP server from the internet.
  OpenAI's deployment guide asks for "a stable, publicly reachable HTTPS endpoint" and leaves the platform open: "serverless, container, edge, or traditional application infrastructure" ([openai-deploy]).
- **The MCP transport is plain HTTP.** Streamable HTTP uses one endpoint for POST and GET; the server answers each request with either JSON or an SSE stream, and session IDs are optional ([mcp-transports]).
  Any platform that serves HTTP can host it; a server that keeps session state in memory needs a single instance or sticky routing.
- **Fast first answer.** Cold starts matter twice: the app container waking, and the database waking.
  Both are listed per option below.
- **Live push.** A browser tab holds a WebSocket or SSE connection for as long as it is open.
  Proxies with read timeouts need heartbeat messages, and platforms with a maximum request duration force reconnects.
- **Data volume.** A few thousand records is a few megabytes, so every free storage tier is large enough; the questions are backups and wake-up time, not size.

## Comparison table: managed platforms

| Platform | Free tier | Realistic monthly cost | Cold start | EU region | Backups | WebSocket / SSE | Stack constraint and lock-in |
|---|---|---|---|---|---|---|---|
| **Fly.io** ([fly-pricing], [fly-free]) | Free plan: $5 usage per month once a card is added ($1 one-time without a card), up to 3 Machines; over $5 the whole month is billed at standard rates | Machine `shared-cpu-1x` 256 MB: $2.19 in the cheapest regions, about $2.53 in Frankfurt (estimate from the listed 1 GB prices, $6.70 vs $7.73); 512 MB about $4.26 in Frankfurt (estimate); volume $0.15 per GB; shared IPv4 free | None if autostop is off; otherwise "about 2 seconds or more" from stopped, "a few hundred milliseconds" from suspended ([fly-autostop]) | Frankfurt (`fra`), Amsterdam (`ams`), Paris (`cdg`), Stockholm (`arn`); Managed Postgres in `fra` and `ams` ([fly-regions]) | Volume snapshots daily, kept 5 days by default (1 to 60 configurable), first 10 GB free ([fly-snapshots]) | WebSockets supported, no idle timeout; closed with code 1012 on proxy restarts and deploys ([fly-ws]); SSE not documented | Any language (OCI image). Low lock-in: Docker plus SQLite or Postgres. |
| **Cloudflare Workers + Durable Objects / D1** ([cf-workers-pricing]) | Workers Free: 100,000 requests per day, 10 ms CPU per request; Durable Objects (SQLite only) 100,000 requests per day; D1 5 GB | $0 on Free; $5 minimum on Workers Paid (10 M requests and 30 M CPU ms included) | Isolates; Cloudflare says the model "eliminates the cold starts of the virtual machine model" ([cf-how-workers]) | Durable Objects and D1 can be pinned to the `eu` jurisdiction at creation ([cf-do-location], [cf-d1-location]); Worker code runs at the edge | D1 Time Travel: any minute in the last 7 days (Free) or 30 days (Paid), no extra cost ([cf-d1-timetravel]); Durable Object SQLite point-in-time restore over 30 days ([cf-do-sqlite]) | WebSockets via Durable Objects; objects that hibernate between messages are not billed for duration, and incoming messages bill at 20:1 ([cf-workers-pricing]) | JavaScript, TypeScript, Python Workers, Rust, or other languages via Wasm ([cf-languages]); not a full OS process; 128 MB per isolate ([cf-limits]). High lock-in: Durable Objects, D1 and the Workers runtime are Cloudflare-specific. Cloudflare's Agents SDK ships remote MCP server templates over Streamable HTTP ([cf-mcp]). |
| **Railway** ([railway-pricing], [railway-plans], [railway-free]) | Free: $5 usage per month, but services sleep, no region choice, no custom domain | Hobby $5 including $5 usage; RAM $10 per GB-month, CPU $20 per vCPU-month, volume $0.15 per GB-month; app plus Postgres about $5 to $6 (estimate) | Hobby runs always-on; Free and opt-in "serverless" sleep after 5 to 10 minutes and the first request may return 502 ([railway-sleep]) | Amsterdam (`europe-west4-drams3a`) is the only EU region ([railway-regions]) | Scheduled daily volume backups kept 6 days ([railway-backups]); plan availability not in docs (see "Could not verify") | Not checked in Railway's docs | Any language (Docker or buildpacks). Low lock-in. |
| **Render** ([render-pricing], [render-free]) | Free web service sleeps after 15 minutes, wake "takes about one minute"; free Postgres expires after 30 days, no backups | Web service 0.5 CPU / 512 MB $7 plus Postgres 256 MB $6 = $13; Hobby workspace $0 | None on paid instances | Frankfurt ([render-regions]) | Paid Postgres: point-in-time recovery 3 days on Hobby, 7 days on Pro; logical exports kept 7 days ([render-backups]) | Inbound WebSockets supported ([render-ws]) | Any language (native runtimes or Docker). Low lock-in. |
| **Koyeb** ([koyeb-pricing], [koyeb-instances]) | One free instance (512 MB, 0.1 vCPU, Frankfurt allowed) that scales to zero after 1 hour without traffic, no volumes; free Postgres "5h" compute | Pro plan $29 per month plus compute | Wake time not stated | Frankfurt | Not stated | Not checked | Any language. Too expensive above the free tier. |
| **Google Cloud Run** ([gcr-pricing], [gcr-ws]) | 180,000 vCPU-seconds, 360,000 GiB-seconds and 2 M requests per month (request-based billing) | Listed rate $0.000024 per vCPU-second active; an open WebSocket keeps the instance active. 1 vCPU / 512 MiB with a browser connected 10 hours a day is about $22 (estimate); database extra | Scale-to-zero cold start (not quantified by Google); min instances avoid it at an idle rate of $0.0000025 per vCPU-second | EU regions are listed, for example Warsaw (`europe-central2`); prices vary by region and the rates above are the default table | Depends on the external database | WebSockets supported, request timeout up to 60 minutes ([gcr-ws]) | Any language (container). Medium lock-in through Google Cloud setup; needs an external database. |
| **Scaleway Serverless Containers** ([scw-faq]) | 400,000 GB-seconds and 200,000 vCPU-seconds per month | Rates from Scaleway's docs example: €0.0000100 per vCPU-second, €0.0000020 per GB-second. Always-on (min-scale 1) at 100 mvCPU / 128 MB about €0.60; at 250 mvCPU / 512 MB about €6.30 (estimates) | Cold start unless min-scale is 1 | EU provider; regions not verified | Container is stateless; Serverless SQL Database includes 7 days of backups in its storage price ([scw-sql-faq]) | WebSockets supported | Any language (container). No persistent disk: the database must be Scaleway's Serverless SQL Database (wakes in "a few seconds" from idle) or external. Database prices not verified. |
| **Vercel** ([vercel-hobby], [vercel-limits], [vercel-ws]) | Hobby free: 4 active CPU-hours, 360 GB-hours memory, 1 M invocations | $0 on Hobby; database extra | Serverless functions | Region selectable (default `iad1`) | Depends on the external database | Functions run at most 300 s on Hobby, so SSE must reconnect at least every 5 minutes; WebSockets are in public beta | Node.js, Bun, Python and others; no own database (Marketplace partners). Medium lock-in. |

## Comparison table: rented VPS (managed hardware, self-administered software)

| VPS | Spec | Monthly cost | Backups | Notes |
|---|---|---|---|---|
| **IONOS VPS S+** ([ionos-vps]) | 1 vCore, 2 GB RAM, 60 GB NVMe | €5.00 incl. VAT, €10 one-time setup, cancellable monthly | Not listed; add your own (restic or Litestream) | Data centre choice includes the EU. |
| **Hetzner CPX02** ([hetzner-regular]) | 1 vCPU (AMD), 1 GB RAM, 20 GB NVMe, 20 TB traffic, IPv4 included | €6.49 excl. VAT in Falkenstein or Nuremberg (€7.72 incl. 19% VAT); €5.49 excl. VAT in Helsinki | Daily, 7 slots ([hetzner-backups]); priced "starting at €1.0980" excl. VAT, which equals 20% of the cheapest server (Hetzner's docs do not state the percentage) | All shared plans showed "This product is currently unavailable" on 2026-12-03. The cheaper CX23 (2 vCPU, 4 GB, €5.99 excl. VAT) also showed as not orderable ([hetzner-cost-optimized]). |
| **netcup VPS 500 G12.5** ([netcup-vps]) | 2 vCore, 4 GB RAM, 64 GB SSD | €9.50 incl. VAT on a 12-month term | Not checked | Nuremberg or Vienna. |

## Comparison table: databases

The database choice and the host choice interact: SQLite needs a persistent disk next to the app, while serverless hosts need a network database that itself may sleep.

| Database | Free tier | Cheapest paid | Wake-up | EU region | Backups |
|---|---|---|---|---|---|
| **SQLite file on the app's disk + Litestream** ([litestream], [r2-pricing]) | Litestream is open source (Apache-2.0, release v0.5.19 on 2026-12-02); Cloudflare R2 stores 10 GB-month free | R2 $0.015 per GB-month beyond that, no egress fees | None (in-process) | Wherever the host is | Continuous replication to S3-compatible storage; plus the host's own disk snapshots |
| **Fly Managed Postgres Developer** ([fly-mpg-dev]) | Counts against the Fly Free plan's $5 | $4 for 30 days, storage included, up to 5 GB, 20 connections | Pauses after 15 minutes with no client connection; waking "usually takes about 15 seconds, and can take up to 25" | `fra`, `ams` | One full backup a day, kept 1 day; restore from backup only |
| **Render Postgres** ([render-pricing], [render-backups]) | Expires after 30 days, no backups | $6 (256 MB) | None | Frankfurt | Point-in-time recovery 3 days (Hobby workspace) |
| **Neon** ([neon-pricing], [neon-regions]) | 1 GB per project, 100 CU-hours per project per month, scale to zero after 5 minutes (cannot be turned off on Free) | Launch: $0.106 per CU-hour, $0.35 per GB-month, no minimum; always-on at 0.25 CU would be about $19 (estimate) | Resumes "typically within a few hundred milliseconds" | Frankfurt (`aws-eu-central-1`) | Free: 6-hour restore window, so a daily dump must be added; Launch: up to 7 days |
| **Supabase** ([supabase-pricing], [supabase-backups]) | 500 MB, pauses after 1 week of inactivity, Realtime 200 concurrent connections and 2 M messages | Pro from $25 | Paused projects must be restored | Not checked | Free: none, Supabase recommends regular `db dump` exports; Pro: 7 days of daily backups |
| **Turso** ([turso-pricing], [turso-locations]) | 5 GB, point-in-time restore 1 day | Developer $4.99, point-in-time restore 10 days | Not checked | Ireland (`aws-eu-west-1`) appears in the locations API example | As listed |
| **Cloudflare D1** ([cf-workers-pricing], [cf-d1-timetravel]) | 5 GB, 5 M rows read and 100,000 rows written per day | Included in Workers Paid ($5) | None noted | `eu` jurisdiction | Time Travel 7 days (Free), 30 days (Paid) |

## Where a platform constrains the stack

- **Cloudflare Workers** dictate the runtime (JavaScript, TypeScript, Python Workers, Rust or other Wasm), a 128 MB isolate, 10 ms CPU per request on Free, and Cloudflare-specific storage (Durable Objects, D1).
  Waiting on I/O does not count as CPU time ([cf-limits]).
- **Serverless containers** (Cloud Run, Scaleway) take any language but have no persistent disk, so SQLite is out unless it is a remote SQLite service.
  Stateful MCP sessions or in-memory live-push fan-out break when requests land on different instances; Google calls its session affinity "best effort" ([gcr-ws]).
- **Vercel** functions cap request duration (300 s on Hobby), which shapes how live push is built.
- **Fly.io, Railway, Render, a VPS and a home server** run a normal long-lived process from a container image, so they impose no language or database choice.
- **Fly Managed Postgres Developer** and **Neon Free** both sleep; the app must either hold a connection open (Fly says the Developer cluster then stays awake ([fly-pricing])) or tolerate the wake-up.

## Self-hosting on an upgraded home server

### Hardware

- Any always-on 64-bit machine is enough; the app and its database need well under 1 GB of RAM for this data size (estimate, depends on the stack chosen later).
- Use an SSD (NVMe or SATA), not a microSD card, for the database and the operating system.
  The Raspberry Pi 5 has a PCIe 2.0 x1 interface for an M.2 adapter and needs a 5 V / 5 A USB-C supply ([rpi5]).
- Hardware prices are currently driven up by memory prices: the 16 GB Raspberry Pi 5 lists at $305 ([rpi5]); a small-RAM board or an existing mini PC is plenty.
- Connect by Ethernet, not Wi-Fi.
- A small UPS covers short power cuts and protects the SSD from sudden power loss (optional).
- Electricity, at the 2026 German household average of 37.3 ct/kWh ([bdew]): 5 W around the clock is about €1.36 per month, 10 W about €2.72, 15 W about €4.08 (estimates; the draw of the actual machine was not measured).
  If the home server already runs 24/7, the extra cost is close to zero.

### Operating system

- Debian 13 "trixie" is the current stable release; regular security support runs to 2028-08-09 and LTS to 2030-06-30 ([debian]).
- Turn on `unattended-upgrades` for automatic security updates ([debian-unattended]).
- Run the app and database as containers (Docker or Podman with Compose) or systemd services, so the same image can move to a VPS or Fly.io unchanged.
- Close all inbound ports on the host firewall when using a tunnel.

### Exposing it safely

| Method | Cost | How it works | Fit |
|---|---|---|---|
| **Cloudflare Tunnel** (recommended) ([cf-tunnel], [cf-tunnel-faq], [cf-tunnel-start]) | "Available on all plans"; needs a domain on Cloudflare | The `cloudflared` daemon opens outbound-only connections; no inbound port, no public IP needed | Full WebSocket support. Cloudflare's proxy read timeout is 125 s ([cf-timeouts]), so SSE streams need a heartbeat more often than that. Cloudflare terminates TLS and sees the traffic. |
| **Tailscale Funnel** ([ts-funnel]) | "Available for all plans" | Public traffic reaches the device through Tailscale's relay; TLS ends on your device, the relay "cannot decrypt" it | In beta; only `*.ts.net` names, ports 443, 8443 and 10000, and "non-configurable bandwidth limits". |
| **Port forwarding + Caddy** ([caddy-https], [fritz-dslite]) | Domain only | Router forwards 80/443; Caddy gets and renews Let's Encrypt certificates automatically | Fails for IPv4 on DS-Lite lines, which many German residential connections use: the router "does not receive a public IPv4 address". Exposes the home IP and router. Not recommended. |
| **OpenAI Secure MCP Tunnel** ([openai-smt]) | Not stated | `tunnel-client` long-polls OpenAI and forwards MCP requests to the private server | Only ChatGPT, Codex and the Responses API can use it, for private use, 600 requests per minute. The browser and other Agents still need one of the methods above. |

### TLS

- With Cloudflare Tunnel, the public certificate is served at Cloudflare's edge and the origin needs none.
- With port forwarding, Caddy obtains and renews certificates by itself; it needs ports 80 and 443 reachable, or the DNS challenge with API credentials for the DNS provider ([caddy-https]).
- With Tailscale Funnel, certificates are provisioned for the `ts.net` name; repeated requests can hit Let's Encrypt rate limits with waits of up to 34 hours ([ts-funnel]).

### Uptime

- There is no SLA: home power cuts, router reboots, ISP outages and maintenance all take the MCP server and the web app offline together.
- While it is down, Agent calls fail; there is no queue unless one is built.
- Add an external monitor, for example UptimeRobot's free plan (50 monitors, 5-minute interval) ([uptimerobot]).

### Backups

- Keep at least one copy off the premises; a backup on the same machine or in the same flat does not survive theft, fire or a failed disk.
- SQLite: Litestream streams changes continuously to S3-compatible storage ([litestream]), such as Cloudflare R2 (10 GB-month free) ([r2-pricing]).
- Postgres: a nightly `pg_dump` pushed with restic or Borg.
- Hetzner Storage Box BX11: 1 TB for €3.20 per month excl. VAT, in Germany or Finland, with SFTP, BorgBackup, restic and rsync, plus automated snapshots ([hetzner-storagebox]).
- Test a restore regularly; an untested backup is not a backup.

### Maintenance effort

- Routine: security updates (automatic), container image updates, checking monitor and backup alerts; roughly an hour a month (estimate).
- Occasional: a Debian major upgrade about every two years, renewing the domain, replacing a failed SSD or power supply.
- Incidents happen when the Owner is away from home and are fixed only when someone can reach the machine.
- A rented VPS (option 3) removes the hardware, power and home-network items but keeps the operating-system work.

## Could not verify

- Fly.io's exact Frankfurt prices for 256 MB and 512 MB Machines: the regional price table is rendered by a script; the figures above are scaled from the listed Frankfurt 1 GB price.
- Whether Railway's volume backups are available on Hobby: its docs are silent; forum answers say Pro only.
- Whether Railway documents inbound WebSockets: not checked.
- Scaleway's current prices and regions: the pricing pages refused automated access (HTTP 403); the rates used come from the example in Scaleway's own docs, which calls itself illustrative.
- Scaleway Serverless SQL Database prices: not found.
- What Koyeb's free Postgres label "Free 5h" means exactly (presumably 5 compute hours per month).
- Hetzner availability: every shared plan showed "currently unavailable" on the day of reading; this may be a temporary stock state.
- Whether Fly.io, Cloudflare Workers and Render handle SSE without buffering: their docs cover WebSockets only.
- Whether VAT is added to USD-priced providers for a German consumer.
- Power draw of the Owner's actual home server, and the price of a domain (roughly €1 per month, not checked against a registrar).
- How long ChatGPT or other Agents wait for an MCP response before timing out: OpenAI gives no number ([openai-deploy]).
- Whether OpenAI's Secure MCP Tunnel costs anything.

## Sources

All read on 2026-12-03.

- `fly-pricing`: Fly.io resource pricing, <https://docs.fly.io/about/pricing>
- `fly-free`: Fly.io Free plan, <https://docs.fly.io/about/free-plan>
- `fly-autostop`: Fly.io autostop and autostart, <https://docs.fly.io/launch/autostop-autostart>
- `fly-regions`: Fly.io regions, <https://docs.fly.io/reference/regions>
- `fly-snapshots`: Fly Volume snapshots, <https://docs.fly.io/volumes/snapshots>
- `fly-ws`: Fly.io WebSockets, <https://docs.fly.io/networking/websockets>
- `fly-mpg-dev`: Fly Managed Postgres Developer plan, <https://docs.fly.io/postgres/developer-plan>
- `cf-workers-pricing`: Cloudflare Workers, Durable Objects and D1 pricing, <https://developers.cloudflare.com/workers/platform/pricing/>
- `cf-limits`: Cloudflare Workers limits, <https://developers.cloudflare.com/workers/platform/limits/>
- `cf-how-workers`: How Workers works, <https://developers.cloudflare.com/workers/reference/how-workers-works/>
- `cf-languages`: Workers languages, <https://developers.cloudflare.com/workers/languages/>
- `cf-do-location`: Durable Objects data location, <https://developers.cloudflare.com/durable-objects/reference/data-location/>
- `cf-d1-location`: D1 data location, <https://developers.cloudflare.com/d1/configuration/data-location/>
- `cf-d1-timetravel`: D1 Time Travel, <https://developers.cloudflare.com/d1/reference/time-travel/>
- `cf-do-sqlite`: Durable Objects SQLite storage API, <https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/>
- `cf-mcp`: Cloudflare remote MCP server guide, <https://developers.cloudflare.com/agents/guides/remote-mcp-server/>
- `cf-tunnel`: Cloudflare Tunnel, <https://developers.cloudflare.com/tunnel/>
- `cf-tunnel-start`: Cloudflare Tunnel get started, <https://developers.cloudflare.com/tunnel/get-started/>
- `cf-tunnel-faq`: Cloudflare Tunnel FAQ, <https://developers.cloudflare.com/cloudflare-one/faq/cloudflare-tunnels-faq/>
- `cf-timeouts`: Cloudflare connection limits, <https://developers.cloudflare.com/fundamentals/reference/connection-limits/>
- `r2-pricing`: Cloudflare R2 pricing, <https://developers.cloudflare.com/r2/pricing/>
- `railway-pricing`: Railway pricing, <https://railway.com/pricing>
- `railway-plans`: Railway pricing plans, <https://docs.railway.com/pricing/plans>
- `railway-free`: Railway Free plan, <https://docs.railway.com/pricing/free-plan>
- `railway-sleep`: Railway app sleeping, <https://docs.railway.com/reference/app-sleeping>
- `railway-regions`: Railway deployment regions, <https://docs.railway.com/reference/deployment-regions>
- `railway-backups`: Railway backups, <https://docs.railway.com/volumes/backups>
- `render-pricing`: Render pricing, <https://render.com/pricing>
- `render-free`: Render free instances, <https://render.com/docs/free>
- `render-regions`: Render regions, <https://render.com/docs/regions>
- `render-backups`: Render Postgres backups, <https://render.com/docs/postgresql-backups>
- `render-ws`: Render WebSockets, <https://render.com/docs/websocket>
- `koyeb-pricing`: Koyeb pricing, <https://www.koyeb.com/pricing>
- `koyeb-instances`: Koyeb instances, <https://www.koyeb.com/docs/reference/instances>
- `gcr-pricing`: Google Cloud Run pricing, <https://cloud.google.com/run/pricing>
- `gcr-ws`: Cloud Run WebSockets, <https://docs.cloud.google.com/run/docs/triggering/websockets>
- `scw-faq`: Scaleway Serverless Containers FAQ (docs source), <https://github.com/scaleway/docs-content/blob/main/pages/serverless-containers/faq.mdx>
- `scw-sql-faq`: Scaleway Serverless SQL Database FAQ (docs source), <https://github.com/scaleway/docs-content/blob/main/pages/serverless-sql-databases/faq.mdx>
- `vercel-hobby`: Vercel Hobby plan, <https://vercel.com/docs/plans/hobby>
- `vercel-limits`: Vercel Functions limits, <https://vercel.com/docs/functions/limitations>
- `vercel-ws`: Vercel WebSockets guide, <https://vercel.com/kb/guide/do-vercel-serverless-functions-support-websocket-connections>
- `neon-pricing`: Neon pricing, <https://neon.com/pricing>
- `neon-regions`: Neon regions, <https://neon.com/docs/introduction/regions>
- `supabase-pricing`: Supabase pricing, <https://supabase.com/pricing>
- `supabase-backups`: Supabase backups, <https://supabase.com/docs/guides/platform/backups>
- `turso-pricing`: Turso pricing, <https://turso.tech/pricing>
- `turso-locations`: Turso locations API, <https://docs.turso.tech/api-reference/locations/list>
- `hetzner-regular`: Hetzner Cloud Regular Performance, <https://www.hetzner.com/cloud/regular-performance>
- `hetzner-cost-optimized`: Hetzner Cloud Cost-Optimized, <https://www.hetzner.com/cloud/cost-optimized>
- `hetzner-backups`: Hetzner Cloud backups and snapshots, <https://docs.hetzner.com/cloud/servers/backups-snapshots/overview/>
- `hetzner-storagebox`: Hetzner Storage Box, <https://www.hetzner.com/storage/storage-box/>
- `ionos-vps`: IONOS VPS, <https://www.ionos.de/server/vps>
- `netcup-vps`: netcup VPS, <https://www.netcup.com/en/server/vps>
- `litestream`: Litestream, <https://litestream.io/> and <https://github.com/benbjohnson/litestream>
- `mcp-transports`: MCP specification 2025-11-25, transports, <https://modelcontextprotocol.io/specification/2025-11-25/basic/transports>
- `openai-deploy`: OpenAI Apps SDK, deploy, <https://developers.openai.com/apps-sdk/deploy>
- `openai-smt`: OpenAI Secure MCP Tunnel, <https://developers.openai.com/api/docs/guides/secure-mcp-tunnels>
- `ts-funnel`: Tailscale Funnel, <https://tailscale.com/kb/1223/funnel>
- `caddy-https`: Caddy automatic HTTPS, <https://caddyserver.com/docs/automatic-https>
- `fritz-dslite`: FRITZ! knowledge base, What is DS-Lite, <https://uk.fritz.com/service/knowledge-base/dok/FRITZ-Box-7590/1611_What-is-DS-Lite-and-how-does-it-work/>
- `debian`: Debian releases, <https://www.debian.org/releases/>
- `debian-unattended`: Debian wiki, UnattendedUpgrades, <https://wiki.debian.org/UnattendedUpgrades>
- `rpi5`: Raspberry Pi 5, <https://www.raspberrypi.com/products/raspberry-pi-5/>
- `bdew`: BDEW-Strompreisanalyse Herbst 2026, <https://www.bdew.de/service/daten-und-grafiken/bdew-strompreisanalyse/>
- `uptimerobot`: UptimeRobot pricing, <https://uptimerobot.com/pricing/>

[fly-pricing]: https://docs.fly.io/about/pricing
[fly-free]: https://docs.fly.io/about/free-plan
[fly-autostop]: https://docs.fly.io/launch/autostop-autostart
[fly-regions]: https://docs.fly.io/reference/regions
[fly-snapshots]: https://docs.fly.io/volumes/snapshots
[fly-ws]: https://docs.fly.io/networking/websockets
[fly-mpg-dev]: https://docs.fly.io/postgres/developer-plan
[cf-workers-pricing]: https://developers.cloudflare.com/workers/platform/pricing/
[cf-limits]: https://developers.cloudflare.com/workers/platform/limits/
[cf-how-workers]: https://developers.cloudflare.com/workers/reference/how-workers-works/
[cf-languages]: https://developers.cloudflare.com/workers/languages/
[cf-do-location]: https://developers.cloudflare.com/durable-objects/reference/data-location/
[cf-d1-location]: https://developers.cloudflare.com/d1/configuration/data-location/
[cf-d1-timetravel]: https://developers.cloudflare.com/d1/reference/time-travel/
[cf-do-sqlite]: https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/
[cf-mcp]: https://developers.cloudflare.com/agents/guides/remote-mcp-server/
[cf-tunnel]: https://developers.cloudflare.com/tunnel/
[cf-tunnel-start]: https://developers.cloudflare.com/tunnel/get-started/
[cf-tunnel-faq]: https://developers.cloudflare.com/cloudflare-one/faq/cloudflare-tunnels-faq/
[cf-timeouts]: https://developers.cloudflare.com/fundamentals/reference/connection-limits/
[r2-pricing]: https://developers.cloudflare.com/r2/pricing/
[railway-pricing]: https://railway.com/pricing
[railway-plans]: https://docs.railway.com/pricing/plans
[railway-free]: https://docs.railway.com/pricing/free-plan
[railway-sleep]: https://docs.railway.com/reference/app-sleeping
[railway-regions]: https://docs.railway.com/reference/deployment-regions
[railway-backups]: https://docs.railway.com/volumes/backups
[render-pricing]: https://render.com/pricing
[render-free]: https://render.com/docs/free
[render-regions]: https://render.com/docs/regions
[render-backups]: https://render.com/docs/postgresql-backups
[render-ws]: https://render.com/docs/websocket
[koyeb-pricing]: https://www.koyeb.com/pricing
[koyeb-instances]: https://www.koyeb.com/docs/reference/instances
[gcr-pricing]: https://cloud.google.com/run/pricing
[gcr-ws]: https://docs.cloud.google.com/run/docs/triggering/websockets
[scw-faq]: https://github.com/scaleway/docs-content/blob/main/pages/serverless-containers/faq.mdx
[scw-sql-faq]: https://github.com/scaleway/docs-content/blob/main/pages/serverless-sql-databases/faq.mdx
[vercel-hobby]: https://vercel.com/docs/plans/hobby
[vercel-limits]: https://vercel.com/docs/functions/limitations
[vercel-ws]: https://vercel.com/kb/guide/do-vercel-serverless-functions-support-websocket-connections
[neon-pricing]: https://neon.com/pricing
[neon-regions]: https://neon.com/docs/introduction/regions
[supabase-pricing]: https://supabase.com/pricing
[supabase-backups]: https://supabase.com/docs/guides/platform/backups
[turso-pricing]: https://turso.tech/pricing
[turso-locations]: https://docs.turso.tech/api-reference/locations/list
[hetzner-regular]: https://www.hetzner.com/cloud/regular-performance
[hetzner-cost-optimized]: https://www.hetzner.com/cloud/cost-optimized
[hetzner-backups]: https://docs.hetzner.com/cloud/servers/backups-snapshots/overview/
[hetzner-storagebox]: https://www.hetzner.com/storage/storage-box/
[ionos-vps]: https://www.ionos.de/server/vps
[netcup-vps]: https://www.netcup.com/en/server/vps
[litestream]: https://litestream.io/
[mcp-transports]: https://modelcontextprotocol.io/specification/2025-11-25/basic/transports
[openai-deploy]: https://developers.openai.com/apps-sdk/deploy
[openai-smt]: https://developers.openai.com/api/docs/guides/secure-mcp-tunnels
[ts-funnel]: https://tailscale.com/kb/1223/funnel
[caddy-https]: https://caddyserver.com/docs/automatic-https
[fritz-dslite]: https://uk.fritz.com/service/knowledge-base/dok/FRITZ-Box-7590/1611_What-is-DS-Lite-and-how-does-it-work/
[debian]: https://www.debian.org/releases/
[debian-unattended]: https://wiki.debian.org/UnattendedUpgrades
[rpi5]: https://www.raspberrypi.com/products/raspberry-pi-5/
[bdew]: https://www.bdew.de/service/daten-und-grafiken/bdew-strompreisanalyse/
[uptimerobot]: https://uptimerobot.com/pricing/
