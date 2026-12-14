import { describe, expect, it } from "vitest";
import { band } from "./band";
import { runEvents } from "./events";
import { project, resultOf, type CellState, type RecordedEvent, type RecordedIssue } from "./project";
import recorded from "./recorded-runs.json";
import before from "./work-before-not-needed.json";
import { workBar } from "./workbar";

const { recordedAt, issues } = recorded as unknown as { recordedAt: string; issues: RecordedIssue[] };
const at = new Date(recordedAt);
const runOf = (number: number) => project(issues.find((i) => i.number === number)!, at);
const states = (number: number) => runOf(number).cells.map((cell) => cell.state);

function madeUp(events: [string, "on" | "off", string][]): RecordedIssue {
  const nodes: RecordedEvent[] = events.map(([createdAt, kind, label]) => ({ __typename: kind === "on" ? "LabeledEvent" : "UnlabeledEvent", createdAt, label: { name: label } }));
  return { number: 99, title: "KAN-9: A made-up run", state: "OPEN", createdAt: events[0][0], closedAt: null, timelineItems: { nodes } };
}

describe("a station the run did not need (STAGE-003-007)", () => {
  it.each([41, 39, 27, 19])("run #%i went from spec to build: its spec approval is not needed", (number) => {
    expect(states(number).slice(0, 3)).toEqual(["passed", "not-needed", "passed"]);
  });

  it.each([15, 13, 6])("run #%i stopped in spec: every station after it is not reached", (number) => {
    expect(states(number).slice(1)).toEqual(["not-reached", "not-reached", "not-reached", "not-reached"]);
  });

  it.each<[number, CellState]>([
    [11, "rejected"],
    [8, "passed"],
    [7, "failed"],
    [4, "rejected"],
  ])("run #%i: the spec approval is what it was, %s", (number, state) => {
    expect(runOf(number).cells[1].state).toBe(state);
  });

  it("a not-needed cell has no span, no waits and no time, like a station not reached", () => {
    expect(runOf(19).cells[1]).toEqual({ station: "spec-approval", state: "not-needed", span: null, waits: [], workedSeconds: null });
  });

  it("any station can be passed over, and only one with a later station is: gates after build", () => {
    const run = project(madeUp([["2026-12-01T10:00:00Z", "on", "station:spec"], ["2026-12-01T10:05:00Z", "on", "station:gates"]]), at);
    expect(run.cells.map((cell) => cell.state)).toEqual(["passed", "not-needed", "not-needed", "running", "not-reached"]);
  });
});

describe("the blocks, flags and events of the runs that passed over the spec approval", () => {
  it.each([19, 41, 27, 8])("run #%i is what it was before this stage", (number) => {
    const run = runOf(number);
    expect({ bar: workBar(run, at), events: runEvents(run) }).toEqual(before[String(number) as keyof typeof before]);
  });
});

describe("where a run is when it passed over the spec approval", () => {
  // Spec, then build, with no `station:spec-approval` in between.
  const history = madeUp([["2026-12-01T10:00:00Z", "on", "station:spec"], ["2026-12-01T10:00:30Z", "on", "station:build"]]);
  const now = new Date("2026-12-01T10:20:30Z");

  it("is at Build in the band, never at the spec approval", () => {
    const run = project(history, now);
    expect(resultOf(run)).toBe("Running");
    expect(band([run], now).runs).toEqual([{ number: 99, card: "KAN-9", title: "A made-up run", station: "Build", how: "running 20 min" }]);
  });

  it("is still at Build when build waits for a person", () => {
    const stopped = madeUp([["2026-12-01T10:00:00Z", "on", "station:spec"], ["2026-12-01T10:00:30Z", "on", "station:build"], ["2026-12-01T10:10:30Z", "on", "escalated"]]);
    expect(band([project(stopped, now)], now).runs[0]).toMatchObject({ station: "Build", how: "waiting 10 min" });
  });
});

describe("the work bar leaves out the stations the run did not need or reach", () => {
  const now = new Date("2026-12-01T10:20:00Z");
  const barOf = (events: [string, "on" | "off", string][]) => workBar(project(madeUp(events), now), now);

  it("draws no block for a build that was passed over: spec and gates only", () => {
    const bar = barOf([["2026-12-01T10:00:00Z", "on", "station:spec"], ["2026-12-01T10:05:00Z", "on", "station:gates"]]);
    expect(bar.blocks.map((block) => block.station)).toEqual(["spec", "gates"]);
  });

  it("draws no block for a spec that was passed over: build only", () => {
    const bar = barOf([["2026-12-01T10:00:00Z", "on", "station:build"]]);
    expect(bar.blocks.map((block) => block.station)).toEqual(["build"]);
  });
});
