# STAGE-003-001: The projection and the grid, on the 11 recorded runs

Epic: [`../epics/epic-003-panel.md`](../epics/epic-003-panel.md). Read it first: its decisions, its section "What GitHub already records" and its oracle table are this stage's rules.

This stage turns a run's label history into what the panel shows, and draws the grid from a recording of the 11 real runs. It makes no call to GitHub at request time and needs no token; the live read is STAGE-003-002.

## Steps

1. Read `apps/hotel/AGENTS.md` and the Next.js 16 docs it points to. They hold for `apps/factory` too.
2. Record the runs. Run the epic's query with `gh api graphql` and save `issues.nodes`, plus the time of the recording, to `apps/factory/lib/panel/recorded-runs.json`. Do not edit the events by hand: the file counts as test input only because GitHub produced it (`CODING_STANDARDS.md`, rule 3).
3. Write `apps/factory/lib/panel/project.ts`: a pure function from one recorded issue and a clock to the view of that run. It takes the time as an argument and reads nothing else, so a test can set any clock.
4. Write `project.test.ts` beside it, on the recorded file: every cell of the epic's oracle table, and the four behaviours of the history, each on the run the epic names.
5. Show each of the four guards red with `scripts/guard-red.sh` and keep the output for the pull request (rule 4).
6. Write `apps/factory/lib/panel/format.ts` and its test (durations and dates, below).
7. Draw the grid in `apps/factory/app/page.tsx` from the recorded file, as a Server Component with no client JavaScript.
8. Add **Panel** and **Parked** to `GLOSSARY.md` with the epic's wording (D7), in the format of the entries around them. In `AGENTS.md`, change "(the panel later)" to "and the panel"; change nothing else in that file, since agents read it during a run.
9. Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` from the root. Commit on `panel/stage-003-001`. Do not push and do not open the pull request: the session that started you does both after a review.

## The view of a run

Start from this shape and change it only if a test needs it.

```ts
type Station = "spec" | "spec-approval" | "build" | "gates" | "maintainer";
type CellState = "not-reached" | "running" | "passed" | "waiting" | "parked" | "failed" | "rejected" | "cut";
type Span = { from: string; to: string | null };
type Cell = { station: Station; state: CellState; span: Span | null; waits: Span[]; workedSeconds: number | null };
type RunView = {
  number: number; card: string | null; ticket: string | null; title: string; url: string;
  open: boolean; outcome: "merged" | "failed" | "rejected" | "cut" | null; cells: Cell[];
};
```

- `card` is the Jira key at the start of the issue's title, and `title` is the rest. `ticket` is the slug of the `ticket:` label.
- `workedSeconds` of `spec`, `build` and `gates` is the station's span minus the waits inside it. Why: the panel sums no waiting (D3), and run #19's build is 63 minutes of work inside 11.2 hours. For `spec-approval` and `maintainer` it is the span itself.
- More than 7 days turns **waiting** into **parked**. Keep the 7 days in one named constant.
- Trust the history over the issue's `state`: a run whose history has a `closed` event is closed.

## The grid

- **Order:** open runs first, then by run number, newest first.
- **Columns:** Run, Spec, Spec approval (named "Spec review" until STAGE-003-007), Build, Gates, Merge, Result. Under each station's name, who does it: agent, a person, agent, CI, the Maintainer.
- **Run cell:** the card key in bold and the title; under them "run #41". A run with no card shows "run #7, no card".
- **Station cell:** the state's shape and the time. A factory station that stopped for a person adds a count under it, "stopped twice for a person", with no sum of the waits. A parked cell reads "since 21 Oct" and "parked".
- **Result:** Merged, Failed, Rejected, Cut, Parked, Waiting or Running, in words.
- **Under the grid:** a legend of the seven shapes, and the line "Recorded from GitHub on 14 Dec 2026, not live yet" with the real date of the recording.
- **Width:** the table sits in a box that scrolls sideways under 860 px. The phone layout is STAGE-003-003.

**Times.** Under 90 s: `24 s`. Under 90 min: `6 min`. Under 48 h: `11.2 h`. Longer: `54 d`. A date: `21 Oct`, in UTC with a fixed locale, so the server's zone never changes the page or a test.

**Colours.** Page `#E9EBEC`, table `#FFFFFF`, text `#16202A`, small text `#5B6770`, rules `#D5DADD`, running `#1F6FB2`, waiting `#F2A900`, failed `#C8321E` (as text on white, `#A8281A`).

**Type.** Barlow for text at 15 px, Barlow Condensed 600 for the product name and the column names, both through `next/font/google`.

**Shapes**, each 16 px, each with an `aria-label` that names the state:

```html
<!-- not reached --> <svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="2" fill="#BFC6CB"/></svg>
<!-- running -->     <svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.8" fill="none" stroke="#1F6FB2" stroke-width="2.4"/><circle cx="8" cy="8" r="2" fill="#1F6FB2"/></svg>
<!-- passed -->      <svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="7" fill="#16202A"/><path d="M4.6 8.3l2.3 2.2 4.5-5" fill="none" stroke="#fff" stroke-width="1.8"/></svg>
<!-- waiting -->     <svg viewBox="0 0 16 16"><rect x="1" y="1" width="14" height="14" fill="#F2A900"/><path d="M6 4.5v7M10 4.5v7" stroke="#16202A" stroke-width="2"/></svg>
<!-- parked -->      <svg viewBox="0 0 16 16"><rect x="1.8" y="1.8" width="12.4" height="12.4" fill="none" stroke="#5B6770" stroke-width="1.6"/><path d="M6 4.8v6.4M10 4.8v6.4" stroke="#5B6770" stroke-width="1.8"/></svg>
<!-- failed, rejected --> <svg viewBox="0 0 16 16"><path d="M8 .8l7.2 7.2L8 15.2.8 8z" fill="#C8321E"/><path d="M5.7 5.7l4.6 4.6M10.3 5.7l-4.6 4.6" stroke="#fff" stroke-width="1.7"/></svg>
<!-- cut -->         <svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.2" fill="none" stroke="#5B6770" stroke-width="1.6" stroke-dasharray="2.6 2.2"/></svg>
```

## Out of this stage

- Any call to GitHub from the app, any token, any environment variable.
- `apps/factory/app/api/`, `apps/factory/lib/relay.ts`, `packages/stations`, `.github/`, `apps/hotel`.
- The band on top, the phone layout, the run page, pull request numbers.

## Acceptance

- [ ] The four gates pass from the root with no GitHub token in the environment.
- [ ] A test checks every cell of the epic's oracle table against the recorded file, with the clock at the time of the recording.
- [ ] Each of the four behaviours has a test on the run the epic names, and its guard was shown red.
- [ ] Waiting, running and the 7-day edge of parked each have a test with a made-up clock.
- [ ] `git diff --name-only origin/main` lists nothing under `apps/factory/app/api/`, `apps/factory/lib/relay*`, `packages/`, `.github/` or `apps/hotel/`.
- [ ] `/` on the preview lists the 11 runs in the order #41, #39, #27, #19, #15, #13, #11, #8, #7, #6, #4, with the states of the oracle table.
- [ ] The relay check of the epic passes on the preview: 401 and 405.

## Progress

- [x] Built and committed on `panel/stage-003-001`
- [x] Reviewed by a different agent (2026-12-14: approved; one low finding, fixed in the next commit)
- [ ] Pull request open, preview checked
- [ ] Merged by Matias, relay check on production
