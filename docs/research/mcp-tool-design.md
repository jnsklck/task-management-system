# MCP tool design for fast, correct Agent access

Research for [#4](https://github.com/jnsklck/task-management-system/issues/4), part of the map [#2](https://github.com/jnsklck/task-management-system/issues/2).
Gathered on 2026-12-03.
Terms follow `GLOSSARY.md`: Owner, Agent, Action, List, Inbox, Next, Waiting For, Someday/Maybe, Done, Project, Outcome, Context, Due date, Defer date, Delegate, Delegated on, Weekly Review.

Question: which MCP tool designs help Agents find and change ProductivityPad data quickly and correctly?
It covers tool granularity, lookup, response shape, writes, domain vocabulary in descriptions, and tool annotations.

Every claim cites a source from the list at the end.
Statements marked **(opinion)** are this document's synthesis or judgment, not a source's.
Sources marked _secondary_ in the list are practitioner code, research papers or vendor write-ups about their own servers, not guidance from Anthropic, OpenAI or the MCP specification.

## Answer

The recommendations for a single-Owner GTD tool are below.
The final tool list belongs to [#14](https://github.com/jnsklck/task-management-system/issues/14), which this research feeds.

1. **About ten tools, split by risk, with no overlap.**
   Offer roughly 8 to 12 tools.
   Keep read tools and write tools apart, and within each group merge operations so that no two tools can do the same thing.
   All vendors recommend small tool sets without overlap ([1][s1], [2][s2], [5][s5], [18][s18], [20][s20]).
   The accuracy losses that have been measured come from tool libraries far larger than this one ([3][s3], [31][s31]), so for ProductivityPad the main risk is overlap, not the number of tools **(opinion)**.
2. **One cheap orientation call.**
   A read-only `get_overview` returns today's date in the Owner's time zone, the count of Actions on each List, every Context, every active and someday Project (id, name, number of Next Actions), and the Weekly Review state.
   An Agent calls it once per conversation and can then resolve most names to ids without another call **(opinion, after [1][s1], [29][s29])**.
3. **Search with filters, not list-everything.**
   `find_actions` takes optional text plus filters (List, Project, Context, Delegate, Due date and Defer date ranges, include Done).
   It returns short rows by default, the total number of matches, and a hint on how to narrow the search when it truncates ([1][s1], [5][s5]).
4. **Accept names, match them tolerantly, never guess silently.**
   Project and Context parameters accept an id or a name.
   The server normalizes names (case, accents, German umlauts and ß, spaces) and then matches fuzzily, for example with trigram similarity ([33][s33]).
   A write goes ahead only on one clear match and reports how it resolved the name.
   Anything less clear returns an error that lists the candidates **(opinion, after [29][s29])**.
   An unknown Context name returns an error that lists all Contexts and says that only the Owner can create one.
5. **Answer completely in one response.**
   Pair every id with its title or name, leave out empty fields, use glossary field names and ISO dates, and return concise rows unless the Agent asks for `detail: "full"` ([1][s1], [5][s5], [22][s22]).
   A write returns the resulting Actions, each field's old and new value, a change id for undo, and warnings, such as "Project X now has no Next Action".
   With that, the Agent needs no follow-up read **(opinion)**.
6. **Short, typed, stable ids** (for example `A-482`, `P-17`, `C-3`) instead of random strings.
   Anthropic found that replacing UUIDs with meaningful names, or even a 0-indexed scheme, reduces hallucinated ids ([1][s1]).
   The type prefix stops an Action id from going into a Project field **(opinion)**.
7. **Writes set values and can be repeated safely where possible.**
   Updates use "set field to value" semantics, never toggles, so repeating a call changes nothing ([15][s15], [18][s18]).
   Mark update tools `idempotentHint: true` so that Claude Code can resend a call cut off by a dropped connection ([7][s7]).
   Create tools accept an optional `request_id`.
   The server remembers it for 24 hours and returns the original result for a retry with the same key and arguments.
   The same key with different arguments returns an error ([26][s26], [28][s28]).
8. **Batches are all-or-nothing, and errors name every problem.**
   One tool call runs in one database transaction and becomes one undoable change.
   A failed call writes nothing, and its error names each failing item by position and title, with the fix ([27][s27]; the retry hazard that atomicity avoids is described in [29][s29]).
9. **No preview step for ordinary changes.**
   Clients already ask before writes ([10][s10], [19][s19], [24][s24], [25][s25]), every change can be undone, and a preview costs a second call **(opinion)**.
   Where the UI asks a question in a dialog, the tool takes a required parameter instead.
   For example, completing a Project that still has open Actions requires `open_actions: "complete" | "keep"` ([34][s34]).
   When a name is ambiguous, return candidates in an error rather than relying on elicitation, which not every client supports ([7][s7], [13][s13]).
10. **Error messages tell the Agent how to fix its call.**
    Validation and business-rule failures come back as tool results with `isError: true`, not as protocol errors ([10][s10], [15][s15]).
    The message says what was wrong, lists the valid values, shows a corrected call, and includes today's date when a date was wrong ([1][s1], [6][s6], [10][s10]).
11. **The Owner's vocabulary goes into names, descriptions and server instructions.**
    Tool names use glossary nouns (`action`, `project`, `context`, `inbox`) and never "task" or "todo", because Claude Code has built-in `TaskCreate`, `TaskList`, `TaskUpdate` and `TodoWrite` tools ([8][s8]).
    Each description starts with "Use this when ...", quotes the Owner's phrases from the map, lists the German UI labels as synonyms near the start, and says when not to use the tool and how it differs from its neighbors ([5][s5], [7][s7], [21][s21]).
    The server `instructions` hold a compact glossary, the Owner's phrases, and what Agents may not do, with the first 512 characters readable on their own ([12][s12], [17][s17], [19][s19]).
12. **Honest annotations on every tool.**
    Read tools: `readOnlyHint: true`.
    Capture and create tools: `destructiveHint: false`.
    Tools that change existing Actions or Projects, and undo: `destructiveHint: true`, plus `idempotentHint: true` where it holds.
    All tools: `openWorldHint: false` and a `title` ([6][s6], [15][s15], [16][s16], [22][s22]).
    Do not under-declare to save prompts; the Owner can pre-approve tools in each client ([9][s9], [19][s19]).
13. **Measure it.**
    Build a fixed set of test prompts from the Owner's phrases: direct, indirect, and negative (requests that must not touch ProductivityPad).
    Track whether the right tool was called and whether one was called when it should have been, plus calls and tokens per request, in Claude Code, ChatGPT and Dot ([1][s1], [21][s21]).
    This gives the map's open item "Agent tests" a concrete starting point.

### Starting tool set for #14

This sketch applies the recommendations above; #14 decides the final set **(opinion)**.
All tools carry `openWorldHint: false`.

| Tool | Use it when | `readOnlyHint` | `destructiveHint` | `idempotentHint` |
| --- | --- | --- | --- | --- |
| `get_overview` | Starting a conversation; resolving Context or Project names; "what's on my plate?" | true | (n/a) | true |
| `find_actions` | Finding Actions by text and filters; reading full detail of known ids | true | (n/a) | true |
| `find_projects` | Finding Projects by text or state, optionally with their Actions | true | (n/a) | true |
| `capture_to_inbox` | "Add X to my to-do list / my to-do's": Inbox, title and note only, several at once | false | false | false |
| `add_actions` | Creating Actions that are already clarified, on Next, Waiting For or Someday/Maybe, with Project, Context, dates or Delegate | false | false | false |
| `update_actions` | Any change to existing Actions: List (including Done and restoring), Project, Context, Due date, Defer date, Delegate, title, note, position | false | true | true |
| `add_project` | A new Project with its Outcome and, optionally, its first Actions in the same call | false | false | false |
| `update_project` | Renaming, Outcome, state (active, someday, done, with an explicit choice for open Actions), dates | false | true | true |
| `undo_change` | "Undo that": reverses one earlier change by its change id | false | true | true |

Leaving tools out is part of the design.
No tool deletes anything permanently, runs the Weekly Review, or creates, renames or deletes Contexts, because Agents may not do those things (map #2).
The server instructions say so, so an Agent tells the Owner instead of improvising a workaround **(opinion)**.
`capture_to_inbox` is the only way to create an Action on the Inbox, and `add_actions` requires one of the other Lists.
So the two creation tools never overlap, and "add X to my to-do list" cannot file anything beyond the Inbox ([4][s4], [18][s18]).
Which List "put it on hold" means is still open in #14.

## Evidence

### 1. Tool granularity: a few general tools or many specific ones

**What the vendors say.**

- Anthropic: "More tools don't always lead to better outcomes."
  Build a few thoughtful tools for high-impact workflows, let one tool do several discrete operations (a `schedule_event` instead of `list_users`, `list_events` and `create_event`), and note that "Too many tools or overlapping tools can also distract agents from pursuing efficient strategies" ([1][s1]).
- Anthropic names "bloated tool sets that cover too much functionality or lead to ambiguous decision points about which tool to use" as one of the most common failure modes.
  It adds: "If a human engineer can't definitively say which tool should be used in a given situation, an AI agent can't be expected to do better" ([2][s2]).
- Anthropic's tool-definition docs say "Consolidate related operations into fewer tools", for example one tool with an `action` parameter instead of `create_pr`, `review_pr` and `merge_pr`, because "Fewer, more capable tools reduce selection ambiguity" ([5][s5]).
- Anthropic's connector directory rejects a single tool that does both safe and unsafe operations, such as a catch-all `api_request` with a `method` parameter.
  It asks for read-only tools apart from write tools, "Ideally, split write operations further by action type: create, update, and delete" ([6][s6]).
- OpenAI: "Aim for fewer than 20 functions available at the start of a turn at any one time, though this is just a soft suggestion."
  Also "Combine functions that are always called in sequence", "Use enums and object structure to prevent invalid states", and "Pass the intern test" ([18][s18]).
- OpenAI Apps SDK: group operations that form one coherent action, "and split them when they differ in permissions, risk, or confirmation needs", separate reads from writes, and "Test whether two similar tools have overlapping descriptions that could confuse selection" ([20][s20]).
- OpenAI's archived o3/o4-mini guide (May 2025) calls "fewer than ~100 tools and fewer than ~20 arguments per tool" in-distribution and warns: "If multiple tools have overlapping purposes or vague descriptions, models may call the wrong one" ([23][s23]).

**What has been measured.**

- Anthropic: "The most common failures are wrong tool selection and incorrect parameters", especially with similar names such as `notification-send-user` and `notification-send-channel` ([3][s3]).
  With large tool libraries, its Tool Search Tool raised MCP evaluation accuracy from 49% to 74% for Opus 4 and from 79.5% to 88.1% for Opus 4.5.
  The same post says tool search helps little with fewer than 10 tools ([3][s3]).
- RAG-MCP (research, _secondary_) reports tool-selection accuracy of 13.62% for its baseline on a large pool of MCP tools, against 43.13% when only the relevant tools are retrieved into the prompt ([31][s31]).
- "Less is More" (research, _secondary_) found that offering fewer tools improves function calling of small models on edge devices ([32][s32]).
- These numbers concern libraries of dozens to hundreds of tools.
  None of the sources measured a set of about ten non-overlapping tools; the vendors' guidance suggests such a set is well within the safe range ([3][s3], [18][s18], [23][s23]) **(opinion)**.

**What practitioners did** (_secondary_).

- GitHub merged single-purpose tools into tools such as `issue_read` and `issue_write` that take a `method` parameter, claiming leaner configurations and clearer reasoning, but published no measurements ([30][s30]).
- Todoist's MCP server uses "specialized workflow tools instead of 30+ API-endpoint tools" and takes arrays so that one call can add many items ([29][s29]).

**How clients tie tool boundaries to permissions.**

- Claude Code permission rules name MCP tools one by one (`mcp__<server>__<tool>`) or per server ([9][s9]).
- ChatGPT can remember an approve or deny choice "for a given tool for a conversation" ([19][s19]).
- A tool is therefore also the unit the Owner approves.
  Mixing reads and writes in one tool would force a prompt on every read or allow every write without one **(opinion)**.

**Synthesis for ProductivityPad (opinion).**
The domain is small and closed: five Lists, Projects, Contexts and one Weekly Review state ([34][s34]).
About ten tools stay well below every threshold above, so the design effort should go into removing overlap.
The Owner's phrases show where overlap would hurt: "mark it as delegated" sets the Context _Deligieren_, while "I gave it to Anna" moves the Action to Waiting For with Delegate Anna (map #2).
These are different operations on the same Action, and they need clearly different parameters in one update tool, not two tools with similar names.
Capture is the exception that earns its own tool: the Owner wants "add X to my to-do list" to mean the Inbox "and nothing else", and a tool whose input has only a title and a note cannot file anything else ([4][s4], [18][s18]).

### 2. Lookup: text search, filters, and resolving names

**Search beats list-everything.**

- Anthropic: listing everything wastes the Agent's limited context, so offer `search_contacts` rather than `list_contacts` ([1][s1]).
- Anthropic recommends tools that gather related information in one call, such as `get_customer_context` and a `search_logs` that "only returns relevant log lines and some surrounding context" ([1][s1]).
- Todoist's `find-tasks` combines free text with filters (project, section, user, labels, saved filters), uses a default scope, and pages with a cursor ([29][s29], _secondary_).
  Its `get-overview` returns the structure of projects and sections without tasks, for navigation ([29][s29]).
- The current app already searches this way: a case-insensitive substring match over an Action's title, note, Delegate, Project name, Context name and List name ([34][s34]).

**Names versus ids.**

- Anthropic: agents handle natural-language names "significantly more successfully than they do with cryptic identifiers", and "merely resolving arbitrary alphanumeric UUIDs to more semantically meaningful and interpretable language (or even a 0-indexed ID scheme)" improves retrieval precision by reducing hallucinations ([1][s1]).
- Anthropic's docs ask for "semantic, stable identifiers (for example, slugs or UUIDs) rather than opaque internal references" ([5][s5]).
- OpenAI: "Use explicit inputs", without relying on the model to guess identifiers, and "Return stable identifiers and enough structured information for follow-up calls" ([20][s20]).
- Todoist accepts a user ID, name or email for its responsible-user parameter, matches labels by name while ignoring case and accents, and raises an error listing the candidates when a user reference is ambiguous ([29][s29], _secondary_).
- Today's app ids are a type letter, a timestamp and random characters, such as `i_` plus base36 text ([34][s34]).
  They are stable but hard to copy correctly; short typed ids would follow Anthropic's finding better **(opinion)**.

**Tolerant matching.**

- PostgreSQL's `pg_trgm` scores the similarity of two strings from 0 to 1 by shared three-character groups, has a default threshold of 0.3, and offers GIN and GiST indexes for fast similarity, `LIKE` and `ILIKE` searches ([33][s33]).
  Any database chosen in another ticket needs an equivalent; this is one example.
- Todoist's zero-result hints tell the Agent to "Verify spelling and try partial words" or "Try broader search terms" ([29][s29], _secondary_).
- The map gives a real case: one Context is spelled _Deligieren_, while the standard German spelling is "Delegieren" (map #2).
  An Agent that writes the standard spelling must still reach that Context, and the response should show which Context was used **(opinion)**.

**Where the list of Contexts should live (opinion).**
There are few Contexts and only the Owner changes them, so `get_overview` should return all of them and every Context error should list them.
Putting the Owner's Context names into tool schemas as an `enum` would make invalid names impossible, but it would also put the Owner's data into the tool definitions.
Those definitions are cached by clients: in ChatGPT workspaces a live tool definition that no longer matches the saved snapshot can make calls fail until an admin refreshes it ([24][s24]).
Keep schemas stable and resolve names at call time.

**Proposed rule set (opinion).**

1. Normalize: trim, collapse spaces, case-fold, strip accents, and fold German letters (ä to ae, ö to oe, ü to ue, ß to ss) on both sides.
2. An id or a unique exact normalized match resolves directly.
3. Otherwise rank fuzzy matches.
   A write resolves only if exactly one candidate passes a high threshold and clearly beats the runner-up; the response then says "Context 'Delegieren' resolved to 'Deligieren'".
4. Otherwise return `isError: true` with up to five candidates (id, name, and for Projects their state), and let the Agent ask the Owner in the chat.
5. Searches may rank fuzzy matches freely, because reading something wrong costs much less than writing something wrong.

### 3. Response shape: few tokens, rarely a second call

- Anthropic: return high-signal fields such as names rather than UUIDs or MIME types, and offer a `response_format` choice between "concise" and "detailed".
  In its example the concise response used 72 tokens against 206, about a third ([1][s1]).
- Anthropic: use "some combination of pagination, range selection, filtering, and/or truncation" with sensible defaults, and "If you choose to truncate responses, be sure to steer agents with helpful instructions" ([1][s1]).
- Anthropic notes that the structure of a response (XML, JSON or Markdown) can change evaluation performance, and that "there is no one-size-fits-all solution" ([1][s1]).
- Anthropic's docs: return "only the fields Claude needs to reason about its next step"; "Bloated responses waste context" ([5][s5]).
- Anthropic's connector review: "Keep responses reasonably sized for the task", with no full database dump when a summary was requested ([6][s6]).
- Claude Code warns at 10,000 tokens of MCP output, caps it at 25,000 tokens by default, and saves text results over 50,000 characters to a file, putting only a file reference in the conversation ([7][s7]).
  Error text over about 11,000 characters keeps only the first and last 5,000 characters ([7][s7]).
- MCP: a tool may return `structuredContent` that matches an `outputSchema`, and "For backwards compatibility, a tool that returns structured content SHOULD also return the serialized JSON in a TextContent block" ([10][s10]).
- OpenAI Apps SDK: "Only `structuredContent` and `content` appear in the conversation transcript"; `_meta` is hidden from the model; "Keep fields concise; the model reads them verbatim" ([22][s22]).
  So in ChatGPT the model may read the same data twice when both fields carry it, which is one more reason to keep payloads small **(opinion)**.
- Todoist returns structured data and human-readable text with next-step suggestions, and its overview is a Markdown outline ([29][s29], _secondary_).

**Proposed shape (opinion).**

- One concise Action row: id, title, List, Project (name), Context (name), Due date, Defer date, Delegate, and a flag for a note; empty fields are left out.
- `detail: "full"` adds the note, the creation date, Delegated on, the date the Action moved to Done, and the List it came from.
- Lists return `total`, `returned`, and on truncation a sentence such as "Showing 25 of 140; filter by List or Project to narrow."
- Dates are ISO 8601 (`2026-12-05`); the overview and any date error include today's date in the Owner's time zone, as the MCP specification's own error example does ([10][s10]).
- Writes return the changed rows, the old and new value of each changed field, a `change_id` for undo, and warnings the UI shows today.
  One example is an active Project left without a Next Action, which the app already flags ([34][s34]).
- Start with compact JSON in both `structuredContent` and the text block, as the specification asks, then measure tokens per request in each client and adjust ([1][s1], [10][s10]).

### 4. Writes: idempotency, confirmations, partial failure, errors

**Idempotency and retries.**

- MCP defines `idempotentHint: true` as "calling the tool repeatedly with the same arguments will have no additional effect on its environment"; the default is false ([15][s15]).
- MCP 2026-07-28 removed resumable streams: "A broken response stream loses the in-flight request; clients MUST re-issue it as a new request with a new request ID" ([11][s11]).
  Closing the response stream counts as cancelling the request ([35][s35]), but a write may already have happened on the server by then **(opinion)**.
- Claude Code resends a call that was pending when a connection closed, once, but only for tools marked `idempotentHint` or `readOnlyHint`; other calls can fail with "connection closed before the tool call was answered" ([7][s7]).
- Stripe's idempotency keys: the server saves the first response for a key and replays it on retries, rejects a reused key with different parameters, and may prune keys after 24 hours ([28][s28]).
- Google's AIP-155: request ids "should be optional", should accept UUIDs, and on a duplicate "the server should return the response for the previously successful request" ([26][s26]).
- OpenAI's example of a call shape that allows invalid states is `toggle_light(on: bool, off: bool)` ([18][s18]).
  A tool that sets a value avoids that problem and is idempotent by construction **(opinion)**.

**Confirmations and previews.**

- MCP: "there SHOULD always be a human in the loop with the ability to deny tool invocations", and clients SHOULD "Prompt for user confirmation on sensitive operations" ([10][s10]).
- ChatGPT developer mode: "Write actions by default require confirmation"; it respects `readOnlyHint`, and tools without it count as write actions ([19][s19]).
  The help center adds that ChatGPT may ask before write actions and may block some high-risk actions ([24][s24]).
- OpenAI Dots "start with built-in rules for when to act independently and when to ask for approval", and the Owner can add rules that allow, require approval for, or block specific actions ([25][s25]).
- Claude Code's permission rules allow, ask for or deny each MCP tool by name ([9][s9]), and `_meta["anthropic/requiresUserInteraction"]` forces a prompt on every call of a tool ([7][s7]).
- MCP 2026-07-28 describes, as non-normative guidance, server-minted handles passed as ordinary tool arguments for state that spans calls ([10][s10]).
  A preview could return such a handle for a later "commit" call, at the cost of a second call.
- Servers can ask the Owner for input mid-call through elicitation, sent as an `InputRequiredResult`.
  Servers "MUST NOT send an `inputRequests` that the client has not declared support for" and "MUST NOT assume that clients will fulfill" it ([13][s13]).
  Claude Code supports form elicitation in interactive terminal sessions ([7][s7]); support in ChatGPT and Dots is not documented in the sources found.
- The current app asks in a dialog whether to complete a Project's open Actions when the Project is completed ([34][s34]).

**Partial failure.**

- Google AIP-233: "Synchronous batch create must be atomic."
  Partial success is allowed only as an opt-in on long-running operations, which report failures by request index ([27][s27]).
- Todoist settles each item of a batch on its own and lists failures in a `failures` array.
  Its tests explain why it does not throw instead: throwing "hides the items that were written", which can lead to a retry that writes them twice ([29][s29], _secondary_).
- Todoist calls a remote API and cannot make a batch atomic; ProductivityPad owns its database, so it can run each call in one transaction, which removes the hazard Todoist describes **(opinion)**.

**Error messages.**

- MCP: input validation errors and business-logic errors are tool execution errors with `isError: true`, which "contain actionable feedback that language models can use to self-correct"; protocol errors are "less likely to result in successful recovery" ([10][s10]).
  The schema adds that tool errors reported as protocol errors would leave the LLM unable to "see that an error occurred and self-correct" ([15][s15]).
- The specification's own example of an input validation error includes the current date ([10][s10]):

  ```text
  Invalid departure date: must be in the future. Current date is 08/08/2025.
  ```

- Anthropic: prompt-engineer error responses to "clearly communicate specific and actionable improvements, rather than opaque error codes or tracebacks" ([1][s1]).
- Anthropic's connector review fails "generic errors such as 'Internal Server Error' or 'Bad Request' with no detail" and asks servers to "return actionable error messages rather than silently accepting invalid data" ([6][s6]).
- Anthropic's "poka-yoke" advice: change the arguments so mistakes are harder to make, as when requiring absolute file paths removed a class of SWE-bench errors ([4][s4]).

**Example errors for ProductivityPad (opinion).**
The Context and Project names below are made up for illustration.

```text
No Context named 'Weekend'. Contexts are: Myself, Deligieren, ... (all of them). Only the Owner can create Contexts; ask the Owner, or call again with one of these names.
Project 'Renovation' matches 2 Projects: P-17 'Renovation 2025' (done), P-31 'Renovation 2026' (active). Call again with project_id.
Defer date 2026-11-30 is in the past (today is 2026-12-03). Use a later date, or leave defer_date out.
Nothing was changed. Item 3 ('Call bank'): 'waiting' is not a List; use one of inbox, next, waiting_for, someday_maybe, done.
```

### 5. Domain vocabulary and the Owner's phrasing in descriptions

**Descriptions are the main lever.**

- Anthropic: descriptions are "by far the most important factor in tool performance"; they should cover what the tool does, when to use it and when not, what each parameter means, and caveats, in "at least 3-4 sentences" ([5][s5]).
- Anthropic: describe a tool as you would "to a new hire on your team", make implicit context explicit, including "niche terminology", and use unambiguous parameter names such as `user_id` rather than `user` ([1][s1]).
  Refining tool descriptions helped Claude Sonnet 3.5 reach state of the art on SWE-bench Verified ([1][s1]).
- OpenAI: explicitly describe the purpose of the function and of each parameter and its format, and include examples and edge cases, noting that examples "may hurt performance for reasoning models" ([18][s18]).
- OpenAI: begin descriptions with "Use this when..." and state the cases the tool must not handle ([21][s21]); developer mode recommends the same pattern ([19][s19]).
- JSON Schema cannot express usage patterns such as date formats or id conventions; Anthropic's `input_examples` raised accuracy on complex parameters from 72% to 90% ([3][s3]).
  `input_examples` is a Claude API field, not an MCP one ([5][s5]), so an MCP server has to put such examples into the description text **(opinion)**.

**Server instructions carry what spans tools.**

- MCP's `server/discover` result has an optional `instructions` field: "natural-language guidance for LLMs on how to use this server effectively" ([12][s12]).
- The MCP blog recommends instructions for relationships between tools, workflows and constraints, and warns against repeating the tool descriptions.
  In a small test (40 sessions), following a three-step workflow rose from 60% to 85% with instructions overall, from 20% to 80% for GPT-5-Mini, while Claude Sonnet 4 went from 100% to 90% ([17][s17]).
- GitHub's MCP server added instructions that work "like a system prompt" ([30][s30], _secondary_).
- OpenAI recommends the MCP `instructions` field for guidance that applies to the whole server, keeping "the first 512 characters self-contained" ([19][s19]).
- In Claude Code, tool search is on by default and "Only tool names and server instructions load at session start".
  Server instructions tell Claude when to search for the server's tools.
  Instructions are cut at 4,096 characters and deferred tool descriptions at 16,384, and the search reads only the start of a description, "so put the words Claude would search for near the start" ([7][s7]).

**Collisions with the harness's own vocabulary.**

- Claude Code has built-in `TaskCreate`, `TaskGet`, `TaskList`, `TaskUpdate` and `TodoWrite` tools on some models ([8][s8]).
  "Add X to my to-do list" could therefore land in the Agent's own session checklist instead of ProductivityPad **(opinion)**.
- Anthropic's connector review rejects descriptions that "Interfere with Claude calling other tools" or tell Claude how to behave beyond the tool's function ([6][s6]).
  The ProductivityPad server is private and not submitted there, but that rule marks such text as prompt-injection-like.
  Steering away from the harness's todo tools therefore belongs in the Owner's own client instructions (CLAUDE.md, ChatGPT custom instructions, Dot rules), not in tool descriptions **(opinion)**.

**Proposed vocabulary rules (opinion).**

- Tool and parameter names use glossary terms: `action`, `project`, `context`, `inbox`, `next`, `waiting_for`, `someday_maybe`, `done`, `due_date`, `defer_date`, `delegate`, `delegated_on`, `outcome`.
- Descriptions name the Owner's words early: "Actions (the Owner calls them tasks or to-dos)", plus the German UI labels: Eingang, Nächste Aktionen, Warten auf, Irgendwann/Vielleicht, Erledigt, Kontext, Projekt, Fällig, Wiedervorlage, Delegiert an.
- Each phrase from the map appears where it decides the call:
  - `capture_to_inbox`: Use this when the Owner says "add X to my to-do list" or "to my to-do's".
  - `update_actions`, parameter `context`: "assign it to me / to myself" means Context _Myself_; it never makes the Owner a Delegate.
  - `update_actions`, parameter `context`: "mark it as delegated" means Context _Deligieren_ and does not change the List.
  - `update_actions`, parameters `list` and `delegate`: "I gave it to Anna" means List Waiting For with Delegate Anna.
  - `update_actions`, parameter `list`: "mark it as next" means List Next.
  - Parameter `project` on the Action tools: "add it to project XYZ" means set the Project.
- The instructions (about 1,000 to 2,000 characters) give the glossary in one line per term, the phrase map, "call get_overview first", and the three limits: no permanent delete, no running the Weekly Review, Contexts are assign-only.

### 6. Read-only and destructive annotations

**Definitions** ([15][s15]; MCP 2026-07-28 lists no change to them in its changelog [11][s11]).

- `readOnlyHint` (default false): "If true, the tool does not modify its environment."
- `destructiveHint` (default true, only meaningful when not read-only): if true, the tool "may perform destructive updates"; if false, it "performs only additive updates".
- `idempotentHint` (default false): repeated calls with the same arguments have no additional effect.
- `openWorldHint` (default true): whether the tool reaches "an 'open world' of external entities"; a memory tool's world is closed.
- "Clients should never make tool use decisions based on ToolAnnotations received from untrusted servers" ([15][s15]); clients "MUST consider tool annotations to be untrusted unless they come from trusted servers" ([10][s10]).

**How clients and reviewers use them.**

- The MCP blog: a trusted server's read-only tool "might be auto-approved", a destructive one "gets a confirmation step"; set hints explicitly, for example `destructiveHint: false` on additive operations and `openWorldHint: false` on closed-domain tools ([16][s16]).
- ChatGPT respects `readOnlyHint` and treats tools without it as writes that need confirmation ([19][s19]).
- OpenAI Apps SDK requires `readOnlyHint`, `destructiveHint` and `openWorldHint`; `destructiveHint` tells the host "to elicit explicit approval first" ([22][s22]).
  `openWorldHint` is false for "a bounded private account or workspace, even if externally hosted" ([21][s21]).
- Anthropic's directory requires a `title` and the applicable hint on every tool, `destructiveHint: true` "for tools that modify or delete data", and says read-only tools "can run without per-call confirmation" depending on settings ([6][s6]).
- Claude Code runs read-only tools in parallel with other read-only calls and retries idempotent or read-only calls once after a dropped connection ([7][s7]).

**Conflict.**
The sources disagree on what "destructive" means.
The MCP schema contrasts destructive with additive ([15][s15]), and Anthropic's directory says modifying data is destructive ([6][s6]).
The Apps SDK reference says "may delete or overwrite user data" ([22][s22]), while its planning page says "irreversible or difficult to reverse outcomes" ([20][s20]).
Every ProductivityPad change can be undone, so the planning page's reading would allow `destructiveHint: false` on updates; the others would not.
**Recommendation (opinion):** mark every tool that changes existing Actions or Projects, and `undo_change`, as `destructiveHint: true`, since all sources accept that reading.
The extra confirmation can be pre-approved by the Owner in each client ([9][s9], [19][s19], [25][s25]).

### 7. Client facts that constrain the design

- **Claude Code**: tool search defers tool definitions by default, so names and server instructions decide whether the tools are found ([7][s7]).
  MCP output is capped at 25,000 tokens by default ([7][s7]).
  Tool names appear as `mcp__<server>__<tool>`, and a full name over 128 characters is left out ([7][s7], [9][s9]).
- **ChatGPT**: OpenAI's help center (checked 2026-12-03) says custom MCP connections with "full MCP" are available to Business and Enterprise/Edu "on ChatGPT web", that "Pro users can connect custom MCP servers with read/fetch permissions", and that mobile is not supported ([24][s24]).
  It says nothing about the Mac app.
  If this holds, ChatGPT for Mac on a personal plan might only read ProductivityPad; the map should check this before relying on ChatGPT for writes.
- **Dot**: OpenAI's Dots (announced 2026-09-29) connect to apps "Through our ecosystem of plugins", use the apps the Owner connected, and decide by built-in and custom rules when to ask for approval ([25][s25]).
  The announcement does not mention MCP or tool annotations.
- **MCP 2026-07-28** makes the protocol stateless (no `initialize` handshake), moves `instructions` to `server/discover`, and asks servers to return tools "in a deterministic order" to help prompt caching ([11][s11], [12][s12], [10][s10]).
  A server may serve both the new revision and clients that still use the 2025-11-25 `initialize` handshake ([36][s36]); which revision each target client speaks was not checked here.
- **Resources** are "application-driven", so the host decides whether the model sees them ([14][s14]).
  Everything an Agent must reach on its own, such as the overview, should therefore be a tool and not only a resource **(opinion)**.

## Sources

1. Anthropic Engineering, "Writing effective tools for agents - with agents", 2025-09-11. <https://www.anthropic.com/engineering/writing-tools-for-agents>
2. Anthropic Engineering, "Effective context engineering for AI agents", 2025-09-29. <https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents>
3. Anthropic Engineering, "Introducing advanced tool use on the Claude Developer Platform", 2025-11-24. <https://www.anthropic.com/engineering/advanced-tool-use>
4. Anthropic Engineering, "Building effective agents", Appendix 2 "Prompt engineering your tools", 2024-12-19. <https://www.anthropic.com/engineering/building-effective-agents>
5. Claude Developer Platform docs, "Define tools" (best practices for tool definitions, `input_examples`). <https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools>
6. Claude docs, "Connector pre-submission checklist" (directory review criteria). <https://claude.com/docs/connectors/building/review-criteria>
7. Claude Code docs, "Connect Claude Code to tools via MCP" (output limits, tool search, annotations, elicitation). <https://code.claude.com/docs/en/mcp>
8. Claude Code docs, "Tools reference" (built-in Task and TodoWrite tools). <https://code.claude.com/docs/en/tools-reference>
9. Claude Code docs, "Permissions" (MCP permission rules). <https://code.claude.com/docs/en/permissions>
10. MCP specification 2026-07-28, "Tools". <https://modelcontextprotocol.io/specification/2026-07-28/server/tools>
11. MCP specification 2026-07-28, "Key Changes" (changelog). <https://modelcontextprotocol.io/specification/2026-07-28/changelog>
12. MCP specification 2026-07-28, "Discovery" (`instructions`). <https://modelcontextprotocol.io/specification/2026-07-28/server/discover>
13. MCP specification 2026-07-28, "Multi Round-Trip Requests". <https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr>
14. MCP specification 2026-07-28, "Resources". <https://modelcontextprotocol.io/specification/2026-07-28/server/resources>
15. MCP schema 2025-11-25, `ToolAnnotations` and `CallToolResult`. <https://modelcontextprotocol.io/specification/2025-11-25/schema>
16. MCP Blog, "Tool Annotations as Risk Vocabulary: What Hints Can and Can't Do", 2026-03-16. <https://blog.modelcontextprotocol.io/posts/2026-03-16-tool-annotations/>
17. MCP Blog, server instructions post, 2025-11-03. <https://blog.modelcontextprotocol.io/posts/2025-11-03-using-server-instructions/>
18. OpenAI API docs, "Function calling" (best practices for defining functions). <https://developers.openai.com/api/docs/guides/function-calling>
19. OpenAI API docs, "Developer mode". <https://developers.openai.com/api/docs/guides/developer-mode>
20. OpenAI Apps SDK, "Plan your tools". <https://developers.openai.com/apps-sdk/plan/tools>
21. OpenAI Apps SDK, "Optimize metadata". <https://developers.openai.com/apps-sdk/guides/optimize-metadata>
22. OpenAI Apps SDK, "Reference" (annotations, `structuredContent`, `_meta`). <https://developers.openai.com/apps-sdk/reference>
23. OpenAI Cookbook, "o3/o4-mini Function Calling Guide", May 2025, archived. <https://developers.openai.com/cookbook/examples/o-series/o3o4-mini_prompting_guide>
24. OpenAI Help Center, "Connecting custom MCP servers in ChatGPT", read 2026-12-03. <https://help.openai.com/en/articles/12584461-developer-mode-and-full-mcp-connectors-in-chatgpt>
25. OpenAI, "Introducing Dots", 2026-09-29. <https://openai.com/index/introducing-dots/>
26. Google API Improvement Proposals, AIP-155 "Request identification". <https://google.aip.dev/155>
27. Google API Improvement Proposals, AIP-233 "Batch methods: Create". <https://google.aip.dev/233>
28. Stripe API reference, "Idempotent requests". <https://docs.stripe.com/api/idempotent_requests>
29. _Secondary_: Todoist MCP server source (`docs/tool-design.md`, `src/tools/find-tasks.ts`, `add-tasks.ts`, `get-overview.ts`, `batch-failures-contract.test.ts`). <https://github.com/todoist/todoist-mcp>
30. _Secondary_: GitHub Changelog, "GitHub MCP server now comes with server instructions, better tools, and more", 2025-10-29. <https://blog.github.com/changelog/2025-10-29-github-mcp-server-now-comes-with-server-instructions-better-tools-and-more/>
31. _Secondary_: Gan and Sun, "RAG-MCP: Mitigating Prompt Bloat in LLM Tool Selection via Retrieval-Augmented Generation", arXiv:2505.03275, 2025. <https://arxiv.org/abs/2505.03275>
32. _Secondary_: Paramanayakam et al., "Less is More: Optimizing Function Calling for LLM Execution on Edge Devices", arXiv:2411.15399, 2024. <https://arxiv.org/abs/2411.15399>
33. PostgreSQL documentation, "pg_trgm". <https://www.postgresql.org/docs/current/pgtrgm.html>
34. This repository, `ProductivityPad_v3_redesign.html` (current data model: `newItem`, `normalize`, `setList`, `setProjStatus`, `viewSearch`, `delProj`, `warnP`).
35. MCP specification 2026-07-28, "Streamable HTTP" (cancellation). <https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http>
36. MCP specification 2026-07-28, "Versioning and Compatibility" (dual-era servers). <https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning>

[s1]: https://www.anthropic.com/engineering/writing-tools-for-agents
[s2]: https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
[s3]: https://www.anthropic.com/engineering/advanced-tool-use
[s4]: https://www.anthropic.com/engineering/building-effective-agents
[s5]: https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
[s6]: https://claude.com/docs/connectors/building/review-criteria
[s7]: https://code.claude.com/docs/en/mcp
[s8]: https://code.claude.com/docs/en/tools-reference
[s9]: https://code.claude.com/docs/en/permissions
[s10]: https://modelcontextprotocol.io/specification/2026-07-28/server/tools
[s11]: https://modelcontextprotocol.io/specification/2026-07-28/changelog
[s12]: https://modelcontextprotocol.io/specification/2026-07-28/server/discover
[s13]: https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr
[s14]: https://modelcontextprotocol.io/specification/2026-07-28/server/resources
[s15]: https://modelcontextprotocol.io/specification/2025-11-25/schema
[s16]: https://blog.modelcontextprotocol.io/posts/2026-03-16-tool-annotations/
[s17]: https://blog.modelcontextprotocol.io/posts/2025-11-03-using-server-instructions/
[s18]: https://developers.openai.com/api/docs/guides/function-calling
[s19]: https://developers.openai.com/api/docs/guides/developer-mode
[s20]: https://developers.openai.com/apps-sdk/plan/tools
[s21]: https://developers.openai.com/apps-sdk/guides/optimize-metadata
[s22]: https://developers.openai.com/apps-sdk/reference
[s23]: https://developers.openai.com/cookbook/examples/o-series/o3o4-mini_prompting_guide
[s24]: https://help.openai.com/en/articles/12584461-developer-mode-and-full-mcp-connectors-in-chatgpt
[s25]: https://openai.com/index/introducing-dots/
[s26]: https://google.aip.dev/155
[s27]: https://google.aip.dev/233
[s28]: https://docs.stripe.com/api/idempotent_requests
[s29]: https://github.com/todoist/todoist-mcp
[s30]: https://blog.github.com/changelog/2025-10-29-github-mcp-server-now-comes-with-server-instructions-better-tools-and-more/
[s31]: https://arxiv.org/abs/2505.03275
[s32]: https://arxiv.org/abs/2411.15399
[s33]: https://www.postgresql.org/docs/current/pgtrgm.html
[s34]: ../../ProductivityPad_v3_redesign.html
[s35]: https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http
[s36]: https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning
