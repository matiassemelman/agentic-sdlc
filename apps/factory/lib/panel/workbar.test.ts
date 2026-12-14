import { describe, expect, it } from "vitest";
import recorded from "./recorded-runs.json";
import { BAR_PX, MIN_BLOCK_PERCENT, workBar } from "./workbar";
import { project, type RecordedEvent, type RecordedIssue } from "./project";

const { recordedAt, issues } = recorded as unknown as { recordedAt: string; issues: RecordedIssue[] };
const at = new Date(recordedAt);
const barOf = (number: number) => workBar(project(issues.find((i) => i.number === number)!, at), at);

// A made-up history, for the cases no recorded run is in.
function madeUp(events: [string, "on" | "off", string][]): RecordedIssue {
  const nodes: RecordedEvent[] = events.map(([createdAt, kind, label]) => ({
    __typename: kind === "on" ? "LabeledEvent" : "UnlabeledEvent",
    createdAt,
    label: { name: label },
  }));
  return { number: 99, title: "KAN-9: A made-up run", state: "OPEN", createdAt: events[0][0], closedAt: null, timelineItems: { nodes } };
}
const day = "2026-12-01T";
const madeUpBar = (events: [string, "on" | "off", string][], now: string) => workBar(project(madeUp(events), new Date(day + now)), new Date(day + now));

describe("the work bar of run #19, merged after two stops in build", () => {
  const bar = barOf(19);

  it("has the blocks spec, build and gates, and build worked 63 min", () => {
    expect(bar.blocks.map((b) => b.station)).toEqual(["spec", "build", "gates"]);
    expect(bar.blocks.map((b) => b.seconds)).toEqual([22, 3769, 67]);
    expect(bar.blocks[1].label).toBe("build 63 min");
    expect(bar.totalSeconds).toBe(3858);
  });

  it("has three flags: 2 min and 10.1 h inside build, 4 min at the end", () => {
    expect(bar.flags.map((f) => [f.station, f.label])).toEqual([
      ["build", "2 min"],
      ["build", "10.1 h"],
      ["maintainer", "4 min"],
    ]);
    expect(bar.flags.every((f) => f.kind === "stopped")).toBe(true);
  });

  it("puts the flags where the run stopped: 66 s and 19.5 min into build, and at the end of the bar", () => {
    const build = bar.blocks[1];
    expect(bar.flags[0].at).toBeCloseTo(build.left + (build.width * 66) / 3769, 5);
    expect(bar.flags[1].at).toBeCloseTo(build.left + (build.width * 1172) / 3769, 5);
    expect(bar.flags[2].at).toBeCloseTo(100, 5);
  });

  it("ends with the result, merged", () => {
    expect(bar.result).toBe("Merged");
  });

  it("lays the blocks end to end across the whole bar", () => {
    bar.blocks.forEach((block, i) => {
      if (i > 0) expect(block.left).toBeCloseTo(bar.blocks[i - 1].left + bar.blocks[i - 1].width, 5);
    });
    const last = bar.blocks.at(-1)!;
    expect(last.left + last.width).toBeCloseTo(100, 5);
  });

  it("puts build's label in a stretch where no flag's pole crosses it", () => {
    const label = bar.blocks[1].labelPx!;
    for (const flag of bar.flags) {
      const pole = (flag.at / 100) * BAR_PX;
      expect(pole < label.from || pole > label.to, `flag at ${flag.at}`).toBe(true);
    }
    expect(label.from).toBeGreaterThan((bar.flags[1].at / 100) * BAR_PX); // there is room only after the second flag
  });

  it("keeps the 22 s and the 67 s blocks visible, and names only the block that is wide enough", () => {
    expect(bar.blocks[0].width).toBe(MIN_BLOCK_PERCENT);
    expect(bar.blocks[2].width).toBe(MIN_BLOCK_PERCENT);
    expect(bar.blocks[0].label).toBeNull();
    expect(bar.blocks[2].label).toBeNull();
  });
});

describe("the work bar of run #41, parked at the Merge", () => {
  const bar = barOf(41);

  it("has three blocks and one grey flag, parked since 21 Oct", () => {
    expect(bar.blocks.map((b) => b.station)).toEqual(["spec", "build", "gates"]);
    expect(bar.flags).toHaveLength(1);
    expect(bar.flags[0]).toMatchObject({ station: "maintainer", kind: "parked", label: "parked since 21 Oct" });
    expect(bar.flags[0].at).toBeCloseTo(100, 5);
    expect(bar.result).toBe("Parked");
  });

  it("does not count the 54 days of the calendar as work", () => {
    expect(bar.totalSeconds).toBe(23 + 376 + 274);
  });
});

describe("the work bar of run #8, cut in build", () => {
  const bar = barOf(8);

  it("ends after build, as cut", () => {
    expect(bar.blocks.map((b) => b.station)).toEqual(["spec", "build"]);
    expect(bar.result).toBe("Cut");
  });

  it("has no width for the 4.9 h at Spec review: a stop is not work", () => {
    expect(bar.totalSeconds).toBe(25 + 1563);
    expect(bar.flags).toHaveLength(1);
    expect(bar.flags[0]).toMatchObject({ station: "spec-approval", kind: "stopped", label: "4.9 h" });
    expect(bar.flags[0].at).toBeCloseTo(bar.blocks[0].left + bar.blocks[0].width, 5);
  });
});

describe("a run with nothing to draw", () => {
  it("has an empty bar when no station was reached, and a block of 3 % when one has just begun", () => {
    expect(madeUpBar([[day + "10:00:00Z", "on", "run"]], "10:00:00Z").blocks).toEqual([]);
    const begun = madeUpBar([[day + "10:00:00Z", "on", "station:spec"]], "10:00:00Z");
    expect(begun.blocks).toHaveLength(1);
    expect(begun.blocks[0].width).toBe(MIN_BLOCK_PERCENT);
    expect(begun.blocks[0].label).toBeNull();
  });
});

describe("a stop that is still open", () => {
  const history: [string, "on" | "off", string][] = [
    [day + "10:00:00Z", "on", "station:spec"],
    [day + "10:00:20Z", "on", "station:build"],
    [day + "10:00:21Z", "off", "station:spec"],
    [day + "10:10:20Z", "on", "escalated"],
  ];

  it("is a waiting flag with its length so far, and the work stops at its start", () => {
    const bar = madeUpBar(history, "10:40:20Z");
    expect(bar.flags).toHaveLength(1);
    expect(bar.flags[0]).toMatchObject({ kind: "waiting", label: "waiting 30 min", station: "build" });
    expect(bar.blocks.map((b) => b.seconds)).toEqual([20, 600]);
    expect(bar.flags[0].at).toBeCloseTo(100, 5);
    expect(bar.result).toBe("Waiting");
  });

  it("is a grey parked flag once it has lasted more than 7 days", () => {
    const week = (seconds: number) => {
      const now = new Date(Date.parse(day + "10:10:20Z") + seconds * 1000);
      return workBar(project(madeUp(history), now), now).flags[0];
    };
    expect(week(7 * 86400).kind).toBe("waiting");
    expect(week(7 * 86400 + 1)).toMatchObject({ kind: "parked", label: "parked since 1 Dec" });
  });
});

describe("two stops at the same point (labels must not print over each other)", () => {
  // Build starts at 10:00:20. It stops at 10:01:20 for 4 min and again at 10:05:20 for 4 min:
  // both stops are 60 s into the work.
  const history: [string, "on" | "off", string][] = [
    [day + "10:00:00Z", "on", "station:spec"],
    [day + "10:00:20Z", "on", "station:build"],
    [day + "10:00:21Z", "off", "station:spec"],
    [day + "10:01:20Z", "on", "escalated"],
    [day + "10:05:20Z", "off", "escalated"],
    [day + "10:05:20Z", "on", "escalated"],
    [day + "10:09:20Z", "off", "escalated"],
    [day + "10:30:20Z", "on", "station:gates"],
    [day + "10:30:21Z", "off", "station:build"],
  ];
  const bar = madeUpBar(history, "10:31:00Z");

  it("sits two flags on one point", () => {
    expect(bar.flags).toHaveLength(2);
    expect(bar.flags[1].at).toBeCloseTo(bar.flags[0].at, 5);
  });

  it("gives the second label another row", () => {
    expect(bar.flags.map((f) => f.lane)).toEqual([0, 1]);
    expect(bar.lanes).toBe(2);
  });

  it("never prints two labels over each other in one row, at 375 px, on any recorded run", () => {
    for (const bars of [bar, ...issues.map((i) => barOf(i.number))]) {
      for (const a of bars.flags) {
        expect(a.labelPx.from).toBeGreaterThanOrEqual(0);
        expect(a.labelPx.to).toBeLessThanOrEqual(BAR_PX);
        for (const b of bars.flags) {
          if (a !== b && a.lane === b.lane) expect(a.labelPx.to <= b.labelPx.from || b.labelPx.to <= a.labelPx.from).toBe(true);
        }
      }
    }
  });
});

describe("the blocks of every recorded run", () => {
  it("are all at least the minimum wide, and never NaN", () => {
    for (const issue of issues) {
      const bar = barOf(issue.number);
      for (const block of bar.blocks) {
        expect(Number.isFinite(block.left + block.width)).toBe(true);
        expect(block.width).toBeGreaterThanOrEqual(MIN_BLOCK_PERCENT);
      }
    }
  });
});
