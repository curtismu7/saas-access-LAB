# SaaS Access LAB

A simulation of Ping's SaaS Access Management release claims: just-in-time, time-bound access to GitHub, GitLab, Salesforce, Snowflake, Databricks and Google Workspace, requested, approved, removed automatically when the window closes, with a receipt for every grant and nightly drift detection, the same for people and for agents.

Tier: Demo
Repo: https://github.com/curtismu7/saas-access-LAB
Catalog: D104

**Tier: Demo.** Source: the Ping ID4AI Workforce H2 2026 deck, slide 51 (and 35), release 2026-11-02. **Every product claim is a Ping release claim, UNVERIFIED on our tenant.** Nothing here calls a real platform, chat tool, ticket system, identity provider or tenant, and nothing leaves your machine, with one exception: the AI Guard button on the Request tab sends a fixed sample request (the page does not show it) and a real bearer token to the tenant's AI gateway when `CENTRAL_AGENT_A2A_URL` and `CENTRAL_AGENT_A2A_BEARER` are set; its verdict is real.

## What is simulated

**Mock mode (default).** Everything runs offline in one process and is read-only. Six scripted scenarios (a warehouse role with two approval levels, self-approval refused, auto-approval by policy, two policies granting the same access, an agent and an engineer under one model, access granted outside Privilege) were run through the lab's own engine, and the tables the pages show are generated from that run (`server/src/mockTable.json`; a doctor check and a test fail if it drifts). Every write is refused with 409.

**Live mode (owner-run, still local).** The same engine acts on your own requests. Each of the six platforms holds real state in this process (repository collaborators and team members, group and project members, permission set assignments, role members, Unity Catalog privilege holders, admin role assignees). You move a **lab clock** (+15 minutes, +1 hour, +1 day), so expiry and the reaper run for real. The modal the page opens on says which mode you are in. Live never touches a platform, a chat tool or a ticket system; the one thing that can leave loopback is the AI Guard button, which sends a fixed sample request and a real token to the tenant's AI gateway when `CENTRAL_AGENT_A2A_URL` and `CENTRAL_AGENT_A2A_BEARER` are set (its verdict is real).

What it shows:

1. **Request.** Pick a platform, a resource, a level, a duration, a subject (human or agent), who is asking, a policy and a reason. The approval chain is shown before anything is created: who is routed to at each level and who is not allowed to act. A request with no expiry cannot be made. The policy is editable (level, window, approval window, chat channel, a different person at every level, the chain of one to three levels, auto-approval) and retirable.
2. **Approvals.** The inbox, with who is allowed. Act as any person (the lab has no sign-in) and try the wrong one: the requester, an agent, someone not routed to the level, or a notify-only channel. Slack and Mattermost carry Approve and Deny; Teams, Jira and ServiceNow only receive notifications and tickets (simulated outbox, never sent). Hitl switches decide where approvers are told.
3. **Timeline.** The lab clock, the grants with their receipts and reference counts, the live holdings, and the audit trail with a reaper-and-drift filter. The clock only moves forward.
4. **Drift.** Platform state against receipts. "Someone changes the platform by hand" grants or removes access outside Privilege; the reconcile (nightly at 02:00 lab time, or by the button) flags unrecorded, elevated and missing access, and an unrecorded or elevated finding can be revoked on the platform.
5. **Platforms.** The six platforms: what each grants, its auth METHOD name (never a credential: the lab holds none) and the platform's own state. A Sync switch for Databricks, Salesforce and Snowflake.
6. **Diagram.** ReactFlow, drawn from diagram-studio/1 data loaded by name: movable boxes, Simulate, speed, Reset (restores box positions). Two diagrams: request to removal; drift and reconcile.
7. **Talk track,** with a "Why it matters" entry (challenge, technical and business lines, marked as Ping claims). Also in `docs/talk-track.md`. Four vertical packs (airlines, finance, health, retail) change every name; **airlines (PingAir Airlines, a fictional airline) is the default**, and a saved choice of `finance`, `health` or `retail` keeps working. The airline name comes from the shared brand file `server/src/brand/airlineBrand.js` (copied unchanged from AI-DEMO-Standalone `shared/brand/`). A saved `customer.config.json` that sets `cast.brand` (for example to the older "AirGuard Airlines") still wins; delete that line, or the file, to see PingAir Airlines.

### What is lab-invented

The deck gives claims; the console swagger of 2026-10-31 (schema only) gives field names. Everything else here is the lab's own, and each field is tagged in the app as "console swagger name (schema only)", "lab reading" or "lab-invented" (a swagger name proves a field exists, not how it behaves):

- **Swagger names used as a lab reading.** In the app, a bare field name that exists in the console schema is tagged "console swagger name (schema only)"; beside the BEHAVIOUR the lab gives it, the tag is "lab reading". `Sync` (the schema gives it to the Databricks, Salesforce and Snowflake account objects; the lab reads it as "the reconcile reads this platform"), `Hitl` (Slack integration, Jira project, ServiceNow table; the lab uses it as where approval requests go), `ApproverNotifications`, `WorkspaceID`, `RetiredAt` and the approval fields (`RequiredApprovals`, `RequireDistinctApprovers`, `Approvers`, `ExpiresAt`, `NotifiedLevel`, `ApprovedBy`, `DeniedBy`, `DecidedAt`, `GrantID`, `JiraTicketID`, `ServiceNowTableRecordId`, `MsTeamsChannelMsgID` and others). They belong to agent approvals and to integration objects; reusing them for SaaS access requests is the lab's reading. `EnableSSO`, `SSOUrl`, `TokenOwner`, `Error`, `ParentTeamId` and `NotificationSetting` exist in the schema and are not modelled.
- **Everything about requests, grants, receipts, policies, drift findings and the audit trail.** The request and grant shapes, the grant statuses, the four approver roles, the 1 to 3 level chain, the auto-approval rule, the 7 day cap, the approval window, the highest-level and restore-to-what-it-was rules for reference counting, the reaper's 5 lab minute wake-up, the 02:00 nightly reconcile, the four finding kinds and the remediation.
- **The receipt hash chain.** Each receipt hashes its own id, kind, time, grant and body together with the hash of the one before, and a commitment (count and head hash) is kept beside the receipts and shown on the Timeline. Editing any field, reordering, or dropping the newest receipts is detected (verified from the receipts, not stored). Without a key or an anchor held somewhere else, anyone who can rewrite both the receipts and the commitment can forge the whole chain: write the head down if it matters. The product's receipt format is not public.
- **The platform call shapes** (a GitHub collaborator PUT, a Snowflake GRANT, a Unity Catalog PATCH and so on) on `.example` hosts. Illustrations of typical public API shapes; never sent. Authentication shows the method name only.
- **The roster, the verticals, the lab clock and who may ask** (the subject, or the subject's manager or an agent's custodian).

### Known limits of the model

- The deck lists team-to-repository (GitHub) and profiles (Salesforce); the lab does not model them (the first has a team as its subject, the second is single-valued and needs a swap-and-restore). GitHub Enterprise Server and self-managed GitLab are named, not modelled separately.
- A request is for at least 1 minute and at most the policy maximum (itself at most 10080 minutes, 7 days). A reason is at most 300 characters and a comment 200, counted as typed: one more is refused whole (`reason_too_long`, `comment_too_long`, HTTP 400) and never cut. Credential-shaped values are masked (see "Masking, and what it still misses" below). A workspace keeps at most 200 requests, 200 grants, 500 audit entries, 300 outbox entries and 400 platform entries: a full workspace refuses new work (Reset) instead of dropping anything. The clock moves forward only, at most 7 days per move. One answer shows at most 40 hops.
- The reaper wakes every 5 lab minutes and at the end of every move, so a removal inside a long move is stamped at the next wake-up (the lag is shown). The nightly reconcile runs once per night the clock crosses 02:00. Findings change only when a reconcile runs; the live diff does not wait.
- A grant starts when the last level approves. A policy edit applies to new requests only; a waiting request keeps the chain it was created with.
- A request whose levels cannot all be filled is refused up front, in the form and by the API: each level needs enough eligible approvers (never the requester, the subject or an agent), and under "a different person at every level" the levels must be able to pick people without sharing. A request that fits is created; if nobody acts it expires with its approval window.
- An edit to a policy applies to new requests. A request already waiting keeps its approval chain and its chat channel, but its level and window are checked against the live policy again when the last level approves: if the policy was narrowed in the meantime, that last approval is refused (`policy_no_longer_allows`) and the request stays pending.
- Access changed by hand over a live grant is judged against the grant: more is `elevated`, less is `reduced`, none is `missing`, and the reaper never removes an entry that was made by hand.
- A chat approval needs the Approve and Deny message that was sent to that approver for that level; the lab keeps that on the request, so the outbox (capped at 300 entries) rolling over does not take it away.
- State is per `X-Workspace` id, 500 workspaces and one hour of age at most, oldest evicted first. The lab listens on loopback only (its one outbound call is the AI Guard button's), but anything that can reach it can spray ids and evict another visitor's lab: a visitor's id is chosen by the page, not authenticated. An id that looks like a credential (24 or more hex characters, `sk-...`, `pw-...`, `token-...` and the like) is refused with HTTP 400 `bad_workspace` and never echoed; the page then makes a new id and asks once more.
- Self-approval is never a setting. The lab has no sign-in: you choose who acts, so you can try the wrong person.

### Masking, and what it still misses

**One masker.** Everything a visitor types is masked by the shared masker of the Ping standalone demo family, shared-masker 1.4.0 (commit `9bc664a`), copied unchanged into `server/src/shared/` (`mask.js`, `hygiene.js`; line 1 of each names the commit). The lab's own code is three small adapters: `server/src/credentials.js` (text), `server/src/mask.js` (the response mask) and `server/src/maskConfig.js` (what the lab writes itself and the masker would misread). **This is a heuristic, not a guarantee. Do not type a real credential into a lab.**

**Where it runs.** On the way in: a reason or a comment is masked, then control and bidi characters are deleted and whitespace collapsed, and it is never cut (one over 300 or 200 characters is refused whole). On the way out: every JSON answer, every string and every object key, passes through the response mask, hops and errors included. The mark is exactly `[masked]` and it replaces the keyword and its value together (`my password is hunter2xyz` becomes `my [masked]`). What it finds is listed in the shared README: keyword and value (`password`, `pw`, `token`, `secret`, `api key`... after `:`, `=`, `is`, a plain space or a dash), URL userinfo, `Authorization`/cookie lines, JWTs, vendor token prefixes (`ghp_`, `glpat-`, `sk-`, `AKIA`...), key blocks, 32+ character runs with a digit, look-alike and invisible characters inside a keyword, and percent, HTML-entity and backslash encodings (several rounds).

**The echo is stricter than the masker where the lab knows the shape.** In the hop pane (`hops[0].request.body`) an object key that is not a field name the lab takes is shown as `[masked]` (`[masked]#2`... for more than one), and a path id that is not `[a-z0-9-]` up to 40 characters is shown as `[masked]` and answered with the fixed 404. A workspace id that looks like a credential (`isCredentialId`, 24+ hex characters, `sk-`, `token-`... prefixes, or anything the masker flags) is `400 bad_workspace`, checked before a slot exists and never echoed. This is an allow-list, so it holds even for a secret the masker cannot recognise; free text (a reason, a comment) cannot be allow-listed, so it stays a masker matter.

**The false-positive trade-off.** The masker prefers to mask something that looks like a secret. It over-masks on purpose: `password=required` is masked (after `=` or `:` any value goes); after `cookie:` or `authorization:` the rest of that line goes (not the next line); `password abc123`, `token abc123` and `Basic Plan2025` (a keyword, a space, a word with a digit or a capital) are masked, while `my password is required`, `password reset`, `the token requirements` and `secret santa` stay readable. Three false positives the lab itself exposed, and what was done: (1) the story's first deck claim contains `personal access token; GitHub Enterprise Server supported`, which the masker reads as a token and its value; (2) the holdings key `github|gh-repo-core|human:dave.okoro` under the field name `key`; both are lab-written constants and are exempt by exact path (`claims.N.claim`, `state.holdings.N.key`, at the root of an answer only, so a visitor's echo can never match); (3) in the shared test data an array of unrelated sentences where one ends `secret santa is on Friday` and the next is `the api key rotation is due next week` masks the second one (a label and a value across two array items); the lab has no such array, and a test checks that every vertical's story, diagrams, Mock table and all 18 scenario replays come out of the response mask exactly as written. `key:key-refunds` is a plain name and stays readable.

**What it still misses (stated, and pinned by tests).** A bare word with no keyword and no recognisable shape. A one- or two-character secret after a keyword (`login: bob / x`, `password - x`): the masker takes values of 3 characters or more, so as free text these come back as typed (the same shapes with a path id or an object key are not echoed, see above). An unquoted passphrase of plain words (`passphrase: correct horse battery staple`; quoted, it is masked whole). A 48-character run of hex letters with no digit; a mixed run of 31 characters or fewer; `ghp_` with fewer than 16 characters after the prefix. A secret split by a zero-width character that has no keyword in front of it (the characters are left as typed, because deleting them could join the pieces of a plain word). Keywords in languages the shared masker does not list; encodings other than the ones it decodes. The full list is the "Known limits" of the shared README.

**Tests.** `server/test/corpus.test.js` runs the shared corpora through the adapter: 3,416 text probes (no secret survives `maskText` or `cleanFree`, nor as a response value or key), 338 structured probes (no secret survives the response mask), and all 1,926 ordinary strings come back unchanged. `server/test/sweep-http.test.js` types 180 of those probes (the first two of each of the 63 families and every 60th row) into every body field, nested key, object key, path segment, query, header and error path of every endpoint (over 10,000 calls), and checks every answer, the Live and Mock state afterwards and stdout/stderr. `server/test/named-leaks.test.js` has one test for each leak a review of the sibling labs named. A mutation run changed the adapter wiring and the HTTP edge in 42 ways; every one was caught by a test.

### What changed in the HTTP surface

- A missing static file (`/assets/missing.js`, `/favicon.ico`, `/robots.txt`, `/foo.map`, `/foo.svg`, `/sitemap.xml`, any dotfile) is a JSON `404 {"error":"not_found"}`, never `200 text/html`. The app shell answers only a GET or HEAD of a page address (`isPageAddress`): no extension, no dot segment, no empty segment, and not under `assets`, `static` or `api`, so **`/assets` and `/assets/` are a JSON 404** (they used to be the 200 page). A directory is not redirected (that page would echo the path).
- A wrong method on a known route is `405 {"error":"method_not_allowed"}` with an `Allow` header, from one route table (`ROUTES` in `server/src/app.js`; a test checks it against the registered routes). `POST /api/story` gives `Allow: GET, HEAD`; a write to `/` gives `Allow: GET, HEAD`. Any other write outside `/api` is the JSON 404, and the final 404 and error handlers answer fixed JSON, so Express's `Cannot POST /<path>` page never appears. Nothing the visitor typed is logged.
- A charset other than utf-8 on any request is `415 {"error":"unsupported_charset"}` (the value is never read into the answer or a log). `utf8` without the hyphen is refused too (the body parser does).
- A workspace id that looks like a credential is `400 bad_workspace` before any slot exists, never echoed; the page replaces a stored id the server refuses and retries once. A 404, a 405 and the info routes take no slot.
- A write whose body or path carries a text over 400 characters, a key over 80, a list over 20, an object over 40 keys or a nesting over 6 levels is refused whole with `413 payload_too_large` before anything runs (nothing is cut; the page cannot produce one). A reason over 300 or a comment over 200 characters is `400` and not cut.
- The browser logs every 4xx as a console message. The page keeps its deliberate refusals as HTTP 200 (`refusalsAs200`); the only 4xx the page itself can still provoke is one `400 bad_workspace` when it holds a stored workspace id the server refuses, followed by the retry.

## Run from a clone

### Postman

`postman/saas-access-lab.postman_collection.json` drives the mock surface without the UI: the story catalog (platforms, resources, levels, roles, limits), a valid access-request preview (manager requests for an engineer, with the approval routing back), the requester-not-allowed, unknown-resource and missing-request negatives, and the gateway-check 409 that marks the live-only boundary. No environment needed.

```
node ../../shared/postman/generator.mjs --spec postman/spec.json            # regenerate (never hand-edit the output)
npx newman run postman/saas-access-lab.postman_collection.json
```

Prerequisites: Node 26 or newer. Docker only if you use the Docker form. Mock mode works with no setup at all: no tenant, no credentials, no settings file.

```
git clone https://github.com/curtismu7/saas-access-LAB.git
cd saas-access-LAB
npm ci
npm run build
npm start
```

Open http://localhost:7250/. Or in one step: `./scripts/run.sh` (installs and builds if needed, runs the doctor, starts).

## Settings file

All standalone apps read one settings file, `~/Development/.env`, which must be mode 600. `STANDALONE_ENV` overrides its path. This lab needs none of it. It parses the file (`util.parseEnv`) and takes exactly one optional key; no other key from the file ever enters the server's environment:

- `SAL_LAB_MODE` (optional): `mock` (default) or `live`, the mode the page opens in. The header toggle cannot switch to Live (Real is not available), so Live opens only when this is `live`: without it, a request for `mode=live` (state, run panel, preview or any write) is refused `409 live_not_enabled`, and a saved browser choice of Live is ignored (the page opens in Mock). A bare `MODE` in the shared file is ignored, because it may belong to another app.

The shared file holds no `PORT`: the lab keeps its port default in code. Admin or worker credentials never belong in that file (they live in `~/.config/demo-kit/provisioning.json`), and this lab uses none. It holds no credential for any platform either. The doctor reports whether the file exists and its mode, and never prints a value.

## Ports, and what to do if the port is taken

```
Ports: saas-access-LAB listens on 7250 (set with PORT, default 7250).
Port range for this app: 7250-7299.

If the port is taken:
1. Find what is using it:
   lsof -iTCP:7250 -sTCP:LISTEN -n -P
2. If it is an old copy of this app, stop that process: kill <PID>.
3. If it is something else, stop it, or start this app on another port:
   PORT=<other port> npm start
4. Do not use 8080, 5173, 3000, 4000, 4400, 4510, 4600-4601, 18080, 19080 or 19090.
```

Other variables: `VITE_PORT` (Vite dev server, default 7251, `npm run dev -w web`), `HOST_PORT` (Docker host port, default 7250). Keep all of them inside 7250-7299.

## Mock and live modes

The header has a **Mock | Real** toggle on every page; Real is off with its reason, because this lab has no Real run mode, so the toggle cannot switch to Live. Live opens only when the lab starts with `SAL_LAB_MODE=live`. The modal the page opens on and the mode chip show the same mode (once per mode per browser session; Got it or Esc closes it). Mock reads tables generated from the engine (six scripted scenarios per vertical; a scenario picker on the Request tab) and is read-only: every write control is off and the API answers 409. Live drives this workspace's engine (one per vertical), keeps its requests, grants, receipts, platform state, outbox, audit trail and lab clock, and lets you edit the policies and the integrations.

## Run observability (rule 27)

The Request tab shows, under the scenarios and the Live actions, what each layer logged for the run. The panel is the shared run-observability component, vendored byte-for-byte (`scripts/run-observability.pin.test.mjs` checks the pin).

- **Where the logs live:** this lab writes one stdout line per Live decision: `<time> saas-access-lab decision step=... actor=... result=passed|stopped|unclear run=...`. Mock rows are not written to any log.
- **Where they stream:** not shipped today. `shared/ping-log-collector/vector.yaml` does not list this lab's container.
- **What the rows are:** decisions of this lab's own policy engine (a stand-in for the request, approval and reaper steps of a Privilege workflow), not a Ping product. Mock rows (`simulated`) are what the mock computed when its table was built. Live rows (`response`) are the lab's own answers, and each also has its stdout line.
- **Not logged, and why:** person (no sign-in step), agent (no token exchange), Authorize (no such step), agent gateway (no gateway in front of the platforms), resource server (the platforms are simulated and no platform log exists). Configuration changes (policies, integrations, sync) are not decisions and leave no row.
- **Time:** when the lab computed the row. Mock rows carry the lab clock, which is not wall time.
- **Limits:** a Live run keeps its newest 500 rows (`truncated` is set when older rows go). A request that fails validation begins no run.
- The lab reads no log and calls no product. Nothing here names a `RUN_OBS_` variable.

## Health, doctor and reset

```
npm run doctor   # 20 checks, including one real request-approve-expire cycle through the HTTP API; PORT=7259 npm run doctor to use a spare port
npm run reset    # clears the default workspace (requests, grants, receipts, platform state, outbox, audit trail, clock, edited policies); the UI Reset also restores the diagram
```

`GET /api/health` returns `demo-health/1`. **Refusals as data (the page's contract).** Every write answers with the whole fresh state and the raw hops. A refusal by the engine (self-approval, an expired request, a bad duration) is HTTP 403, 404, 409 or 400 with `ok: false` and an error code; the page sends `refusalsAs200: true`, which turns only those engine refusals into HTTP 200 with `ok: false`, so a browser does not log a deliberate refusal as a failed request. The page treats a write as a success only when the body says `ok: true`. The flag changes nothing else: the Host check, same-origin writes, an unknown mode, an unknown field, a malformed body and every Mock write (409) stay real 4xx errors, and a cross-origin page cannot use it. The workspace id comes in `X-Workspace`; every hop carries a W3C `traceparent`, and every write answers with the raw hops, including the simulated platform calls and notifications. Presenter mode: press `P` (Esc leaves); the claim tag on every tab stays. `npm run mock-table`, `npm run talk-track` and `npm run content-pack` regenerate the generated files. See `docs/safety.md`.

## Docker (optional)

```
HOST_PORT=7250 docker compose up --build -d
```

The container publishes to 127.0.0.1 only (a test pins it), runs as a non-root user with a read-only file system and no capabilities. Use OrbStack, not Docker Desktop. `SAL_LAB_MODE=live` opens the page in Live mode.

## Tests

```
npm test    # server (node --test), web (vitest, drives the UI against the real server), scripts
```

The shared checks are run by hand, because the scripts are not shipped into this repo's CI: `bash <AI-DEMO-Standalone>/scripts/check-drift.sh .`, `bash <AI-DEMO-Standalone>/scripts/check-css.sh .` and `node <demo-kit-base>/scripts/conformance.mjs . --new`. Conformance reports two rule-18 FAILs on purpose: the deferred SE k8s manifests, and a heuristic that greps for `process.env.MODE` (this lab reads `SAL_LAB_MODE` instead, because the shared settings file is read by every app).

On Node 26: 503 tests pass (289 server, 182 web, 32 scripts).

## Troubleshooting

- **The page says "Could not load the lab".** The server is not running, or it is on another port. Start it (`npm start`) and check `PORT`.
- **Port is taken.** See "Ports, and what to do if the port is taken" above.
- **`npm start` refuses to start.** Run `npm run doctor`; the first failing line says why (Node older than 26, a port outside 7250-7299, a drifting mock table).
- **A button is greyed out.** Mock is read-only. Live opens only when the lab starts with `SAL_LAB_MODE=live`; the header cannot switch to it.
- **A request is refused.** The message names the reason (a duration that is not a whole number, a level above the policy, nobody eligible to approve). Nothing is created by a refused request.
- **The mock table is out of date after an engine change.** Run `npm run mock-table`; the doctor and a test tell you when it drifts.

## Ownership

- Owner: the Ping demo family owner (Demo tier).
- License: MIT (see `LICENSE`).
- Found a problem? Open an issue on the repo.

## Not done

No SE k8s build (deferred by the owner, 2026-10-31). Catalog id D104 (assigned 2026-10-31, owner delegated the choice; not yet recorded in the standalone plan). Every product claim stays UNVERIFIED until it is measured on a tenant that has the release. Team-to-repository and Salesforce profiles are not modelled; the six platforms are in-process models, not the real products.

---

## Real mode: not available

The served app has no Real run mode. `GET /api/mode` always answers `source: "mock"` with `realAvailable: false`, `POST /api/mode` with `{"source":"real"}` is refused with `409 real_not_available`, and the Real option in the top menu is off with that reason. Nothing in the served app reads `SAL_GW_URL`, `SAL_GW_APPS` or `SAL_GW_KEY_<NAME>` or calls a PingOne Privilege gateway, whether or not they are set. The page's own "Live" mode is the lab's local engine (`SAL_LAB_MODE=live`), which is still a simulation.

`POST /api/gateway-check` is gated the same way: it answers `409 {error:'mock_mode'}` before any settings read or network access, even if the host of `SAL_GW_URL` is one netguard admits (`server/test/gateway-gate.test.js`). The page does not render the gateway-check card or its button unless `GET /api/mode` says Real is available, which it never does here, so the page never makes this call. The only real call the lab can make is the AI Guard button, described at the top.

The code for a gateway hop (an agent access key from the shared settings file calling a live Privilege gateway app: `tools/list`, then one refused `tools/call`) exists in `server/src/gatewayReal.js`, but no route of the served app uses it today.
