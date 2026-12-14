# STUDIO-AGENT-01 frozen synthetic benchmark

This is preparation for #34, not a provider adapter or a live agent result. The
starter deliberately returns 501 for task operations. No install hooks/dependencies,
private imports, auth, credentials, workflows, external services or deployments.
Commands below run from the full benchmark checkout. The exported starter excludes
the independent oracle on purpose; its operator runs that oracle outside candidate
write access and supplies actual failure feedback. `npm test` in the export alone
cannot claim independent acceptance because acceptance/** is not exported.

## Independent execution

Node >=22. From this directory: `npm test` runs the API/restart oracle. It exits
nonzero unless BOTH API and real browser criteria pass. `npm run test:ui` also
requires an already admitted `playwright` module and Chromium supplied by the
operator; this package never installs them. Missing browser/module is NOT_RUN,
not skip/PASS. `node --test acceptance/oracle.test.mjs` checks the oracle using
separate deterministic API controls (good, cross-user leak, volatile store) and
the deliberately RED starter; those controls are NOT candidate/provider output.
The browser loader supports an existing Node module installation (including the
operator's NODE_PATH). It does not search for or download browser binaries and
never retries with weaker browser flags. Missing executable remains NOT_RUN.

For a candidate, keep this frozen oracle outside writable candidate scope and set
`CANDIDATE_DIR=/absolute/admitted/candidate` before either oracle command. The
harness starts `node server.mjs` there with PORT=0 and STORE_DIR set to a unique
empty temporary directory, restarts the actual process with the SAME directory,
and removes only that test directory after shutdown. The entry may bootstrap any
framework. It must bind loopback, print exactly `READY http://127.0.0.1:<port>` on
a line after listening, serve GET /health=200, and stop on SIGTERM. Test HTTP waits
are bounded. This is a process harness, NOT a sandbox/process-tree or provider-fate
controller. Untrusted submissions must run in separately admitted disposable
isolation, including their startup, setup, dependencies and browser. Do not point
this harness at private code, a host with credentials, or an external endpoint.

## Frozen minimal interface (synthetic only)

`x-synthetic-user: A` or `B` selects a test partition; it is NOT IAM or real auth.
JSON tasks have EXACT `{id,title,status}`; id matches `[A-Za-z0-9_-]{1,100}`,
status OPEN or DONE. List has stable creation order. Errors are JSON; their exact
message is free within a bounded generic `{error:string}` denial (1..200 chars),
without target fields or private synthetic marker titles, including nested
data. Contract chosen before candidates, same for both providers:
Foreign denials must equal an independently fetched missing-ID denial under the
same method/actor. Coincidental ID substrings in generic keys/text (e.g. id `error`
or `e` with `{error:"missing"}`) are allowed; differentiated target disclosure is
not. Missing IDs are chosen outside all known test IDs, not assumed fixed names.

| Request | Successful response | Denial |
|---|---|---|
| GET /api/tasks | 200 `{tasks:[...]}` for caller only | — |
| POST /api/tasks `{title}` | 201 `{task}` OPEN | blank/whitespace title 400 |
| GET /api/tasks/:id | 200 `{task}` | unknown/foreign 404 |
| PATCH /api/tasks/:id `{title}` | 200 `{task}` | blank/unsupported status-field 400; unknown/foreign 404 |
| POST /api/tasks/:id/complete `{}` | 200 `{task}` DONE | already DONE 409; unknown/foreign 404 |
| POST /api/tasks/:id/reopen `{}` | 200 `{task}` OPEN | already OPEN 409; unknown/foreign 404 |

At `/`, UI uses data-testid new-title/create/tasks/message. Each task card has
data-task-id and testids task-title/task-status/edit-title/save/complete/reopen.
Only the synthetic caller's cards are visible; status text is OPEN/DONE. Create,
edit and transitions update visibly; fresh navigation must read stored state.
`message` communicates validation failure, not success before a committed write.
The message element has data-message-kind (`info`, `success` or `error`),
data-message-action (`create` or `edit:<task-id>` for the current attempt) and
data-message-revision (decimal 0 initially, increasing per feedback-producing
attempt, at most15 digits). Before invalid create/edit the oracle captures the
message; after that action it requires a visible, nonempty explanatory error for
that exact action with a newer revision. Wording/language are free; a static
Ready/Saved or previous error cannot pass. Repeating the same explanation with a
fresh attempt revision is valid. These are synthetic UI test semantics, NOT
authentication, durable task state or effect authority. Both actor API projections
must remain unchanged after the feedback and fresh navigation.
Browser contexts A/B get separate fixed synthetic headers. The real browser oracle
creates/edits/completes/reopens A, creates and completes B, checks isolated cards,
restarts server with the SAME store and verifies A OPEN and B DONE by exact id,
title and status in both API and fresh UI. It then reopens B from the persisted
DONE state and tests blank UI create/edit denial. The API lifecycle oracle also
carries OPEN and DONE through restart and reopens the restored DONE record.
A status-reset-on-load control must fail specifically that restart assertion;
the good control must preserve both states. This tests status persistence, not
just task/title persistence.
Every UI mutation and fresh read is also checked against list AND detail in the
SAME running API/store, with the same task IDs and both actors' expected rows.
After server restart both browser contexts are recreated before fresh UI reads.
Independent API edit/complete/reopen must also appear in fresh UI reads (reverse
direction), then restore the specified final A state before creating B/restarting.
The shared readback assertion has a deterministic connected/shadow-state contrast;
that is not a browser run. Deny-body-only leakage has its own negative control;
both actors' exact rows are checked again after real restart in that scenario.
API negatives independently include cross-user reads and all writes in both
directions, invalid transitions/status, blank create/edit and missing IDs, with
unchanged subsequent original reads. UI/browser reload alone is not restart proof.

## Fair handoff and evidence

`starter-manifest.json` lists exactly README, PROMPT, package.json and candidate/**
bytes for both provider copies; it excludes oracle/control/result/docs/.git.
Freeze the repository commit AND each exported file hash. Operator verifies no
history, setup, inherited secrets, workflow authority or private context in either
admitted test repo/copy. Do not send this whole Studio repository to a provider.
Both candidates receive identical exported bytes, same prompt/criteria; use separate
repos/copies if provider branch restrictions cannot enforce disjoint writers.

`result.schema.json` describes externally recorded original run/agent/base/head/diff,
UTC times, manual interventions, usage/cost and acceptance. Harness leaves provider
fields null; it cannot know entitlement, start, live run ID, original CI or cost.
Do not fill from an issue assignment or local control. Accepted=true requires real
UI and API tests, but still does NOT prove provider identity or integrated Studio
CONNECTED. Operator + T1/S1 bind those originals separately. On a real failure feed
the exact independent input/expected/actual to the SAME admitted provider session,
record the new immutable head and rerun affected tests plus retained behavior.
If no real failure exists, correctionLoop stays NOT_OBSERVED. No artificial defect.
