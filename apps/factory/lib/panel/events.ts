// The events of a run, oldest first, for the list under the work bar (STAGE-003-004).
// They come from the view the grid already has: the station spans, the stops and the outcome. Nothing an agent wrote.
import { STATION_NAMES } from "./band";
import { PERSON_STATIONS, type RunView, type Station } from "./project";

// `anchor` is set on the first event of a station: the grid links its cell there.
export type RunEvent = { at: string; text: string; anchor: Station | null };

export function runEvents(run: RunView): RunEvent[] {
  const events: RunEvent[] = [];
  for (const cell of run.cells) {
    if (cell.state === "not-reached" || cell.span === null) continue;
    const name = STATION_NAMES[cell.station];
    if (PERSON_STATIONS.includes(cell.station)) {
      events.push({ at: cell.span.from, text: `stopped for a person at ${name}`, anchor: cell.station });
      continue;
    }
    events.push({ at: cell.span.from, text: `entered ${name}`, anchor: cell.station });
    for (const wait of cell.waits) {
      events.push({ at: wait.from, text: "stopped for a person", anchor: null });
      // A run closed while it was stopped has its wait end with the run, not with a person.
      if (wait.to !== null && wait.to !== cell.span.to) events.push({ at: wait.to, text: "resumed", anchor: null });
    }
  }
  const last = run.cells.filter((cell) => cell.state !== "not-reached").at(-1);
  if (run.outcome !== null && last?.span?.to) events.push({ at: last.span.to, text: run.outcome, anchor: null });
  // Stable: events at the same second keep the order they were built in.
  return events.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}
