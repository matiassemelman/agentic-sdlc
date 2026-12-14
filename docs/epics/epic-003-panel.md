# EPIC-003: The panel, every run at a glance

Goal: a public, read-only page in `apps/factory` where anyone sees every run of the factory, station by station: its state, how long each station took, and where it stopped for a person. People look at the panel and decide on the board.

## Decisions (Matias, 2026-12-14, in a design session)

Three first screens and three data plans were compared on the 11 real runs. The screens are on a design canvas, private to Matias: https://claude.ai/artifact/SiaT5Fgiacyi2s2VfqJno3. An agent cannot open it; each stage file carries what it needs from it.

- **D1. The grid opens the panel.** One row per run, one column per station, open runs first. The run page shows the work bar (the time the factory worked, one block per station, a flag where it stopped for a person). The line with replay comes last.
- **D2. Read on request, store nothing.** One GraphQL query to GitHub per refresh, behind a 5 s cache every viewer shares. Everything lives in `apps/factory`: no new workflow, no new marker, no change to `packages/stations`.
  - Checked on 2026-12-14: one query returned the 11 runs with their whole label history for 1 point of the 5,000 an hour.
  - Why not a view the workflows precompute: it goes stale exactly when the factory breaks, and it adds a writer, a branch, a workflow and a JSON contract kept in two packages.
  - Why not event markers written by the stations: a second source of truth beside the labels, and checking it costs a paid run.
- **D3. Waiting is not a total.** A wait open for more than 7 days is **parked**: grey, with the date it started, out of the alarm tone. The panel sums no waiting time anywhere. Why: on 2026-12-14 runs #39 and #41 had waited 54 days because the project was left alone, and the 10 hours of run #19 were a night. Those numbers measure the calendar, not the factory. `docs/design.md` still promises "the share spent waiting for a person"; STAGE-003-002 corrects it.
- **D4. The page, as confirmed in the UX gate.**
  - Public, read-only, no login, English.
  - Works at 375 px with no sideways scroll.
  - A state is always a shape, a colour and a word.
  - Durations and "N ago" everywhere; an exact time only on the run page, in the viewer's zone, with the zone written.
  - Every run is listed, open ones first, no filters; "show more" after 20.
  - Server-rendered, with "updated N s ago". When GitHub fails: the last good data and a notice. No runs: "No runs yet" and a link to the board.
  - Out: actions (people decide on the board), real time, averages, charts, the context graph.
- **D5. Names, numbers and times only.** The panel never shows text an agent wrote (a comment, a spec), because everything in this repository is public.
- **D6. The relay is not touched.** `apps/factory/app/api/jira/route.ts` and `apps/factory/lib/relay.ts` stay as they are: a broken relay stops the board from waking the factory.
- **D7. Two new words**, added to `GLOSSARY.md` by STAGE-003-001:
  - **Panel**: the read-only page where anyone sees every run, station by station. _Avoid_: dashboard, board.
  - **Parked**: a run that has waited for a person for more than 7 days.

## Stages

| Stage | What ships | Status | PR |
|---|---|---|---|
| [STAGE-003-001](../stages/stage-003-001-grid-on-recorded-runs.md) | The projection and the grid, on the 11 recorded runs | Built and reviewed on 2026-12-14; waits for the push, the preview and Matias's merge | |
| [STAGE-003-002](../stages/stage-003-002-live-read.md) | The live read from GitHub, the cache, the notice when it fails | Built and reviewed on 2026-12-14, on top of 007; waits for the token, the push, the preview and Matias's merge | |
| [STAGE-003-003](../stages/stage-003-003-band-and-phone.md) | The band on top, the phone layout, keyboard and contrast | Built and reviewed on 2026-12-14, on top of 001; waits for the push, the preview and Matias's merge | |
| [STAGE-003-004](../stages/stage-003-004-run-page.md) | The run page with the work bar | Built and reviewed on 2026-12-14, on top of 003; waits for the push, the preview and Matias's merge | |
| STAGE-003-005 | The line with replay, at `/line` | Not designed | |
| STAGE-003-006 | Tokens and USD per station | Needs Matias's go-ahead | |
| [STAGE-003-007](../stages/stage-003-007-not-needed.md) | A station the run did not need says so; the spec's approval takes a glossary name | Built and reviewed on 2026-12-14, on top of 004 and before 002; waits for the push, the preview and Matias's merge | |

STAGE-003-006 changes `packages/stations` and `build.yml`, and counts as checked only with a paid run (`CODING_STANDARDS.md`, rule 3). It starts when Matias says so.

## How each stage is built

1. One agent with a fresh context builds one stage. It reads `AGENTS.md`, `CODING_STANDARDS.md`, `GLOSSARY.md`, this file and its stage file, and nothing else first.
2. It works on the branch `panel/stage-003-00N`, runs `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` from the root, and opens a pull request. Vercel builds a preview of `agentic-sdlc-factory` for it.
   - Inside an agent's environment, Next.js 16.4.2 stops a build to show an upgrade notice, and a retry may stop again. Run the build gate as CI does, `env -i HOME="$HOME" PATH="$PATH" CI=1 pnpm build`: checked on 2026-12-14, 3 of 3 passed that way. Do not run the upgrade the notice suggests; it is Matias's decision.
3. A different agent reviews the pull request against the stage file and `CODING_STANDARDS.md`.
4. Matias tries the preview and merges. No agent merges, and no agent uses the admin bypass of the `main` ruleset.
5. After the merge, the relay check below runs against production, and the table above gets the stage's status and pull request.

`AGENTS.md` says agents do not change `apps/factory`. That rule is for a run of the factory. This epic is maintenance of the factory itself, done on a person's request, so `apps/factory` is in scope here.

Stop and ask Matias before anything that touches the relay, a secret, a workflow, `packages/stations`, or that spends money.

**The relay check.** Production must answer as it did on 2026-12-14:

```bash
curl -s -o /dev/null -w '%{http_code}\n' -X POST https://agentic-sdlc-factory.vercel.app/api/jira   # 401
curl -s -o /dev/null -w '%{http_code}\n' https://agentic-sdlc-factory.vercel.app/api/jira           # 405
```

Run the same two against a pull request's preview URL before asking for the merge.

## What GitHub already records

A run is an issue with the label `run`. Checked against the 11 runs on 2026-12-14.

- **The card.** The issue's title starts with the Jira key when the run came from a card (`KAN-7: Price per guest for each room`). Runs #4, #6 and #7 have no key. The label `ticket:<slug>` names the prepared ticket (`ticket:price-per-guest`).
- **The station.** One `station:*` label at a time: `spec`, `spec-approval`, `build`, `gates`, `maintainer`. `spec-approval` and `maintainer` are where a person decides.
- **An escalation.** The label `escalated` is added and removed inside a station.
- **The end.** The issue is closed with `outcome:merged`, `outcome:failed` or `outcome:rejected`.
- **The history.** Every `labeled`, `unlabeled` and `closed` event carries its time. This query returns all of it in one call:

```graphql
query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    issues(labels: ["run"], first: 50, orderBy: {field: CREATED_AT, direction: DESC}) {
      totalCount
      nodes {
        number title state createdAt closedAt
        timelineItems(itemTypes: [LABELED_EVENT, UNLABELED_EVENT, CLOSED_EVENT], first: 100) {
          pageInfo { hasNextPage }
          nodes {
            __typename
            ... on LabeledEvent { createdAt label { name } }
            ... on UnlabeledEvent { createdAt label { name } }
            ... on ClosedEvent { createdAt }
          }
        }
      }
    }
  }
}
```

**Five things the history does that the projection must take.** Each needs a test on the real history of the run named.

1. `escalated` comes and goes inside `build`: twice in run #27, and once for 10.1 hours in run #19. Each pair is a wait inside the station, not a new station.
2. A run can be closed with its station label still on. Run #8 has `station:build` and no outcome: its last station is **cut**. Run #7 has `station:spec-approval` and `outcome:failed`: the outcome decides.
3. The order of labels varies: the next station's label arrives a second before or a second after the last one is removed. A station ends at the first of three events: the next station's `labeled`, its own `unlabeled`, the `closed`.
4. Run #4 carries an older label, `spec:rejected`. It means `outcome:rejected`. Unknown labels are ignored.
5. A run can pass over a station. The spec gate lets a clear spec go on to build, so `station:spec-approval` is on a run only when the gate escalated its spec: runs #19, #27, #39 and #41 never had it. A station with no label, when a later station has one, was **not needed**. Only a station with no label and no later station was not reached.

**What the grid must show for the 11 runs.** This is the oracle for the tests.

| Run | Card | Spec | Spec approval | Build | Gates | Merge | Result |
|---|---|---|---|---|---|---|---|
| #41 | KAN-7 | passed, 23 s | not needed | passed, 6 min 16 s | passed, 4 min 34 s | parked since 21 Oct 2026 | open |
| #39 | KAN-6 | passed | not needed | passed | passed | parked since 21 Oct 2026 | open |
| #27 | KAN-4 | passed | not needed | passed, 2 waits | passed | failed | failed |
| #19 | KAN-3 | passed | not needed | passed, 2 waits, one of 10.1 h | passed | passed | merged |
| #15 | KAN-2 | failed | not reached | not reached | not reached | not reached | failed |
| #13 | KAN-2 | failed | not reached | not reached | not reached | not reached | failed |
| #11 | KAN-1 | passed | rejected | not reached | not reached | not reached | rejected |
| #8 | KAN-4 | passed | passed | cut | not reached | not reached | cut |
| #7 | none | passed | failed | not reached | not reached | not reached | failed |
| #6 | none | failed | not reached | not reached | not reached | not reached | failed |
| #4 | none | passed | rejected | not reached | not reached | not reached | rejected |

A run open at `spec-approval` or `maintainer`, or with `escalated` on, is **waiting**; past 7 days it is **parked**. A run open at any other station is **running**. None of the 11 is waiting or running today, so those two states need their own test with a made-up clock.
