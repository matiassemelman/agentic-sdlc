// The band on top of the panel: a pure function from the runs and a clock to its headline, its colour and its list (STAGE-003-003).
import { formatDate, formatDuration } from "./format";
import { PERSON_STATIONS, resultOf, type Cell, type RunView, type Station } from "./project";

export const STATION_NAMES: Record<Station, string> = {
  spec: "Spec",
  "spec-approval": "Spec review",
  build: "Build",
  gates: "Gates",
  maintainer: "Merge",
};

// Colour pairs of the band. A test holds each one to WCAG AA.
export const BAND_COLOURS = {
  waiting: { background: "#F2A900", text: "#16202A" },
  running: { background: "#1F6FB2", text: "#FFFFFF" },
  idle: { background: "#16202A", text: "#FFFFFF" },
} as const;

export type BandKind = keyof typeof BAND_COLOURS;
export type BandRun = { number: number; card: string | null; title: string; station: string; how: string };
export type Band = { kind: BandKind; headline: string; background: string; text: string; summary: string | null; runs: BandRun[] };

const runs = (count: number) => `${count} ${count === 1 ? "run" : "runs"}`;

// Where the run is now: the last station it reached.
const currentCell = (run: RunView): Cell | undefined => run.cells.filter((cell) => cell.state !== "not-reached").at(-1);

// When the run's current wait began: a person's station waits from its start, a station of the factory from `escalated`.
// A waiting or parked cell always has one; a running cell has none.
function waitStart(cell: Cell): string {
  const iso = PERSON_STATIONS.includes(cell.station) ? cell.span?.from : cell.waits.find((wait) => wait.to === null)?.from;
  return iso ?? "";
}

function bandRun(run: RunView, now: Date): BandRun {
  const cell = currentCell(run);
  const base = { number: run.number, card: run.card, title: run.title };
  if (!cell) return { ...base, station: "Not started", how: "just opened" };
  const since = waitStart(cell);
  const station = STATION_NAMES[cell.station];
  if (cell.state === "parked") return { ...base, station, how: `parked since ${formatDate(since)}` };
  if (cell.state === "waiting") return { ...base, station, how: `waiting ${formatDuration((now.getTime() - Date.parse(since)) / 1000)}` };
  return { ...base, station, how: `running ${formatDuration(cell.workedSeconds ?? 0)}` };
}

export function band(all: RunView[], now: Date): Band {
  const waiting = all.filter((run) => resultOf(run) === "Waiting");
  const running = all.filter((run) => resultOf(run) === "Running");
  const parked = all.filter((run) => resultOf(run) === "Parked");
  const list = (found: RunView[]) => found.map((run) => bandRun(run, now));

  if (waiting.length > 0) {
    const headline = waiting.length === 1 ? "1 run waits for a person" : `${waiting.length} runs wait for a person`;
    return { kind: "waiting", headline, background: BAND_COLOURS.waiting.background, text: BAND_COLOURS.waiting.text, summary: null, runs: list(waiting) };
  }
  if (running.length > 0) {
    return { kind: "running", headline: `${runs(running.length)} on the line`, background: BAND_COLOURS.running.background, text: BAND_COLOURS.running.text, summary: null, runs: list(running) };
  }

  // Nothing moves. Parked runs are listed, but they never turn the band amber (EPIC-003, D3).
  let summary: string | null = null;
  if (parked.length > 0) {
    const entries = list(parked);
    const stations = new Set(entries.map((entry) => entry.station));
    const oldest = parked.map((run) => waitStart(currentCell(run) as Cell)).sort((a, b) => Date.parse(a) - Date.parse(b))[0];
    summary = `${runs(parked.length)} parked${stations.size === 1 ? ` at ${[...stations][0]}` : ""} since ${formatDate(oldest)}`;
  }
  return { kind: "idle", headline: "The line is idle", background: BAND_COLOURS.idle.background, text: BAND_COLOURS.idle.text, summary, runs: list(parked) };
}
