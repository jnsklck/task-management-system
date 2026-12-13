---
status: accepted
---

# Use passkeys for the Owner and OAuth for Agent connections

Run [Better Auth inside Nuxt](https://better-auth.com/docs/integrations/nuxt) with the [existing PostgreSQL database](0007-use-full-stack-nuxt-with-postgresql.md).
The Owner signs in with a passkey and authorizes each Agent connection once during setup.
Automatic renewal keeps regularly used connections working without a routine sign-in prompt.

## Owner access and recovery

Provision the sole Owner privately and keep public registration disabled.
Enroll a [passkey](https://better-auth.com/docs/plugins/passkey) and a separate backup passkey on the Owner's stable domain.
Keep a single-use recovery code offline with the Owner and only its hash on the server.
Recovery must allow replacement of lost credentials, invalidate the old code and sessions, and issue a fresh code.
Rate-limit recovery attempts and require fresh authorization for Agent connections after emergency recovery.

Use [secure, HTTP-only cookies](https://better-auth.com/docs/concepts/cookies) with server-side sessions.
Set a [rolling 90-day browser session](https://better-auth.com/docs/concepts/session-management).
The Owner's browser session and each Agent connection have independent lifetimes.

## Linking an Agent

1. Serve one HTTPS `/mcp` endpoint with [Better Auth's MCP plugin](https://better-auth.com/docs/plugins/mcp).
   Advertise protected resource and authorization server metadata so a client can discover sign-in from an HTTP 401 challenge.
2. Install the URL as a [personal ChatGPT plugin](https://developers.openai.com/api/docs/guides/custom-mcp-server) and connect [Claude Code](https://code.claude.com/docs/en/mcp#authenticate-with-remote-mcp-servers) separately.
   Prefer allowlisted [Client ID Metadata Documents](https://better-auth.com/docs/plugins/cimd) with the exact approved callbacks and signed client assertions for ChatGPT.
   Use explicit pre-registration for a client that needs it and keep anonymous dynamic registration disabled.
3. Show the Owner which Agent is requesting access and the permissions it will receive.
   Use the [OAuth 2.1 authorization code flow with PKCE S256](https://developers.openai.com/plugins/build/auth) and request `offline_access` for refresh.
   Issue an access token restricted to the MCP resource for one hour.
   [Rotate the refresh token](https://better-auth.com/docs/plugins/oauth-provider/tokens) on renewal and restart its 90-day lifetime.
4. Require a fresh authorization after 90 days without a successful refresh, revocation or loss of the client's credentials.
   A client may still prompt for approval of an individual operation.
   Regular refresh has no scheduled final expiry.

## Permissions, attribution and revocation

Validate the signature, issuer, audience, expiry, Owner identity, client, scopes and active grant on each request.
Under the [MCP tool contract](https://github.com/jnsklck/task-management-system/issues/14#issuecomment-7639836323), an Agent can read and change Actions and Projects, including recoverable deletion, and read and assign existing Contexts.
Only the Owner can manage Contexts, run or inspect the Weekly Review, read Change history or use Undo.
Keep those checks in the shared backend.

Record the authenticated actor on each Change.
Show the Owner, Claude Code and ChatGPT separately.
[ChatGPT and the dot can share a plugin connection](https://help.openai.com/en/articles/20001529-dots-privacy-security-and-safety-faqs), so both appear as ChatGPT when they use that grant.
A tool argument or [optional client hint](https://developers.openai.com/plugins/reference) cannot establish a separate identity.

Let the Owner revoke one Agent connection immediately.
Disable its grant in PostgreSQL and revoke its refresh credentials.
Check the grant on every call because [a signed access token can remain valid until expiry](https://better-auth.com/docs/plugins/oauth-provider/tokens).
Reconnecting creates a fresh grant, so old tokens stay unusable.
Revoking a shared ChatGPT grant also disconnects the dot and leaves Claude Code connected.

## Secrets and recovery from backup

Keep the Better Auth secret and database credentials in server-only service variables, outside source control, public Nuxt configuration and logs.
The Owner's authenticator holds passkey private keys and the Agent clients retain their own tokens.
Persist public passkey credentials, sessions, grants, [hashed refresh tokens](https://better-auth.com/docs/plugins/oauth-provider/reference) and [encrypted signing keys](https://better-auth.com/docs/plugins/jwt) in PostgreSQL.
Before reopening access after a database rollback, invalidate restored sessions, grants and recovery codes, and verify Owner credentials against the current set.
A restore must never reactivate withdrawn access.

## Considered options and verification

[MCP makes authorization optional](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization), but an anonymous endpoint would expose private Actions and allow changes.
[ChatGPT cannot send a custom API key](https://developers.openai.com/plugins/build/auth), and [credentials in URLs can leak into logs](https://www.rfc-editor.org/rfc/rfc6750.html#section-5.3).
OAuth gives both clients a supported way to delegate limited access without adding a hosted identity service.

[Published Plus and dot results](https://github.com/jnsklck/task-management-system/issues/19#issuecomment-7662268153) support this choice.
Verify the actual Claude Code, native Mac and iPhone dot connections with [synthetic data before enablement](https://github.com/jnsklck/task-management-system/issues/34#issuecomment-7654731625).
Check sign-in, an attributed reversible write, denial of Owner-only access, renewal and immediate revocation while another grant remains usable.
Test every required surface sharing a grant before it can reach real data.

Decided in [How do the Owner and the Agents sign in?](https://github.com/jnsklck/task-management-system/issues/15).
