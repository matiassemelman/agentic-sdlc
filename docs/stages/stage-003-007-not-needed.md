# STAGE-003-007: A station the run did not need

Epic: [`../epics/epic-003-panel.md`](../epics/epic-003-panel.md). Read it first.

After this stage the grid tells a station the run never got to from one it passed over, and the person's approval of a spec has a name the glossary allows.

**Why.** On 2026-12-14 Matias asked why runs #19, #27, #39 and #41 say "not reached" at the spec's approval when they went on to build. The spec gate found each spec clear and let the run go on, so no person was asked and `station:spec-approval` was never put on the run. "Not reached" says the run stopped before that station, which is false. The column was also named "Spec review", which `GLOSSARY.md` lists under _Avoid_ for the spec gate.

It builds on STAGE-003-004 and lands before STAGE-003-002.

## Steps

1. In the projection, add the state `not-needed`: a station with no label in the run's history, when a later station has one. A station with no label and no later station stays `not-reached`.
2. Show it in the grid: the words "not needed", a shape of its own that cannot be taken for the grey dot of "not reached", and an entry in the legend.
3. Name the station "Spec approval" everywhere a viewer reads it: the grid's column, the band, the event list.
4. Go through every place that asks whether a cell is `not-reached` (`workbar.ts`, `events.ts`, `band.ts`, `resultOf` and the grid). A not-needed station has no block, no flag and no event, and is never the station a run is at.
5. Run the four gates from the root, and show each new guard red (`CODING_STANDARDS.md`, rule 4).

## Rules

- **A not-needed cell shows no time and no link.** The run page has nothing to open for it.
- **Shape, colour and word** (D4): on the phone the cell shows its shape with its accessible name, as the other cells do. The shape and its text meet the contrast the other states meet.
- **The run page does not change.** The work bar and the event list of every recorded run are the same before and after.
- **Words.** "Not needed" in the cell; in the legend, one short line that says the run went on without that station. No sentence about the spec gate in a cell.

## Out of this stage

- `apps/factory/app/api/`, `apps/factory/lib/relay.ts`, `packages/stations`, `.github/`, `apps/hotel`.
- The live read, tokens, USD.
- Why the gate let a spec through: the panel shows names, numbers and times only (D5).

## Acceptance

- [ ] The four gates pass from the root.
- [ ] A test on the recorded histories: the spec approval of #19, #27, #39 and #41 is not needed; every station after spec in #15, #13 and #6 is not reached; the spec approval of #11, #8, #7 and #4 is what it was.
- [ ] A test: the blocks, flags and events of #19, #41, #27 and #8 are what they were.
- [ ] A test: a run at build that passed over the spec approval is "at Build" in the band, never at the spec approval.
- [ ] No "Spec review" is left in `apps/factory`.
- [ ] Each new guard was shown red.
- [ ] The grid seen at 1280 px and at 375 px, with no sideways scroll at 375 px.

## Progress

- [x] Built and committed on `panel/stage-003-007`
- [x] Reviewed by a different agent (2026-12-14: one finding, fixed. The work bar's filter had no test; two made-up histories now hold it, shown red)
- [ ] Pull request open, preview checked
- [ ] Merged by Matias, relay check on production
