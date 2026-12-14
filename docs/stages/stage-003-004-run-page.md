# STAGE-003-004: The run page

Epic: [`../epics/epic-003-panel.md`](../epics/epic-003-panel.md). Read it first.

After this stage a row of the grid opens the page of its run, at `/runs/<number>`: how long the factory worked at each station and where it stopped for a person.

## Steps

1. Write the work bar's layout as a pure function from a run's view to blocks and flags, with tests.
2. Write the page at `apps/factory/app/runs/[number]/page.tsx`. It reads the same source as the grid: the recording until STAGE-003-002 lands, `readPanel()` after. It adds no query.
3. Make each row of the grid a link to its run, and each station cell a link to that station on the run page.
4. Run the four gates from the root, then the relay check of the epic on the preview.

## The page

- **On top:** the card, the title, "run #19", the result in words, and a link to the run's issue on GitHub.
- **The work bar.** One horizontal bar on an axis of minutes the factory worked.
  - One dark block per factory station (`spec`, `build`, `gates`), as wide as the time it worked there. A block wide enough carries its name and time ("build 63 min").
  - A striped amber flag where the run stopped for a person, with how long it stopped written under it. A stop at `spec-approval` or `maintainer` is a flag too. The flag has no width on the axis: a stop is not work.
  - A grey flag for a parked run, with "parked since 21 Oct".
  - After the last block, the shape of the result.
- **Under the bar:** the run's events as a list, oldest first: the time, and what happened ("entered Build", "stopped for a person", "resumed", "merged"). Times are exact here, in the viewer's zone, with the zone written. That needs the browser, so this list is the panel's one piece of client JavaScript; keep it to formatting `<time>` elements.
- **A number that is not a run:** the 404 page.

The page shows names, numbers and times only (D5 of the epic). It fetches no comment.

## Out of this stage

- `apps/factory/app/api/`, `apps/factory/lib/relay.ts`, `packages/stations`, `.github/`, `apps/hotel`.
- Pull request numbers, tokens, USD.

## Acceptance

- [ ] The four gates pass from the root.
- [ ] A test on run #19's recorded history: the blocks are spec, build and gates, build is 63 min, and there are three flags: 2 min and 10.1 h inside build, 4 min at the end.
- [ ] A test on run #41: three blocks and one grey flag, "parked since 21 Oct".
- [ ] A test on run #8: the result is cut and the bar ends after build.
- [ ] Each new guard was shown red (`CODING_STANDARDS.md`, rule 4).
- [ ] On the preview, `/runs/19` shows the bar and the list, with the zone written beside the times; `/runs/999` is a 404.
- [ ] At 375 px the page has no sideways scroll.
- [ ] The relay check of the epic passes on the preview: 401 and 405.

## Progress

- [x] Built and committed on `panel/stage-003-004`
- [x] Reviewed by a different agent (2026-12-14: approved; four low findings fixed. One case is left as it is: when `escalated` comes off in the same second the run closes, the event list shows no "resumed", because the history cannot tell that from a run closed while stopped)
- [ ] Pull request open, preview checked
- [ ] Merged by Matias, relay check on production
