# What Claude Code, ChatGPT for Mac and ChatGPT dots require from a remote MCP server

Research for [#3](https://github.com/jnsklck/task-management-system/issues/3), part of the map [#2](https://github.com/jnsklck/task-management-system/issues/2).
All sources were read on 2026-12-03.
OpenAI's help center shows only relative "Updated" times, so those pages are recorded here as current on 2026-12-03.
OpenAI calls the product "dots" and each one "your dot"; this document says "dot" where the ticket says "ChatGPT Dot".
In OpenAI's current wording, an "app" (formerly "connector") links ChatGPT to an outside service, and a "plugin" packages apps, skills or both; on 2026-07-09 the Plugin Directory replaced the App Directory ([hc-rn], [hc-plugins]).
A custom MCP server becomes a personal plugin when it is added ([oa-custom]).

## Answer

### The common subset one server must meet

One ProductivityPad MCP server works with all three clients if it does the following.

1. **Streamable HTTP at one stable, publicly reachable HTTPS URL**, such as `https://<host>/mcp`.
   ChatGPT calls custom MCP servers from OpenAI's cloud and needs a public HTTPS endpoint or OpenAI's Secure MCP Tunnel ([oa-connect], [hc-custom-mcp]).
   A dot works in the cloud too, so it presumably reaches plugins the same way; its documentation does not describe the network path ([lc-dots-apps]).
   Claude Code alone would also accept a URL that only the Mac can reach ([cc-mcp]).
   The HTTP+SSE transport is deprecated in the MCP specification and in Claude Code, so it is not part of the subset ([mcp-changelog], [cc-mcp]).
2. **OAuth 2.1 as the MCP authorization specification defines it**, because ChatGPT cannot send a static API key or bearer token ([oa-auth]):
   - Protected Resource Metadata (RFC 9728) at `/.well-known/oauth-protected-resource`, and a `WWW-Authenticate` challenge on `401` ([mcp-auth], [oa-auth]).
   - Authorization server metadata (RFC 8414 or OpenID Connect discovery) that lists `S256` in `code_challenge_methods_supported`; ChatGPT does not support servers that omit it ([oa-auth]).
   - The authorization code flow with PKCE, the `resource` parameter (RFC 8707) bound into the token audience, and token validation on every request ([mcp-auth], [oa-auth]).
   - Client ID Metadata Documents (CIMD) with `none` among the token endpoint authentication methods, and Dynamic Client Registration (DCR) as a fallback; all three clients support both ([oa-auth], [cc-mcp], [lc-mcp]).
   - Redirect URIs for ChatGPT (`https://chatgpt.com/connector_platform_oauth_redirect` or `https://chatgpt.com/connector/oauth/{callback_id}`) and loopback redirects with any port for Claude Code (`http://localhost:<port>/callback`) and the ChatGPT desktop app's local MCP client (`http://127.0.0.1:<port>/callback/<callback_id>`) ([oa-auth], [cc-mcp], [lc-mcp]).
   - The `iss` parameter (RFC 9207) in every authorization response, equal to the metadata `issuer` ([oa-auth], [cc-mcp], [mcp-auth]).
   - Refresh tokens, with `offline_access` advertised by the authorization server, so the Owner does not have to sign in again whenever an access token expires ([hc-custom-mcp], [cc-mcp]).
3. **Both MCP protocol eras**: the `initialize`-based revision 2025-11-25 and the stateless revision 2026-07-28.
   The specification allows such "dual-era" servers ([mcp-versioning]).
   Claude Code asks servers whether they support 2026-07-28 and otherwise uses the older handshake ([cc-mcp]).
   OpenAI documents both eras for MCP Events but does not say which one ChatGPT uses for ordinary tool calls ([oa-events]).
4. **Tools shaped for the tightest documented limits**:
   - Each tool result far below 25,000 tokens and 50,000 characters, the Claude Code defaults, with pagination instead of large results ([cc-mcp]).
   - Answers within seconds; the ChatGPT desktop app's local MCP client times a tool call out after 60 seconds by default ([lc-mcp]).
   - Tool names short enough that `mcp__<server>__<tool>` stays within 128 characters, and top-level parameter names of 1 to 64 characters from ASCII letters, digits, `_`, `.` and `-` ([cc-mcp]).
   - Input schemas that are valid JSON Schema 2020-12, without `anyOf`, `oneOf` or `allOf` at the root, and ideally under 5,000 bytes each ([cc-mcp], [lc-config]).
   - Tool descriptions well under 4,096 characters with the key facts first, and server instructions whose first 512 characters stand on their own ([cc-mcp], [oa-custom]).
   - Accurate `readOnlyHint`, `destructiveHint`, `idempotentHint` and `openWorldHint` annotations, because ChatGPT treats every tool without `readOnlyHint: true` as a write that needs confirmation ([oa-custom], [oa-server]).
   - Stable tool names and schemas, because ChatGPT keeps a snapshot of the tool metadata until it is refreshed ([oa-custom], [hc-custom-mcp]).
5. **Human confirmation of writes by default on every client.**
   ChatGPT asks before write actions, Claude Code shows permission prompts for MCP tools, and a dot reviews every action that could affect an account ([oa-custom], [cc-perm], [lc-dots-controls]).
   The Owner can relax this per client with ChatGPT plugin permissions, Claude Code allow rules and dot custom rules.

### Key facts per client

- **Claude Code on the Mac**: any plan that includes Claude Code (Pro, Max, Ultra, Team, Enterprise or Console) can add a custom remote server with `claude mcp add --transport http <name> <url>` and no further setting ([cc-setup], [cc-mcp]).
  It supports Streamable HTTP, SSE (deprecated), stdio and WebSocket.
  It accepts OAuth (CIMD, DCR or a pre-registered client) or static headers such as a bearer token.
  It connects from the Mac itself.
- **ChatGPT for Mac**: since 2026-07-09 the desktop app combines Chat, Work and Codex ([hc-rn]).
  It reaches MCP servers on two separate paths.
  A **hosted plugin** is created on chatgpt.com under Plugins, is called from OpenAI's cloud, and works in Chat and Work on the web, the desktop app and mobile ([lc-mcp], [lc-plugins]).
  A **local MCP server** is configured in the desktop app under Settings > MCP servers, supports stdio and bearer tokens, and is called from the Mac, but only by locally running threads ([lc-mcp]).
  Which personal plans may create a hosted custom MCP plugin with write tools is contradictory in OpenAI's own sources (see [Plans and settings](#plans-and-settings)).
- **ChatGPT dots**: an always-on Agent inside ChatGPT with its own cloud computer, introduced on 2026-09-29 ([hc-rn]).
  It is used from the iPhone in the ChatGPT iOS app's Dot tab ([hc-dot]).
  Since 2026-12-02 it is available on Pro in the EEA, which includes Germany, and it is rolling out gradually on Plus there ([hc-rn], [lc-dots]).
  It uses the supported plugins installed for the Owner's ChatGPT account, with the same app permissions ([lc-dots-apps]).
  No source says whether a personal custom MCP plugin counts as "supported" for a dot.

### Implications for ProductivityPad

- The server needs a public HTTPS endpoint.
  A home server would need a public reverse proxy, or Secure MCP Tunnel for ChatGPT plus a separate path for Claude Code ([oa-tunnel], [oa-server]).
- The server needs its own OAuth 2.1 authorization server, even with one Owner, because ChatGPT and dots only offer OAuth or no authentication ([oa-custom], [oa-auth]).
- Tools that read Actions, Lists, Projects, Contexts or the Weekly Review state should carry `readOnlyHint: true`, so that ChatGPT does not ask for confirmation and a dot can use them in its read-only proactive research ([oa-custom], [lc-dots-controls]).
  The second point is an inference from the dot documentation, not a documented rule.
- Each write, such as moving an Action to Next, will be confirmed by default in ChatGPT, so one request from the Owner should map to one write call where possible.
  This is a design inference from the confirmation behavior, not a documented rule.
- Before the map depends on ChatGPT, the Owner should check on their own account that chatgpt.com/plugins > + offers "Add custom MCP server", and that a write tool can be called.

## Claude Code on the Mac

### Availability and settings

- Claude Code requires a Pro, Max, Ultra, Team, Enterprise or Console account; the free claude.ai plan does not include it ([cc-setup]).
- A remote server is added with `claude mcp add --transport http <name> <url>`; no developer mode or other switch is needed ([cc-mcp]).
- Servers can be stored per project directory (local scope, the default), in a shared `.mcp.json` (project scope, which asks for approval before connecting) or for all projects (user scope) ([cc-mcp]).
- Connectors added on claude.ai also appear in Claude Code when it is signed in with a claude.ai subscription, but that path is not needed for a server added directly ([cc-mcp]).

### Transports and reachability

- Streamable HTTP is the recommended transport; `"type": "streamable-http"` is accepted as an alias for `"http"` ([cc-mcp]).
- SSE is deprecated; from v2.1.265 Claude Code tries HTTP first and falls back to SSE ([cc-mcp]).
- Local stdio servers and WebSocket servers (header authentication only) are also supported ([cc-mcp]).
- Claude Code runs on the Mac and connects from there, so the server only has to be reachable from the Mac; the documentation states no public-reachability requirement ([cc-mcp]).
  This is an inference from how the client works, not an explicit statement.
- On its v2 runtime, Claude Code sends OAuth credentials only to token endpoints served over HTTPS or on `localhost`, so a plain `http://` server on the local network cannot complete OAuth sign-in ([cc-mcp]).
- The v2 runtime adds MCP revision 2026-07-28, asks HTTP and stdio servers whether they support it, and connects to every other server with the older handshake ([cc-mcp]).
- Claude Code handles `list_changed` notifications and refreshes the tool list without reconnecting ([cc-mcp]).

### Authentication

- Claude Code marks a remote server as needing sign-in when it answers `401` or `403`, and runs the OAuth flow from `/mcp` or `claude mcp login <name>` ([cc-mcp]).
- Discovery first reads RFC 9728 Protected Resource Metadata at `/.well-known/oauth-protected-resource`, then falls back to RFC 8414 metadata at `/.well-known/oauth-authorization-server` ([cc-mcp]).
- It supports Dynamic Client Registration, discovers servers that use a Client ID Metadata Document automatically, and accepts a pre-registered client through `--client-id`, `--client-secret` and `--callback-port` ([cc-mcp]).
- The OAuth callback is `http://localhost:<port>/callback` on a random free port unless a fixed port is set ([cc-mcp]).
- It appends `offline_access` to the requested scopes when the authorization server advertises it, and refreshes tokens automatically ([cc-mcp]).
- On the v2 runtime, sign-in fails when the authorization response names an unexpected issuer ([cc-mcp]).
- Static credentials work too: `--header "Authorization: Bearer <token>"`, a `headers` entry with environment variable expansion, or a `headersHelper` command that prints headers at connect time ([cc-mcp]).
  If a configured `Authorization` header is rejected, Claude Code reports a failed connection and does not fall back to OAuth ([cc-mcp]).
- Non-interactive runs (`claude -p`, Agent SDK) cannot complete OAuth; the Owner has to sign in once interactively ([cc-mcp]).

### Limits that shape tool design

- **Number of tools**: no fixed per-server cap; tool search is on by default, so only tool names and server instructions load at session start ([cc-mcp]).
- **Description length**: server instructions and descriptions of tools that load upfront are cut at 4,096 characters; descriptions of tools loaded through tool search are cut at 16,384 characters ([cc-mcp]).
  Tool search matches only the text within the shorter limit, so search words belong near the start ([cc-mcp]).
  A tool can ask to load upfront with `_meta["anthropic/alwaysLoad"]: true` ([cc-mcp]).
- **Response size**: a warning appears above 10,000 tokens; the default maximum is 25,000 tokens (`MAX_MCP_OUTPUT_TOKENS`) ([cc-mcp]).
  A successful text result longer than 50,000 characters is saved to a file and replaced by its path, unless the tool declares `_meta["anthropic/maxResultSizeChars"]` (up to 500,000) ([cc-mcp]).
  An HTTP response over 16 MiB fails the request ([cc-mcp]).
  Error text longer than about 11,000 characters keeps only its first and last 5,000 characters ([cc-mcp]).
- **Names and schemas**: a tool whose full name `mcp__<server>__<tool>` exceeds 128 characters is left out ([cc-mcp]).
  Top-level property names must be 1 to 64 characters of ASCII letters, digits, `_`, `.` and `-`, and schemas must be valid JSON Schema draft 2020-12, otherwise the tool is excluded ([cc-mcp]).
  `anyOf`, `oneOf` or `allOf` at the schema root are flattened and explained in the description ([cc-mcp]).
- **Timeouts**: the wall-clock tool timeout defaults to about 28 hours (`MCP_TOOL_TIMEOUT` or a per-server `timeout`) ([cc-mcp]).
  For HTTP servers a per-request timer of at least 60 seconds covers the time to the first response byte ([cc-mcp]).
  A call with no response and no progress notification for 5 minutes is aborted ([cc-mcp]).
  A call still running after 2 minutes moves to a background task ([cc-mcp]).

### Confirmation prompts

- MCP tool calls go through Claude Code's permission prompts; allow rules such as `mcp__<server>__*` or `mcp__<server>__<tool>` pre-approve them ([cc-perm]).
- A tool with `_meta["anthropic/requiresUserInteraction"]: true` prompts on every call in every permission mode, and no allow rule skips it ([cc-mcp], [cc-modes]).
- `readOnlyHint: true` lets Claude Code run the tool in parallel with other read-only calls, and `readOnlyHint` or `idempotentHint` lets it repeat a call once after a dropped connection ([cc-mcp]).

## ChatGPT for Mac

### Two separate MCP paths

- The new ChatGPT desktop app for macOS, released on 2026-07-09, combines Chat, Work and Codex; the previous app may remain installed as "ChatGPT Classic" ([hc-rn]).
- **Hosted plugins**: ChatGPT uses remote MCP tools through plugins, which work in Chat and Work on the web, in the desktop app and on mobile ([lc-mcp], [lc-plugins]).
  The custom MCP server is added on chatgpt.com, not in the app ([oa-custom], [hc-custom-mcp]).
  OpenAI's cloud makes the calls, so the server must be reachable from there ([oa-connect]).
- **Local MCP servers**: the desktop app has its own MCP client under Settings > MCP servers ([lc-mcp]).
  It shares `~/.codex/config.toml` with the Codex CLI and supports stdio and Streamable HTTP servers ([lc-mcp]).
  These servers serve locally running threads; ChatGPT on the web does not read this configuration, and Desktop-only plugins can be mentioned "only in threads that run locally" ([lc-mcp], [oa-desktop-only]).
  Whether Chat mode in the desktop app can use these local servers is not documented.
- Only the hosted path reaches the same tools from the iPhone and from a dot, so it is the path that matters for the common subset.

### Plans and settings

- A custom MCP server is added at chatgpt.com/plugins > + > "Add custom MCP server", after acknowledging a risk warning; Developer Mode no longer has to be turned on first ([hc-custom-mcp], [oa-custom]).
- Adding works on the web only; the help center answers "Can I connect custom MCP servers on mobile?" with "No - web only" ([hc-custom-mcp]).
- The help center also says there are no geographic restrictions for custom MCP server connections ([hc-custom-mcp]).
- **The sources disagree about personal plans:**
  - The help center says "Custom MCP server connections and full MCP support are available for ChatGPT Business and Enterprise/Edu customers on ChatGPT web" ([hc-custom-mcp]).
  - Its FAQ says "Full MCP is only available to Business and Enterprise/Edu users, currently. Pro users can connect custom MCP servers with read/fetch permissions." ([hc-custom-mcp]).
  - The developer documentation names no plan, says "ChatGPT supports both read and write tools from your server", and its quickstart creates a personal plugin from any account, subject to "account and workspace policies" ([oa-custom], [oa-quickstart]).
  - On 2026-10-01 a member of OpenAI's plugin platform team wrote on the developer forum that Developer Mode is no longer needed and "all eligible users can now connect custom MCP servers", without defining "eligible" ([cm-devmode]).
    This is a forum post, not documentation.
  - Forum posts from 2026-10-19 and later report Plus accounts without the "Add custom MCP server" option ([cm-plus]).
  - Plus is not mentioned in any OpenAI document read for this research.
- In Business workspaces only admins and owners can create custom MCP plugins; Enterprise and Edu grant it per role ("Create plugins with MCPs") ([hc-custom-mcp], [hc-plugins]).
- The local path belongs to Codex, which is included in the Free, Go, Plus, Pro, Business, Edu and Enterprise plans ([lc-pricing]).
  Local Work is available "when enabled for your account or workspace" ([lc-use]).

### Transports and reachability

- Hosted path: "Supported MCP protocols: SSE and streaming HTTP" ([oa-custom]).
- The endpoint must be a public HTTPS URL supporting Streamable HTTP, typically at `/mcp`, or a Secure MCP Tunnel ([oa-connect]).
- "Can I connect to a local MCP server? Not directly. ChatGPT connects to remote MCP servers." ([hc-custom-mcp]).
- Secure MCP Tunnel runs an outbound-only `tunnel-client` next to a private server; personal accounts use their personal OpenAI Platform organization ([oa-tunnel]).
  Its default limits are 600 requests per minute per tunnel and calling application, and 10 MiB per serialized request or response ([oa-tunnel]).
- To restrict who can call a public endpoint, ChatGPT presents an OpenAI-managed mTLS client certificate and calls from published egress IP ranges ([oa-auth], [oa-server]).
- OpenAI states that ChatGPT supports MCP Events "over Streamable HTTP using `initialize`, or over MCP 2.0 HTTP (protocol version `2026-07-28`)" ([oa-events]).
- Local path: stdio and Streamable HTTP, called from the Mac ([lc-mcp]).

### Authentication

- Hosted path options: "OAuth", "No authentication", and "OAuth or no authentication" ([oa-custom]).
  In the mixed mode, `initialize` and tool listing need no authentication, and each tool declares its own security scheme ([oa-custom]).
- ChatGPT expects an OAuth 2.1 flow that conforms to the MCP authorization specification ([oa-auth]).
  - It reads Protected Resource Metadata from `/.well-known/oauth-protected-resource` or from the `WWW-Authenticate` header of a `401` ([oa-auth]).
  - It needs `.well-known/oauth-authorization-server` or `.well-known/openid-configuration` on the authorization server ([oa-auth]).
  - It runs the authorization code flow with PKCE `S256`, and servers whose metadata omits `S256` are unsupported ([oa-auth]).
  - It sends the `resource` parameter in the authorization and token requests and expects it in the token audience ([oa-auth]).
  - It prefers CIMD (`token_endpoint_auth_methods_supported` with `none` or `private_key_jwt`), supports DCR, and uses static client credentials when the plugin creator provides them ([oa-auth], [oa-custom]).
  - Its CIMD `client_id` is `https://chatgpt.com/oauth/client.json` when the authorization server supports RFC 9207 issuer identification, otherwise a callback-specific document ([oa-auth]).
  - Its redirect URI is `https://chatgpt.com/connector_platform_oauth_redirect` with issuer identification, otherwise `https://chatgpt.com/connector/oauth/{callback_id}` ([oa-auth]).
  - It requests OIDC scopes such as `openid`, `email` and `profile` by default when the authorization server advertises them ([oa-auth]).
  - Without `offline_access` and refresh tokens, "users may need to reauthenticate" after the original authorization expires ([hc-custom-mcp]).
- ChatGPT "does not support machine-to-machine OAuth grants such as client credentials, service accounts, or JWT bearer assertions, nor can it present custom API keys or customer-provided mTLS certificates" ([oa-auth]).
- Local path: a bearer token from an environment variable, static or environment-sourced headers, a headers helper command, or OAuth with CIMD, DCR or a pre-registered client ([lc-mcp]).
  Its OAuth callback is a loopback URL such as `http://127.0.0.1:<port>/callback/<callback_id>`, and the authorization server must accept any loopback port (RFC 8252, Section 7.3) ([lc-mcp]).

### Limits that shape tool design

- For the hosted path, OpenAI documents no limit on the number of tools, description length, response size or tool-call timeout.
  The help center, the plugin developer documentation (including its full single-file export) and the Secure MCP Tunnel guide were searched for such limits.
- Documented guidance instead:
  - Keep the first 512 characters of the server instructions self-contained ([oa-custom], [oa-server]).
  - Write action-oriented tool names and descriptions with "Use this when…" guidance, disallowed cases and parameter descriptions with enums ([oa-custom]).
  - Prefer focused tools such as `list_projects`, `get_project` and `update_project` over one tool with many modes ([oa-server]).
  - Keep published tool names and schemas backward compatible ([oa-server]).
- ChatGPT keeps a snapshot of the tool list; new tools, descriptions and server instructions arrive only after "Refresh" ([oa-custom], [oa-connect]).
  In a workspace, a live tool that no longer matches the approved snapshot can make calls fail ([hc-custom-mcp]).
- The Secure MCP Tunnel limits above apply only when a tunnel is used ([oa-tunnel]).
- Local path defaults: 10 seconds to start a server, 60 seconds per tool call, input schemas compacted above 5,000 bytes, and an optional per-tool output token budget ([lc-mcp], [lc-config]).

### Confirmation prompts

- "Write actions by default require confirmation." ([oa-custom]).
- ChatGPT respects `readOnlyHint`, and "Tools without this hint are treated as write actions." ([oa-custom]).
- The Owner can remember an approve or deny choice for one tool for the rest of a conversation; new conversations ask again ([oa-custom]).
- Plugin permissions offer "Always ask", "Allow read-only tools", "Allow low-risk tools" and, for a single app, "Allow all tools" ([hc-perms]).
- Some especially risky actions may be blocked instead of offered for approval ([hc-custom-mcp]).
- Local path: `default_tools_approval_mode` per server or tool, with `auto`, `prompt`, `writes` (prompt for tools not marked read-only) and `approve` ([lc-mcp]).

## ChatGPT dots, used from the iPhone

### What it is

- OpenAI introduced dots on 2026-09-29 as "always-on agents in ChatGPT that can take on ongoing work and keep making progress between conversations", powered by GPT-6 Astra and with their own cloud computer ([hc-rn]).
- A dot is part of ChatGPT, not a separate app: it is created and used in the ChatGPT iOS or Android app (Dot tab or Dots in the sidebar), the desktop app, or a desktop browser, but not on mobile web ([hc-dot], [lc-dots]).
- A dot can start separate cloud threads, create Work or Codex tasks, and optionally use a connected computer that is online with the ChatGPT app open ([hc-dot], [lc-dots-apps]).

### Availability in Germany

- At launch on 2026-09-29, Pro access excluded the EEA, Switzerland and the UK ([hc-rn]).
- On 2026-12-02 OpenAI made dots available on Plus in supported regions and on Pro in the EEA, the UK and Switzerland ([hc-rn]).
- The help center says "ChatGPT Pro and Plus include dots for users aged 18 and older in supported regions, including the European Economic Area (EEA), the UK, and Switzerland" ([hc-dot]).
- For Plus the rollout is gradual, and "Eligible accounts may not have access yet" ([lc-dots]).
- Germany is an EEA member and on OpenAI's list of supported countries, so a Pro account in Germany qualifies now and a Plus account qualifies once the rollout reaches it ([hc-countries], [lc-dots]).
- Texting a dot through iMessage or RCS is a beta for some Pro accounts in the US, Canada and Mexico only; from Germany the Owner uses the app, including its call button ([hc-dot]).

### Does it use the Owner's connectors?

- Yes, for supported plugins: "Your dot can use supported plugins installed and enabled for your account" ([lc-dots-apps]).
- The plugin screen in the dot's profile "uses shared ChatGPT settings", and "Available apps may differ" ([hc-dot]).
- "Your existing ChatGPT app permissions apply to your dot" ([lc-dots-apps]).
- OpenAI lists dots among the places where MCP Events from plugin MCP servers work ([oa-events]).
- Not confirmed: whether a personal plugin created with "Add custom MCP server" is one of the "supported" plugins a dot can use.
  No OpenAI source read for this research mentions custom MCP servers in connection with dots.
- Because a dot works in the cloud, it reaches plugin MCP servers the same way hosted ChatGPT does, so the same public HTTPS requirement applies.
  This is an inference; the dot documentation does not describe the network path.
- A dot can create local Work or Codex tasks on a connected computer ([lc-dots-apps]).
  Whether such a task could use the desktop app's local MCP servers is not documented.

### Confirmation prompts

- Before an action that could affect the Owner's accounts or share information, an automatic review decides whether the dot may proceed, must ask, or must hand the step over ([lc-dots-controls]).
- Custom rules let the Owner choose "Take action without asking", "Take action when you say so", "Ask before taking action" or "Hand off to you" for specific actions; plugin permissions are set separately ([lc-dots-controls]).
- A dot's proactive research uses tools that "can't send messages, change app content, or control your browser or computer" ([lc-dots-controls]).

## MCP specification baseline

- The current revision is 2026-07-28 ([mcp-changelog]).
  It removes the `initialize` handshake and the `Mcp-Session-Id` header, adds `server/discover`, and replaces the HTTP GET stream with `subscriptions/listen` ([mcp-changelog]).
- The standard transports are stdio and Streamable HTTP ([mcp-transports]).
  HTTP+SSE is deprecated ([mcp-changelog]).
- Dynamic Client Registration is deprecated in favor of Client ID Metadata Documents but remains available for backward compatibility ([mcp-changelog]).
- Clients should use a pre-registered client first, then CIMD, then DCR ([mcp-reg]).
- MCP servers must implement Protected Resource Metadata (RFC 9728) and validate that tokens were issued for them ([mcp-auth]).
  Clients must send the `resource` parameter (RFC 8707) in authorization and token requests ([mcp-auth]).
- A server may implement both the `initialize`-based and the per-request protocol eras on the same endpoint ([mcp-versioning]).

## What could not be confirmed

- Whether a ChatGPT Plus account can add a custom MCP server today, and whether a Pro account gets write tools or only read and fetch; OpenAI's help center and developer documentation contradict each other.
- Whether a dot can use a personal custom MCP plugin.
- Whether a custom MCP plugin created on the web is usable in the iOS app's Chat; the general plugin documentation says installed plugins work on mobile but does not single out custom MCP plugins.
- Any hosted ChatGPT limit on the number of tools, description length, response size or tool-call timeout.
- Which MCP protocol revision ChatGPT uses for ordinary tool calls.
- Whether Chat mode in the ChatGPT desktop app can use servers configured under Settings > MCP servers.
- That Claude Code needs no public reachability is inferred from where it runs, not stated.

## Sources

All read on 2026-12-03.

Anthropic:

- `cc-mcp`: [Connect Claude Code to tools via MCP](https://code.claude.com/docs/en/mcp)
- `cc-perm`: [Configure permissions](https://code.claude.com/docs/en/permissions)
- `cc-modes`: [Permission modes](https://code.claude.com/docs/en/permission-modes)
- `cc-setup`: [Set up Claude Code](https://code.claude.com/docs/en/setup)

OpenAI developer documentation:

- `oa-custom`: [Add custom MCP server](https://developers.openai.com/api/docs/guides/custom-mcp-server)
- `oa-connect`: [Connect and test your plugin](https://developers.openai.com/plugins/deploy/connect-chatgpt)
- `oa-quickstart`: [Plugins quickstart](https://developers.openai.com/plugins/quickstart)
- `oa-auth`: [Authentication](https://developers.openai.com/plugins/build/auth)
- `oa-server`: [Build an MCP server](https://developers.openai.com/plugins/build/mcp-server)
- `oa-events`: [MCP Events](https://developers.openai.com/plugins/build/mcp-events)
- `oa-desktop-only`: [Submit desktop-only plugins](https://developers.openai.com/plugins/deploy/desktop-only)
- `oa-tunnel`: [Secure MCP Tunnel](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels)

OpenAI help center (pages showed "Updated" between 5 hours and 2 days before reading):

- `hc-custom-mcp`: [Connecting custom MCP servers in ChatGPT](https://help.openai.com/en/articles/12584461)
- `hc-plugins`: [Plugins in ChatGPT](https://help.openai.com/en/articles/20001256-plugins-in-chatgpt-and-codex)
- `hc-perms`: [Managing app permissions in ChatGPT](https://help.openai.com/en/articles/20001495)
- `hc-dot`: [Getting started with your dot](https://help.openai.com/en/articles/20001530-getting-started-with-your-dot)
- `hc-rn`: [ChatGPT release notes](https://help.openai.com/en/articles/6825453-chatgpt-release-notes), entries of 2026-07-09, 2026-09-29 and 2026-12-02
- `hc-countries`: [ChatGPT and OpenAI API supported countries and territories](https://help.openai.com/en/articles/7947663-chatgpt-supported-countries)

OpenAI product documentation (learn.chatgpt.com):

- `lc-mcp`: [Model Context Protocol](https://learn.chatgpt.com/docs/extend/mcp)
- `lc-plugins`: [Plugins](https://learn.chatgpt.com/docs/plugins)
- `lc-config`: [Configuration Reference](https://learn.chatgpt.com/docs/config-file/config-reference)
- `lc-use`: [Use ChatGPT](https://learn.chatgpt.com/docs/use-chatgpt)
- `lc-pricing`: [Pricing](https://learn.chatgpt.com/docs/pricing)
- `lc-dots`: [Meet dots](https://learn.chatgpt.com/docs/dots)
- `lc-dots-apps`: [Connect computers and apps to your dot](https://learn.chatgpt.com/docs/dots/computers-and-apps)
- `lc-dots-controls`: [Control your dot](https://learn.chatgpt.com/docs/dots/controls)

Model Context Protocol specification, revision 2026-07-28:

- `mcp-changelog`: [Key Changes](https://modelcontextprotocol.io/specification/2026-07-28/changelog)
- `mcp-transports`: [Transports](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports)
- `mcp-auth`: [Authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)
- `mcp-reg`: [Client Registration](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/client-registration)
- `mcp-versioning`: [Versioning and Compatibility](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning)

Secondary sources, used only to show the plan question is open:

- `cm-devmode`: [Developer Mode missing from Security & Login on ChatGPT Pro](https://community.openai.com/t/developer-mode-missing-from-security-login-on-chatgpt-pro/1402157), OpenAI Developer Community, reply by an OpenAI staff member on 2026-10-01
- `cm-plus`: [Missing Add Custom MCP for users](https://community.openai.com/t/missing-add-custom-mcp-for-users/1407745), OpenAI Developer Community, 2026-10-19

[cc-mcp]: https://code.claude.com/docs/en/mcp
[cc-perm]: https://code.claude.com/docs/en/permissions
[cc-modes]: https://code.claude.com/docs/en/permission-modes
[cc-setup]: https://code.claude.com/docs/en/setup
[oa-custom]: https://developers.openai.com/api/docs/guides/custom-mcp-server
[oa-connect]: https://developers.openai.com/plugins/deploy/connect-chatgpt
[oa-quickstart]: https://developers.openai.com/plugins/quickstart
[oa-auth]: https://developers.openai.com/plugins/build/auth
[oa-server]: https://developers.openai.com/plugins/build/mcp-server
[oa-events]: https://developers.openai.com/plugins/build/mcp-events
[oa-desktop-only]: https://developers.openai.com/plugins/deploy/desktop-only
[oa-tunnel]: https://developers.openai.com/api/docs/guides/secure-mcp-tunnels
[hc-custom-mcp]: https://help.openai.com/en/articles/12584461
[hc-plugins]: https://help.openai.com/en/articles/20001256-plugins-in-chatgpt-and-codex
[hc-perms]: https://help.openai.com/en/articles/20001495
[hc-dot]: https://help.openai.com/en/articles/20001530-getting-started-with-your-dot
[hc-rn]: https://help.openai.com/en/articles/6825453-chatgpt-release-notes
[hc-countries]: https://help.openai.com/en/articles/7947663-chatgpt-supported-countries
[lc-mcp]: https://learn.chatgpt.com/docs/extend/mcp
[lc-plugins]: https://learn.chatgpt.com/docs/plugins
[lc-config]: https://learn.chatgpt.com/docs/config-file/config-reference
[lc-use]: https://learn.chatgpt.com/docs/use-chatgpt
[lc-pricing]: https://learn.chatgpt.com/docs/pricing
[lc-dots]: https://learn.chatgpt.com/docs/dots
[lc-dots-apps]: https://learn.chatgpt.com/docs/dots/computers-and-apps
[lc-dots-controls]: https://learn.chatgpt.com/docs/dots/controls
[mcp-changelog]: https://modelcontextprotocol.io/specification/2026-07-28/changelog
[mcp-transports]: https://modelcontextprotocol.io/specification/2026-07-28/basic/transports
[mcp-auth]: https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization
[mcp-reg]: https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/client-registration
[mcp-versioning]: https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning
[cm-devmode]: https://community.openai.com/t/developer-mode-missing-from-security-login-on-chatgpt-pro/1402157
[cm-plus]: https://community.openai.com/t/missing-add-custom-mcp-for-users/1407745
