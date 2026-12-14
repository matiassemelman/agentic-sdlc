# STAGE-003-003: The band on top, the phone, the keyboard

Epic: [`../epics/epic-003-panel.md`](../epics/epic-003-panel.md). Read it first.

After this stage the first screen is complete: one band says what state the line is in, and the grid reads well on a phone and with a keyboard.

It builds on what STAGE-003-001 left: the recorded runs, with the page's clock at the time of the recording. The live read (STAGE-003-002) can land before or after it.

## Steps

1. Write the band as a pure function from the runs and a clock to its headline, its colour and its list, with tests. Put the band above the grid.
2. Lay the grid out for a phone, with no sideways scroll at 375 px.
3. Add "Show more" after 20 runs, and the empty state.
4. Check contrast and keyboard use, and fix what fails.
5. Run the four gates from the root, then the relay check of the epic on the preview.

## The band

One headline, chosen in this order. The first that applies wins.

| The line | Headline | Colour | Under it |
|---|---|---|---|
| A run waits for a person | "2 runs wait for a person" | `#F2A900`, text `#16202A` | each run: card, title, station, how long |
| A run is running | "1 run on the line" | `#1F6FB2`, text `#FFFFFF` | each run: card, title, station, how long |
| Nothing moves | "The line is idle" | `#16202A`, text `#FFFFFF` | the parked runs, if any: "2 runs parked at Merge since 21 Oct" and each one |

A parked run never turns the band amber (D3 of the epic). Today the band reads "The line is idle" with runs #41 and #39 under it.

## The phone

Under 760 px each run is a block, not a table row: the card and the title on one line that cuts with an ellipsis, then the five shapes in station order, then the result in words. The whole block is at least 44 px tall. The legend wraps.

## The rest

- **Show more:** the first 20 runs, then a link that shows the rest. It works without JavaScript.
- **No runs:** "No runs yet." The epic also asks for a link to the board. The board's address is Matias's to give; without it, show no link, and say so in the pull request.
- **Keyboard and contrast:** every link shows a focus ring; text meets WCAG AA on its background; a state is always a shape and a word, never a colour alone; the table keeps its header cells (`th` with `scope`).

## Out of this stage

- `apps/factory/app/api/`, `apps/factory/lib/relay.ts`, `packages/stations`, `.github/`, `apps/hotel`.
- The run page: a row is not a link yet.

## Acceptance

- [ ] The four gates pass from the root.
- [ ] Tests for the band: waiting wins over running, running wins over idle, a parked run leaves it idle, and today's runs give "The line is idle" with #41 and #39.
- [ ] Each new guard was shown red (`CODING_STANDARDS.md`, rule 4).
- [ ] On the preview at 375 px the page has no sideways scroll. The pull request has the screenshot.
- [ ] With 21 or more runs in a test, the page shows 20 and the link.
- [ ] The relay check of the epic passes on the preview: 401 and 405.

## Progress

- [x] Built and committed on `panel/stage-003-003`
- [x] Reviewed by a different agent (2026-12-14: approved; three low findings fixed. The band keeps no shape: its headline says the state in words)
- [ ] Pull request open, preview checked
- [ ] Merged by Matias, relay check on production
