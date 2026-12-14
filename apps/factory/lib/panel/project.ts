// The view of a run: a pure function from one issue's label history and a clock (STAGE-003-001).
// It reads nothing else, so a test can set any clock.

export type Station = "spec" | "spec-approval" | "build" | "gates" | "maintainer";
export type CellState = "not-reached" | "not-needed" | "running" | "passed" | "waiting" | "parked" | "failed" | "rejected" | "cut";
export type Span = { from: string; to: string | null };
export type Cell = { station: Station; state: CellState; span: Span | null; waits: Span[]; workedSeconds: number | null };
export type Outcome = "merged" | "failed" | "rejected" | "cut";
export type RunView = {
  number: number;
  card: string | null;
  ticket: string | null;
  title: string;
  url: string;
  open: boolean;
  closedAt: string | null; // when the run closed, from the history
  outcome: Outcome | null;
  cells: Cell[];
};

export type RecordedEvent = {
  __typename: "LabeledEvent" | "UnlabeledEvent" | "ClosedEvent";
  createdAt: string;
  label?: { name: string };
};
export type RecordedIssue = {
  number: number;
  title: string;
  state: string;
  createdAt: string;
  closedAt: string | null;
  timelineItems: { pageInfo?: { hasNextPage: boolean }; nodes: RecordedEvent[] };
};

export const STATIONS: readonly Station[] = ["spec", "spec-approval", "build", "gates", "maintainer"];
// A wait open for longer than this is parked (EPIC-003, D3).
export const PARKED_AFTER_SECONDS = 7 * 24 * 60 * 60;

const REPO_URL = "https://github.com/matiassemelman/agentic-sdlc";
// The stations where a person decides: their whole span is a wait.
export const PERSON_STATIONS: readonly Station[] = ["spec-approval", "maintainer"];
// `spec:rejected` is the older name of `outcome:rejected`.
const OUTCOME_LABELS: Record<string, Exclude<Outcome, "cut">> = {
  "outcome:merged": "merged",
  "outcome:failed": "failed",
  "outcome:rejected": "rejected",
  "spec:rejected": "rejected",
};

type Event = { seconds: number; iso: string; kind: "on" | "off" | "closed"; label: string; station: Station | undefined };

const toSeconds = (iso: string) => Date.parse(iso) / 1000;

function stationOf(label: string): Station | undefined {
  const name = label.startsWith("station:") ? label.slice("station:".length) : "";
  return STATIONS.find((station) => station === name);
}

function toEvents(nodes: RecordedEvent[]): Event[] {
  const events = nodes.map((node): Event => {
    const label = node.label?.name ?? "";
    const kind = node.__typename === "LabeledEvent" ? "on" : node.__typename === "UnlabeledEvent" ? "off" : "closed";
    return { seconds: toSeconds(node.createdAt), iso: node.createdAt, kind, label, station: stationOf(label) };
  });
  // Sorting is stable: events with the same second keep the order GitHub gave them.
  return events.sort((a, b) => a.seconds - b.seconds);
}

function waitsOf(events: Event[], closedAt: string | null): Span[] {
  const waits: Span[] = [];
  let open: Span | null = null;
  for (const event of events) {
    if (event.label !== "escalated") continue; // the guard: `escalated` is a wait, never a station
    if (event.kind === "on" && !open) {
      open = { from: event.iso, to: null };
      waits.push(open);
    } else if (event.kind === "off" && open) {
      open.to = event.iso;
      open = null;
    }
  }
  if (open) open.to = closedAt; // closed with `escalated` still on: the wait ends with the run
  return waits;
}

function endOf(events: Event[], start: number, station: Station): Event | null {
  for (const event of events.slice(start + 1)) {
    const ends =
      (event.kind === "on" && event.station !== undefined && event.station !== station) || // the next station starts
      (event.kind === "off" && event.station === station) || // its own label goes
      event.kind === "closed"; // the run closes
    if (ends) return event;
  }
  return null;
}

const length = (span: Span, now: number) => Math.max(0, (span.to === null ? now : toSeconds(span.to)) - toSeconds(span.from));

export function project(issue: RecordedIssue, now: Date): RunView {
  const clock = now.getTime() / 1000;
  const events = toEvents(issue.timelineItems.nodes);
  const closedEvent = events.find((event) => event.kind === "closed");
  const open = closedEvent === undefined; // the history, not the issue's `state`, says whether it closed
  const closedAt = closedEvent?.iso ?? null;

  const fromLabels = events.find((event) => event.kind === "on" && Object.hasOwn(OUTCOME_LABELS, event.label));
  // A closed run with no outcome label was cut: it stopped with its station still on.
  const outcome: Outcome | null = open ? null : fromLabels ? OUTCOME_LABELS[fromLabels.label] : "cut";

  const starts = STATIONS.map((station) => events.findIndex((event) => event.kind === "on" && event.station === station));
  // The station that began last is the one the run is at, or stopped at.
  let last = -1;
  starts.forEach((start, i) => {
    if (start !== -1 && (last === -1 || events[start].seconds >= events[starts[last]].seconds)) last = i;
  });
  const waits = waitsOf(events, closedAt);

  const cells = STATIONS.map((station, i): Cell => {
    if (starts[i] === -1) {
      // A station with no label, when a later one has one, was passed over (EPIC-003, "what the history does", 5).
      const passedOver = starts.slice(i + 1).some((start) => start !== -1);
      return { station, state: passedOver ? "not-needed" : "not-reached", span: null, waits: [], workedSeconds: null };
    }
    const current = open && i === last;
    const from = events[starts[i]].iso;
    const span: Span = { from, to: current ? null : (endOf(events, starts[i], station)?.iso ?? null) };
    const inside = waits
      .filter((wait) => toSeconds(wait.from) >= toSeconds(from) && (span.to === null || toSeconds(wait.from) < toSeconds(span.to)))
      .map((wait): Span => ({ from: wait.from, to: span.to !== null && (wait.to === null || toSeconds(wait.to) > toSeconds(span.to)) ? span.to : wait.to }));

    let state: CellState = "passed";
    if (current) {
      const person = PERSON_STATIONS.includes(station);
      const openWait = inside.find((wait) => wait.to === null);
      const since = person ? from : openWait?.from;
      state = since === undefined ? "running" : clock - toSeconds(since) > PARKED_AFTER_SECONDS ? "parked" : "waiting";
    } else if (!open && i === last) {
      state = outcome === "merged" || outcome === null ? "passed" : outcome;
    }

    const waited = PERSON_STATIONS.includes(station) ? 0 : inside.reduce((sum, wait) => sum + length(wait, clock), 0);
    return { station, state, span, waits: inside, workedSeconds: length(span, clock) - waited };
  });

  const card = /^([A-Z][A-Z0-9]*-\d+):\s*/.exec(issue.title);
  const ticket = events.find((event) => event.kind === "on" && event.label.startsWith("ticket:"));
  return {
    number: issue.number,
    card: card ? card[1] : null,
    ticket: ticket ? ticket.label.slice("ticket:".length) : null,
    title: card ? issue.title.slice(card[0].length) : issue.title,
    url: `${REPO_URL}/issues/${issue.number}`,
    open,
    closedAt,
    outcome,
    cells,
  };
}

// Open runs first, then by run number, newest first.
export function sortRuns(runs: RunView[]): RunView[] {
  return [...runs].sort((a, b) => Number(b.open) - Number(a.open) || b.number - a.number);
}

// Only a plain number can name a run: "019", "1e1" and "0x13" are not run #19.
export const isRunNumber = (segment: string) => /^[1-9]\d*$/.test(segment);

// The run a path segment names.
export function findRun(runs: RunView[], segment: string): RunView | undefined {
  return isRunNumber(segment) ? runs.find((run) => run.number === Number(segment)) : undefined;
}

// A station the run got to: not-reached and not-needed cells have no span, no block, no flag and no event.
export const reached = (cell: Cell) => cell.state !== "not-reached" && cell.state !== "not-needed";

// The word the grid's Result column shows.
export function resultOf(run: RunView): "Merged" | "Failed" | "Rejected" | "Cut" | "Parked" | "Waiting" | "Running" {
  if (run.outcome === "merged") return "Merged";
  if (run.outcome === "failed") return "Failed";
  if (run.outcome === "rejected") return "Rejected";
  if (run.outcome === "cut") return "Cut";
  const current = run.cells.filter(reached).at(-1);
  return current?.state === "parked" ? "Parked" : current?.state === "waiting" ? "Waiting" : "Running";
}
