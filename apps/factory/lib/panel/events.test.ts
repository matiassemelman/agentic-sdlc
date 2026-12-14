import { describe, expect, it } from "vitest";
import recorded from "./recorded-runs.json";
import { runEvents } from "./events";
import { project, type RecordedEvent, type RecordedIssue } from "./project";

const { recordedAt, issues } = recorded as unknown as { recordedAt: string; issues: RecordedIssue[] };
const at = new Date(recordedAt);
const eventsOf = (number: number) => runEvents(project(issues.find((i) => i.number === number)!, at));
const lines = (number: number) => eventsOf(number).map((e) => `${e.at.slice(11, 19)} ${e.text}`);

describe("the events of run #19", () => {
  it("lists oldest first: each station, each stop and its end, and the merge", () => {
    expect(lines(19)).toEqual([
      "01:36:38 entered Spec",
      "01:37:00 entered Build",
      "01:38:06 stopped for a person",
      "01:40:20 resumed",
      "01:58:46 stopped for a person",
      "12:04:02 resumed",
      "12:47:19 entered Gates",
      "12:48:26 stopped for a person at Merge",
      "12:52:43 merged",
    ]);
  });

  it("anchors the first event of each reached station, and no other", () => {
    expect(eventsOf(19).map((e) => e.anchor)).toEqual(["spec", "build", null, null, null, null, "gates", "maintainer", null]);
  });
});

describe("the events of the other outcomes", () => {
  it("run #41 is parked at the Merge: its last event is the stop, with no end", () => {
    expect(lines(41).at(-1)).toBe("16:45:00 stopped for a person at Merge");
    expect(eventsOf(41).some((e) => e.text === "merged")).toBe(false);
  });

  it("run #8 was cut in build: it stops at Spec approval, then enters Build and ends cut", () => {
    expect(lines(8)).toEqual(["17:02:17 entered Spec", "17:02:42 stopped for a person at Spec approval", "21:56:09 entered Build", "22:22:12 cut"]);
  });

  it("run #11 was rejected at Spec approval", () => {
    expect(lines(11).at(-1)).toBe("23:06:31 rejected");
  });

  it("run #15 failed in Spec", () => {
    expect(lines(15).map((l) => l.slice(9))).toEqual(["entered Spec", "failed"]);
  });
});

describe("a run closed while it was stopped", () => {
  it("does not say it resumed", () => {
    const nodes: RecordedEvent[] = [
      { __typename: "LabeledEvent", createdAt: "2026-12-01T10:00:00Z", label: { name: "station:build" } },
      { __typename: "LabeledEvent", createdAt: "2026-12-01T10:05:00Z", label: { name: "escalated" } },
      { __typename: "LabeledEvent", createdAt: "2026-12-01T10:30:00Z", label: { name: "outcome:failed" } },
      { __typename: "ClosedEvent", createdAt: "2026-12-01T10:30:01Z" },
    ];
    const issue: RecordedIssue = { number: 98, title: "A made-up run", state: "CLOSED", createdAt: nodes[0].createdAt, closedAt: nodes[3].createdAt, timelineItems: { nodes } };
    expect(runEvents(project(issue, at)).map((e) => e.text)).toEqual(["entered Build", "stopped for a person", "failed"]);
  });
});

describe("a stop that ends the second the next station is entered", () => {
  const nodes: RecordedEvent[] = [
    { __typename: "LabeledEvent", createdAt: "2026-12-01T10:00:00Z", label: { name: "station:build" } },
    { __typename: "LabeledEvent", createdAt: "2026-12-01T10:05:00Z", label: { name: "escalated" } },
    { __typename: "UnlabeledEvent", createdAt: "2026-12-01T10:30:00Z", label: { name: "escalated" } },
    { __typename: "LabeledEvent", createdAt: "2026-12-01T10:30:00Z", label: { name: "station:gates" } },
    { __typename: "UnlabeledEvent", createdAt: "2026-12-01T10:30:01Z", label: { name: "station:build" } },
  ];
  const issue = (extra: RecordedEvent[]): RecordedIssue => ({ number: 97, title: "A made-up run", state: "OPEN", createdAt: nodes[0].createdAt, closedAt: null, timelineItems: { nodes: [...nodes, ...extra] } });

  it("still says it resumed, while the run is open", () => {
    expect(runEvents(project(issue([]), at)).map((e) => e.text)).toEqual(["entered Build", "stopped for a person", "resumed", "entered Gates"]);
  });

  it("still says it resumed, when the run closes later", () => {
    const closed = issue([
      { __typename: "LabeledEvent", createdAt: "2026-12-01T10:40:00Z", label: { name: "outcome:failed" } },
      { __typename: "ClosedEvent", createdAt: "2026-12-01T10:40:01Z" },
    ]);
    expect(runEvents(project(closed, at)).map((e) => e.text)).toEqual(["entered Build", "stopped for a person", "resumed", "entered Gates", "failed"]);
  });
});
