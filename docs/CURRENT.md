# Current Work Status

**Updated:** 2026-12-14

## Active Epic
**EPIC-003:** The panel, every run at a glance (decided 2026-12-14)
**File:** `docs/epics/epic-003-panel.md`
**Paused:** EPIC-001 (`docs/epics/epic-001-factory-v0.md`, reordered 2026-10-20: verification first, people on the loop), at the live drag of STAGE-001-006 and at 005 to 013. No run since 2026-10-21. EPIC-002 (a second factory) is decided and not started; its file is not committed yet.

## Active Stage
**STAGE-003-001, 003, 004, 007 and 002:** built and reviewed on 2026-12-14, on five local branches stacked in that order; none is pushed yet
**File:** `docs/stages/stage-003-001-grid-on-recorded-runs.md`
**Phase:** Ready to build. The epic's table is the tracker: one row per stage, with its status and its pull request.

## Last stage of EPIC-001
**STAGE-001-006 (first slice):** Epics on the board, one drag queues them
**File:** `docs/stages/stage-001-006-epics.md`
**Phase:** Built and merged (PR #35 Seed files epics, PR #36 Board queues the epic); Seed ran live and filed the epic. **The queue ran live on 2026-10-21, in the interview demo:** one drag of KAN-6 ran KAN-6 (run #39, PR #40) and then KAN-7 (run #41, PR #42), both to Merge with every gate green. KAN-7: spec 24 s, build 6 min, gates 4.5 min. KAN-6's gates took 15 min (GitHub was degraded).
**Before:** STAGE-001-004 works live end to end (KAN-3 in production); its code review's fixes (PR #32) ran live in the same demo.

## Context
- **STAGE-001-003 done on 2026-10-20.** The board works live: webhook → relay → `Board`, the spec on the card, approval bound to the hash, the queue, wrong drags put back, rejection, failures that say why. Fixed on the way: the webhook's URL, the Ready and Done columns, the listing lag (GitHub and Jira), the SDK's parser, the spec's limits. Details in its stage file.
- **GitHub App `agentic-sdlc-factory` (id 5404226):** `FACTORY_APP_ID` and `FACTORY_APP_PRIVATE_KEY` are in the `factory` environment, and the key is in `~/.config/agentic-sdlc/factory-app.private-key.pem` (mode 600). Installed on the repo with contents, issues and pull requests write (checked with a JWT, `docs/runbook.md`).
- **Design changed: people on the loop** ([ADR 0001](adr/0001-people-on-the-loop.md)). The factory takes a ticket from Ready to a verified PR by itself. A person decides when it escalates on the card and at the merge. Tickets come from a design session (`/grill-with-docs`), STAGE-001-006. Epic and `design.md` rewritten.
- **Board now:** 8 columns (Triage and Acceptance removed on 2026-10-21).
  - **In Merge, from the interview demo:** KAN-6 (room-order, PR #40) and KAN-7 (price-per-guest, PR #42), under the epic KAN-5 `compare-rooms`. Both wait for Matias's review.
  - Also in Backlog, from the same Seed run: KAN-8 (guest-filter) and KAN-9 (stay-total). KAN-10, a usd-prices duplicate, was deleted.
  - In Done: KAN-3 (usd-prices, run #19, PR #26 merged; production shows the switch), KAN-4 (guest-filter rehearsal, PR #29 closed unmerged, so `main` has no guest filter), KAN-1 and KAN-2.
- **The build's executor is Sonnet 5.5 at high effort** (`BUILD_MODEL`, `BUILD_EFFORT` in the `factory` environment). Haiku 5.5 was tried on KAN-4: 447 s when it finished, and once it ran out of turns polling a background task. Sonnet on the same ticket: 147 s. Numbers in the stage file.
- **Limits:** 20 runs a day (`MAX_RUNS_PER_DAY`); the Anthropic credit was topped up on 2026-10-21.
- **Relay:** https://agentic-sdlc-factory.vercel.app (Vercel project `agentic-sdlc-factory`). The webhook secret lives only in `~/.config/agentic-sdlc/jira-webhook-secret` (mode 600) and in Vercel.
- **The Factory account's language must stay English.** Jira translates built-in statuses, and the factory finds statuses by name. Column names are not translated.
- **The private terms live in the `PRIVATE_TERMS` repository variable.** The `repo-checks` job reads them; the file never names them.

## Next Action
Lookups (watch a run or a PR, read the board, start a run, retry a build, show a guard red, Jira ids, secrets): `docs/runbook.md`.

**Now, EPIC-003:** push `panel/stage-003-001`, `-003`, `-004`, `-007` and `-002`, open one pull request each, based on the branch before it, and check each preview as its stage file says. Matias merges them in that order. Before STAGE-003-002 merges, Matias puts `PANEL_GITHUB_TOKEN` in Vercel: without it the panel shows a notice and no runs. The items below are EPIC-001's, as they stood on 2026-10-21.

1. **Done on 2026-10-21: the visual of the whole system** (map, one run step by step, how it was built), a private Artifact page: https://claude.ai/artifact/J3nfopg7FpKcv7JriKrtHC. The interview demo used it and passed.
2. **PRs #40 and #42 conflict.** Once #40 merges, #42 conflicts in `RoomList.tsx` and `e2e/home.spec.ts`. The queue starts the next card when the last one reaches Merge (a run at `station:maintainer` does not keep the factory busy, `board.ts`), so two cards of one epic are built on the same `main`, and nothing rebases an open PR when `main` moves. Decide: wait for the merge before the next card of an epic, or rebase open PRs on each push to `main` (self-healing, 005+).
3. **Seed files shipped tickets again.** It files every prepared ticket with no open card, so a card in Done (shipped) gets a duplicate in Backlog (KAN-10 on 2026-10-21). Before the interview, file only tickets the board has never had, or mark shipped tickets.
4. **PR #37 (Ubicloud runners) is open, not merged.** On 2026-10-21 GitHub's runners and its job notices stalled for about 15 minutes. Ubicloud did not avoid it: its jobs waited 239 and 363 s for a runner (GitHub notified it late) and ran 62 s against GitHub's 29 s. Measure again on a calm day before deciding; the Ubicloud account costs nothing unused.
5. **Retro of 2026-10-21, still to do:** a read-only Jira token for `scripts/board.sh` (Matias creates it; steps in the runbook); the English rule and the agent's writable folders restated in 4 files (`AGENTS.md`, `write-spec`, `implement-ticket`, `verify-hotel`): point the skills at `AGENTS.md` instead, after the demo, since the agents read them mid-run.
6. **Then the epic:** 005 to 013, self-healing first. Code review findings 6, 7 and 9 are in STAGE-001-004's file.
7. **Known gap:** closing a PR wakes no `Board` run; the run ends on the next event.
8. **Deferred:** the factory doctor and the Jira admin token; Haiku again, told to run every command in the foreground.
