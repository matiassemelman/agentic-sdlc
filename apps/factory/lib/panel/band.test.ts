import { describe, expect, it } from "vitest";
import { band, BAND_COLOURS } from "./band";
import recorded from "./recorded-runs.json";
import { project, sortRuns, type RecordedEvent, type RecordedIssue, type RunView } from "./project";

const { recordedAt, issues } = recorded as unknown as { recordedAt: string; issues: RecordedIssue[] };
const at = new Date(recordedAt);
const recordedRuns = () => sortRuns(issues.map((issue) => project(issue, at)));

// A made-up open run, for the states no recorded run is in today.
function madeUp(number: number, events: [string, "on" | "off", string][], now: Date): RunView {
  const nodes: RecordedEvent[] = events.map(([createdAt, kind, label]) => ({
    __typename: kind === "on" ? "LabeledEvent" : "UnlabeledEvent",
    createdAt,
    label: { name: label },
  }));
  const issue: RecordedIssue = { number, title: `KAN-${number}: Run ${number}`, state: "OPEN", createdAt: events[0][0], closedAt: null, timelineItems: { nodes } };
  return project(issue, now);
}
const start = "2026-12-01T10:00:00Z";
const after = (seconds: number) => new Date(Date.parse(start) + seconds * 1000);
const parkedRun = (number: number, station: string, when = start) => madeUp(number, [[when, "on", `station:${station}`]], after(20 * 24 * 3600));
// Built at the same clock as the band reads, 20 minutes after `start`.
const waitingRun = (number: number) => madeUp(number, [[start, "on", "station:spec"], ["2026-12-01T10:00:20Z", "on", "station:spec-approval"]], after(1200));
const runningRun = (number: number) => madeUp(number, [[start, "on", "station:build"]], after(1200));

describe("the band", () => {
  it("reads 'The line is idle' on today's runs, with #41 and #39 under it", () => {
    const result = band(recordedRuns(), at);
    expect(result).toMatchObject({ kind: "idle", headline: "The line is idle", summary: "2 runs parked at Merge since 21 Oct", background: "#16202A", text: "#FFFFFF" });
    expect(result.runs).toEqual([
      { number: 41, card: "KAN-7", title: "Price per guest for each room", station: "Merge", how: "parked since 21 Oct" },
      { number: 39, card: "KAN-6", title: "Sort the rooms by price", station: "Merge", how: "parked since 21 Oct" },
    ]);
  });

  it("waiting wins over running: amber, with each run's card, title, station and how long", () => {
    const result = band([runningRun(2), waitingRun(1)], after(1200));
    expect(result).toMatchObject({ kind: "waiting", headline: "1 run waits for a person", background: "#F2A900", text: "#16202A", summary: null });
    expect(result.runs).toEqual([{ number: 1, card: "KAN-1", title: "Run 1", station: "Spec approval", how: "waiting 20 min" }]);
  });

  it("counts the runs that wait", () => {
    expect(band([waitingRun(1), waitingRun(2)], after(1200)).headline).toBe("2 runs wait for a person");
  });

  it("running wins over idle: blue", () => {
    const result = band([parkedRun(3, "maintainer"), runningRun(1)], after(1200));
    expect(result).toMatchObject({ kind: "running", headline: "1 run on the line", background: "#1F6FB2", text: "#FFFFFF" });
    expect(result.runs).toEqual([{ number: 1, card: "KAN-1", title: "Run 1", station: "Build", how: "running 20 min" }]);
    expect(band([runningRun(1), runningRun(2)], after(1200)).headline).toBe("2 runs on the line");
  });

  it("a parked run never turns the band amber: it leaves the line idle", () => {
    const result = band([parkedRun(1, "spec-approval")], after(20 * 24 * 3600));
    expect(result.kind).toBe("idle");
    expect(result.background).not.toBe(BAND_COLOURS.waiting.background);
    expect(result.summary).toBe("1 run parked at Spec approval since 1 Dec");
  });

  it("a wait inside a station of the factory counts: `escalated` makes the run wait, a week later it is parked", () => {
    const events: [string, "on" | "off", string][] = [[start, "on", "station:build"], ["2026-12-01T10:10:00Z", "on", "escalated"]];
    expect(band([madeUp(1, events, after(3600))], after(3600))).toMatchObject({ kind: "waiting", runs: [{ station: "Build", how: "waiting 50 min" }] });
    expect(band([madeUp(1, events, after(8 * 24 * 3600))], after(8 * 24 * 3600)).kind).toBe("idle");
  });

  it("parked runs at different stations are summed up without a station", () => {
    const result = band([parkedRun(1, "spec-approval", "2026-12-02T10:00:00Z"), parkedRun(2, "maintainer")], after(20 * 24 * 3600));
    expect(result.summary).toBe("2 runs parked since 1 Dec");
  });

  it("closed runs are not on the line: only the ones that are open count", () => {
    const closed = recordedRuns().filter((run) => !run.open);
    expect(band(closed, at)).toMatchObject({ kind: "idle", summary: null, runs: [] });
  });

  it("a run with no station yet is on the line", () => {
    const run = madeUp(5, [[start, "on", "ticket:price-per-guest"]], after(60));
    expect(band([run], after(60))).toMatchObject({ kind: "running", headline: "1 run on the line", runs: [{ station: "Not started", how: "just opened" }] });
  });
});
