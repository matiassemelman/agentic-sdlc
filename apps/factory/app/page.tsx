import recorded from "../lib/panel/recorded-runs.json";
import { formatDate, formatDuration } from "../lib/panel/format";
import { project, resultOf, sortRuns, type Cell, type CellState, type RecordedIssue, type RunView } from "../lib/panel/project";
import { Shape, stateLabel } from "./shapes";

const { recordedAt, issues } = recorded as unknown as { recordedAt: string; issues: RecordedIssue[] };

const COLUMNS = [
  { name: "Spec", who: "agent" },
  { name: "Spec review", who: "a person" },
  { name: "Build", who: "agent" },
  { name: "Gates", who: "CI" },
  { name: "Merge", who: "the Maintainer" },
];

const LEGEND: { state: CellState; label: string }[] = [
  { state: "not-reached", label: stateLabel("not-reached") },
  { state: "running", label: stateLabel("running") },
  { state: "passed", label: stateLabel("passed") },
  { state: "waiting", label: stateLabel("waiting") },
  { state: "parked", label: `${stateLabel("parked")}, waiting for more than 7 days` },
  { state: "failed", label: "Failed or rejected" },
  { state: "cut", label: `${stateLabel("cut")}, stopped with its station still on` },
];

const RESULT_STATE: Record<ReturnType<typeof resultOf>, CellState> = {
  Merged: "passed",
  Failed: "failed",
  Rejected: "rejected",
  Cut: "cut",
  Parked: "parked",
  Waiting: "waiting",
  Running: "running",
};

const TEXT_CLASS: Partial<Record<CellState, string>> = { failed: "failed-text", rejected: "failed-text", running: "running-text" };

const stoppedFor = (count: number) => `stopped ${count === 1 ? "once" : count === 2 ? "twice" : `${count} times`} for a person`;

function StationCell({ cell }: { cell: Cell }) {
  const factory = cell.station === "spec" || cell.station === "build" || cell.station === "gates";
  return (
    <td>
      <span className="state">
        <Shape state={cell.state} />
        <span className={TEXT_CLASS[cell.state]}>{stateLabel(cell.state).toLowerCase()}</span>
      </span>
      {cell.state === "parked" && cell.span ? <span className="small">since {formatDate(cell.span.from)}</span> : null}
      {cell.state !== "parked" && cell.workedSeconds !== null ? <span className="small">{formatDuration(cell.workedSeconds)}</span> : null}
      {factory && cell.waits.length > 0 ? <span className="small">{stoppedFor(cell.waits.length)}</span> : null}
    </td>
  );
}

function Row({ run }: { run: RunView }) {
  const result = resultOf(run);
  const state = RESULT_STATE[result];
  return (
    <tr>
      <th scope="row">
        {run.card ? (
          <>
            <span className="card">{run.card}</span> {run.title}
          </>
        ) : (
          run.title
        )}
        <a className="small" href={run.url}>
          run #{run.number}
          {run.card ? "" : ", no card"}
        </a>
      </th>
      {run.cells.map((cell) => (
        <StationCell key={cell.station} cell={cell} />
      ))}
      <td>
        <span className="state">
          <Shape state={state} />
          <span className={TEXT_CLASS[state]}>{result}</span>
        </span>
      </td>
    </tr>
  );
}

export default function Home() {
  const now = new Date(recordedAt);
  const runs = sortRuns(issues.map((issue) => project(issue, now)));
  return (
    <main className="panel">
      <h1>agentic-sdlc factory</h1>
      <p className="lede">Every run of the factory, station by station. People decide on the board.</p>
      <div className="scroll" role="region" aria-label="Runs, station by station" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th scope="col">Run</th>
              {COLUMNS.map((column) => (
                <th key={column.name} scope="col">
                  {column.name}
                  <small>{column.who}</small>
                </th>
              ))}
              <th scope="col">Result</th>
            </tr>
          </thead>
          <tbody>
            {runs.map((run) => (
              <Row key={run.number} run={run} />
            ))}
          </tbody>
        </table>
      </div>
      <ul className="legend" aria-label="Legend">
        {LEGEND.map((item) => (
          <li key={item.state}>
            <Shape state={item.state} />
            {item.label}
          </li>
        ))}
      </ul>
      <p className="recorded">Recorded from GitHub on {formatDate(recordedAt, { year: true })}, not live yet.</p>
    </main>
  );
}
