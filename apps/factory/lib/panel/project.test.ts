import { describe, expect, it } from "vitest";
import recorded from "./recorded-runs.json";
import { findRun, PARKED_AFTER_SECONDS, project, resultOf, sortRuns, type CellState, type RecordedEvent, type RecordedIssue } from "./project";

const { recordedAt, issues } = recorded as unknown as { recordedAt: string; issues: RecordedIssue[] };
const at = new Date(recordedAt);

function issueOf(number: number): RecordedIssue {
  const issue = issues.find((i) => i.number === number);
  if (!issue) throw new Error(`run #${number} is not in the recording`);
  return issue;
}
const recordedRun = (number: number, issue = issueOf(number)) => project(issue, at);
const states = (number: number) => recordedRun(number).cells.map((cell) => cell.state);
const cell = (number: number, station: string) => recordedRun(number).cells.find((c) => c.station === station)!;

// A made-up history, for the states no recorded run is in today.
function madeUp(events: [string, "on" | "off" | "closed", string?][]): RecordedIssue {
  const nodes: RecordedEvent[] = events.map(([createdAt, kind, label]) => ({
    __typename: kind === "on" ? "LabeledEvent" : kind === "off" ? "UnlabeledEvent" : "ClosedEvent",
    createdAt,
    ...(label ? { label: { name: label } } : {}),
  }));
  return { number: 99, title: "KAN-9: A made-up run", state: "OPEN", createdAt: events[0][0], closedAt: null, timelineItems: { nodes } };
}
const start = "2026-12-01T10:00:00Z";
const after = (seconds: number) => new Date(Date.parse(start) + seconds * 1000);

describe("the 11 recorded runs (the epic's oracle table)", () => {
  const table: [number, string | null, CellState[], string][] = [
    [41, "KAN-7", ["passed", "not-reached", "passed", "passed", "parked"], "Parked"],
    [39, "KAN-6", ["passed", "not-reached", "passed", "passed", "parked"], "Parked"],
    [27, "KAN-4", ["passed", "not-reached", "passed", "passed", "failed"], "Failed"],
    [19, "KAN-3", ["passed", "not-reached", "passed", "passed", "passed"], "Merged"],
    [15, "KAN-2", ["failed", "not-reached", "not-reached", "not-reached", "not-reached"], "Failed"],
    [13, "KAN-2", ["failed", "not-reached", "not-reached", "not-reached", "not-reached"], "Failed"],
    [11, "KAN-1", ["passed", "rejected", "not-reached", "not-reached", "not-reached"], "Rejected"],
    [8, "KAN-4", ["passed", "passed", "cut", "not-reached", "not-reached"], "Cut"],
    [7, null, ["passed", "failed", "not-reached", "not-reached", "not-reached"], "Failed"],
    [6, null, ["failed", "not-reached", "not-reached", "not-reached", "not-reached"], "Failed"],
    [4, null, ["passed", "rejected", "not-reached", "not-reached", "not-reached"], "Rejected"],
  ];

  it("records exactly the 11 runs, each with its whole history", () => {
    expect(issues.map((i) => i.number)).toEqual([41, 39, 27, 19, 15, 13, 11, 8, 7, 6, 4]);
    expect(issues.every((i) => i.timelineItems.pageInfo?.hasNextPage === false)).toBe(true);
  });

  it.each(table)("run #%i: card %s, cells %j, result %s", (number, card, expected, result) => {
    const run = recordedRun(number);
    expect(run.card).toBe(card);
    expect(run.cells.map((c) => c.station)).toEqual(["spec", "spec-approval", "build", "gates", "maintainer"]);
    expect(states(number)).toEqual(expected);
    expect(resultOf(run)).toBe(result);
  });

  it("splits the card from the title and reads the prepared ticket", () => {
    expect(recordedRun(41)).toMatchObject({ card: "KAN-7", title: "Price per guest for each room", ticket: "price-per-guest", url: "https://github.com/matiassemelman/agentic-sdlc/issues/41" });
    expect(recordedRun(7)).toMatchObject({ card: null, title: "Filter rooms by number of guests", ticket: "guest-filter" });
  });

  it("reports open and outcome from the history: #41 and #39 open, the rest closed", () => {
    expect(issues.filter((i) => recordedRun(i.number).open).map((i) => i.number)).toEqual([41, 39]);
    expect(recordedRun(41).outcome).toBeNull();
    expect(recordedRun(19).outcome).toBe("merged");
    expect(recordedRun(8).outcome).toBe("cut");
  });

  it("times run #41 as the table does: 23 s, 6 min 16 s, 4 min 34 s, parked since 21 Oct", () => {
    expect(cell(41, "spec").workedSeconds).toBe(23);
    expect(cell(41, "build").workedSeconds).toBe(6 * 60 + 16);
    expect(cell(41, "gates").workedSeconds).toBe(4 * 60 + 34);
    expect(cell(41, "maintainer").span).toEqual({ from: "2026-10-21T16:45:00Z", to: null });
  });

  it("gives not-reached cells no span, no waits and no time", () => {
    expect(cell(15, "build")).toEqual({ station: "build", state: "not-reached", span: null, waits: [], workedSeconds: null });
  });
});

describe("what the history does", () => {
  it("1. `escalated` is a wait inside the station, not a new station (runs #27 and #19)", () => {
    expect(recordedRun(27).cells).toHaveLength(5);
    expect(cell(27, "build").waits).toEqual([
      { from: "2026-10-21T13:08:47Z", to: "2026-10-21T13:14:02Z" },
      { from: "2026-10-21T13:22:02Z", to: "2026-10-21T13:23:16Z" },
    ]);
    expect(cell(19, "build").waits).toEqual([
      { from: "2026-10-21T01:38:06Z", to: "2026-10-21T01:40:20Z" },
      { from: "2026-10-21T01:58:46Z", to: "2026-10-21T12:04:02Z" },
    ]);
    expect(cell(19, "build").state).toBe("passed");
  });

  it("1. a station's worked time leaves its waits out: run #19's build is 63 minutes inside 11.2 hours", () => {
    const build = cell(19, "build");
    expect(Date.parse(build.span!.to!) - Date.parse(build.span!.from)).toBe(40219 * 1000);
    expect(build.workedSeconds).toBe(3769);
  });

  it("2. a run closed with its station label still on is cut at that station (run #8)", () => {
    expect(cell(8, "build")).toMatchObject({ state: "cut", span: { from: "2026-10-20T21:56:09Z", to: "2026-10-20T22:22:12Z" } });
    expect(cell(8, "spec-approval").state).toBe("passed");
    expect(recordedRun(8).outcome).toBe("cut");
  });

  it("2. the outcome decides over the station label left on (run #7)", () => {
    expect(cell(7, "spec-approval").state).toBe("failed");
    expect(recordedRun(7).outcome).toBe("failed");
  });

  it("3. a station ends when the next one starts, even before its own label goes (run #7)", () => {
    // spec: labeled 17:00:25, spec-approval labeled 17:00:46, spec unlabeled 17:00:51
    expect(cell(7, "spec").workedSeconds).toBe(21);
  });

  it("3. a station ends when its own label goes, before the next one starts (run #4)", () => {
    // spec: labeled 16:31:47, unlabeled 16:32:11, spec-approval labeled 16:32:12
    expect(cell(4, "spec").workedSeconds).toBe(24);
  });

  it("3. a station ends when the run closes (run #8)", () => {
    expect(cell(8, "build").span!.to).toBe("2026-10-20T22:22:12Z"); // the `closed` event
  });

  it("3. the next label may arrive a second before or after the last one goes (runs #8 and #41)", () => {
    expect(cell(8, "spec").span).toEqual({ from: "2026-10-20T17:02:17Z", to: "2026-10-20T17:02:42Z" });
    expect(cell(41, "spec").span).toEqual({ from: "2026-10-21T16:33:47Z", to: "2026-10-21T16:34:10Z" });
  });

  it("4. `spec:rejected` means `outcome:rejected` (run #4)", () => {
    const issue = issueOf(4);
    const legacyOnly: RecordedIssue = {
      ...issue,
      timelineItems: { nodes: issue.timelineItems.nodes.filter((e) => e.label?.name !== "outcome:rejected") },
    };
    expect(legacyOnly.timelineItems.nodes.some((e) => e.label?.name === "spec:rejected")).toBe(true);
    const run = recordedRun(4, legacyOnly);
    expect(run.outcome).toBe("rejected");
    expect(run.cells.map((c) => c.state)).toEqual(states(4));
  });

  it("4. labels it does not know change nothing (run #41)", () => {
    const issue = issueOf(41);
    const extra: RecordedEvent[] = [
      { __typename: "LabeledEvent", createdAt: "2026-10-21T16:35:00Z", label: { name: "station:deploy" } },
      { __typename: "LabeledEvent", createdAt: "2026-10-21T16:35:01Z", label: { name: "outcome:shipped" } },
      { __typename: "LabeledEvent", createdAt: "2026-10-21T16:35:02Z", label: { name: "bug" } },
    ];
    const noisy: RecordedIssue = { ...issue, timelineItems: { nodes: [...issue.timelineItems.nodes, ...extra] } };
    expect(recordedRun(41, noisy)).toEqual(recordedRun(41));
  });

  it("4. a label named like a property of Object is an unknown label, not an outcome (run #27)", () => {
    const issue = issueOf(27);
    const extra: RecordedEvent[] = ["constructor", "toString"].map((name) => ({
      __typename: "LabeledEvent",
      createdAt: "2026-10-21T13:31:00Z",
      label: { name },
    }));
    const nodes = [...issue.timelineItems.nodes.slice(0, -1), ...extra, ...issue.timelineItems.nodes.slice(-1)];
    const noisy = recordedRun(27, { ...issue, timelineItems: { nodes } });
    expect(noisy.outcome).toBe("failed");
    expect(resultOf(noisy)).toBe("Failed");
    expect(noisy).toEqual(recordedRun(27));
  });

  it("trusts the history over the issue's state", () => {
    expect(recordedRun(27, { ...issueOf(27), state: "OPEN" }).open).toBe(false);
  });
});

describe("a run that is open, with a made-up clock", () => {
  it("is running at a station of the factory", () => {
    const issue = madeUp([[start, "on", "station:spec"], ["2026-12-01T10:00:30Z", "on", "station:build"], ["2026-12-01T10:00:31Z", "off", "station:spec"]]);
    const run = project(issue, after(600));
    expect(run.cells.map((c) => c.state)).toEqual(["passed", "not-reached", "running", "not-reached", "not-reached"]);
    expect(run.cells[2]).toMatchObject({ span: { from: "2026-12-01T10:00:30Z", to: null }, workedSeconds: 570 });
    expect(resultOf(run)).toBe("Running");
  });

  it("is waiting at a station where a person decides", () => {
    const issue = madeUp([[start, "on", "station:spec"], ["2026-12-01T10:00:20Z", "on", "station:spec-approval"]]);
    const run = project(issue, after(3600));
    expect(run.cells[1].state).toBe("waiting");
    expect(resultOf(run)).toBe("Waiting");
  });

  it("is waiting while `escalated` is on inside a station, and the wait stays open", () => {
    const issue = madeUp([[start, "on", "station:build"], ["2026-12-01T10:10:00Z", "on", "escalated"]]);
    const run = project(issue, after(1200));
    expect(run.cells[2]).toMatchObject({ state: "waiting", waits: [{ from: "2026-12-01T10:10:00Z", to: null }], workedSeconds: 600 });
    expect(resultOf(run)).toBe("Waiting");
  });

  it("goes back to running when `escalated` is removed", () => {
    const issue = madeUp([[start, "on", "station:build"], ["2026-12-01T10:10:00Z", "on", "escalated"], ["2026-12-01T10:15:00Z", "off", "escalated"]]);
    expect(project(issue, after(1200)).cells[2].state).toBe("running");
  });

  it("is parked only after more than 7 days: the edge", () => {
    expect(PARKED_AFTER_SECONDS).toBe(7 * 24 * 3600);
    const issue = madeUp([[start, "on", "station:maintainer"]]);
    expect(project(issue, after(PARKED_AFTER_SECONDS)).cells[4].state).toBe("waiting");
    expect(project(issue, after(PARKED_AFTER_SECONDS + 1)).cells[4].state).toBe("parked");
    expect(resultOf(project(issue, after(PARKED_AFTER_SECONDS + 1)))).toBe("Parked");
  });

  it("parks a wait inside a station of the factory by the time since `escalated` went on", () => {
    const issue = madeUp([[start, "on", "station:build"], ["2026-12-01T12:00:00Z", "on", "escalated"]]);
    const since = Date.parse("2026-12-01T12:00:00Z") / 1000;
    const edge = new Date((since + PARKED_AFTER_SECONDS) * 1000);
    expect(project(issue, edge).cells[2].state).toBe("waiting");
    expect(project(issue, new Date(edge.getTime() + 1000)).cells[2].state).toBe("parked");
  });
});

describe("sortRuns", () => {
  it("puts open runs first, then newest first", () => {
    const runs = [4, 41, 19, 39, 27].map((n) => recordedRun(n));
    expect(sortRuns(runs).map((r) => r.number)).toEqual([41, 39, 27, 19, 4]);
  });

  it("orders the 11 recorded runs as the grid shows them", () => {
    expect(sortRuns([...issues].reverse().map((i) => recordedRun(i.number))).map((r) => r.number)).toEqual([41, 39, 27, 19, 15, 13, 11, 8, 7, 6, 4]);
  });

  it("does not change the list it was given", () => {
    const runs = [recordedRun(4), recordedRun(41)];
    sortRuns(runs);
    expect(runs.map((r) => r.number)).toEqual([4, 41]);
  });
});

describe("findRun", () => {
  const runs = issues.map((issue) => project(issue, at));

  it("finds a run by its number", () => {
    expect(findRun(runs, "19")?.number).toBe(19);
    expect(findRun(runs, "4")?.number).toBe(4);
  });

  it("finds nothing for a number that is not a run", () => {
    expect(findRun(runs, "999")).toBeUndefined();
    expect(findRun(runs, "0")).toBeUndefined();
  });

  it("finds nothing for text that Number() would still read as a run's number", () => {
    for (const segment of ["abc", "", "019", "19.0", "1.9e1", "0x13", " 19", "19 ", "+19", "-19"]) {
      expect(findRun(runs, segment), `"${segment}"`).toBeUndefined();
    }
  });
});
