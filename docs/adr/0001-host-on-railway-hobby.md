---
status: accepted
---

# Host ProductivityPad on Railway's Hobby plan, as a portable container

ProductivityPad runs as one always-on service plus its database on Railway's Hobby plan in the Amsterdam region (`europe-west4-drams3a`), for $5 a month including $5 of usage.
We chose a managed platform over the Owner's home server or a rented VPS so that the Owner does not have to operate a server.
We chose Railway over Fly.io and Cloudflare Workers because it is the only shortlisted platform where both Postgres and SQLite fit the budget of about $5 to $6 a month, which leaves the database to the stack decision.
The Owner may move to self-hosting later, so the app must stay portable: a standard container image and a standard database, with nothing Railway-specific in the code.

Decided in [Managed hosting or self-hosting on the home server?](https://github.com/jnsklck/task-management-system/issues/9); prices and limits were read on 2026-12-03.

## Considered Options

- **Fly.io, Frankfurt:** $0 with SQLite, but $6.50 to $8.30 with Fly's managed Postgres, whose cheapest plan sleeps after 15 minutes without a connection and keeps one daily backup for one day.
  It stays the fallback, because the same container runs there unchanged.
- **Cloudflare Workers with Durable Objects or D1:** $5, no servers at all and 30 days of built-in restore points.
  But storage, live updates and the runtime are Cloudflare-only, and the backend must be TypeScript, so a later move to self-hosting would mean rewriting them.
- **A German VPS, or the home server behind a Cloudflare Tunnel:** the Owner would administer the operating system.
  The home server also goes down with home power or internet, and nobody can fix it while the Owner is away.

## Consequences

- One instance in one region, with no standby: an outage takes down the web app and every Agent until it recovers.
  This is accepted; outages must instead be noticed, by an external uptime monitor, and recoverable, from backups with a tested restore.
- A daily copy of the data goes to a provider other than Railway, whatever Railway backs up itself, so a locked account, a billing problem or a mistaken deletion on Railway cannot lose everything.
  The provider is decided in [Which provider holds the off-platform backup copy?](https://github.com/jnsklck/task-management-system/issues/21).
- Railway closes plain HTTP requests, Server-Sent Events streams included, after at most 15 minutes, or after 5 minutes without data; WebSockets have no such limit.
  Live updates must reconnect and catch up on what they missed.
- Railway's documentation does not say whether Hobby includes its volume backups and Postgres point-in-time recovery; check once the account exists.
