import Link from "next/link";
import { band, STATION_NAMES, type Band } from "../lib/panel/band";
import { formatDate, formatDuration, updatedAgo } from "../lib/panel/format";
import { reached, resultOf, STATIONS, type Cell, type CellState, type RunView } from "../lib/panel/project";
import type { PanelRead } from "../lib/panel/source";
import { Shape, stateLabel } from "./shapes";

// The grid shows this many runs; "Show more" shows the rest (EPIC-003, D4).
export const PAGE_SIZE = 20;

const WHO = ["agent", "a person", "agent", "CI", "the Maintainer"];

const LEGEND: { state: CellState; label: string }[] = [
  { state: "not-reached", label: stateLabel("not-reached") },
  { state: "not-needed", label: `${stateLabel("not-needed")}, the run went on without it` },
  { state: "running", label: stateLabel("running") },
  { state: "passed", label: stateLabel("passed") },
  { state: "waiting", label: stateLabel("waiting") },
  { state: "parked", label: `${stateLabel("parked")}, waiting for more than 7 days` },
  { state: "failed", label: "Failed or rejected" },
  { state: "cut", label: `${stateLabel("cut")}, stopped with its station still on` },
];

export const RESULT_STATE: Record<ReturnType<typeof resultOf>, CellState> = {
  Merged: "passed",
  Failed: "failed",
  Rejected: "rejected",
  Cut: "cut",
  Parked: "parked",
  Waiting: "waiting",
  Running: "running",
};

export const TEXT_CLASS: Partial<Record<CellState, string>> = { failed: "failed-text", rejected: "failed-text", running: "running-text", "not-needed": "muted-text" };

const stoppedFor = (count: number) => `stopped ${count === 1 ? "once" : count === 2 ? "twice" : `${count} times`} for a person`;

function StationCell({ cell, run }: { cell: Cell; run: RunView }) {
  const factory = cell.station === "spec" || cell.station === "build" || cell.station === "gates";
  const content = (
    <>
      <span className="state">
        <Shape state={cell.state} />
        <span className="station-name">{STATION_NAMES[cell.station]}</span>
        <span className={`label ${TEXT_CLASS[cell.state] ?? ""}`}>{stateLabel(cell.state).toLowerCase()}</span>
      </span>
      {cell.state === "parked" && cell.span ? <span className="small detail">since {formatDate(cell.span.from)}</span> : null}
      {cell.state !== "parked" && cell.workedSeconds !== null ? <span className="small detail">{formatDuration(cell.workedSeconds)}</span> : null}
      {factory && cell.waits.length > 0 ? <span className="small detail">{stoppedFor(cell.waits.length)}</span> : null}
    </>
  );
  return (
    <td className="station">
      {!reached(cell) ? (
        content
      ) : (
        <Link className="cell-link" href={`/runs/${run.number}#station-${cell.station}`} prefetch={false}>
          {content}
        </Link>
      )}
    </td>
  );
}

function Row({ run }: { run: RunView }) {
  const result = resultOf(run);
  const state = RESULT_STATE[result];
  return (
    <tr>
      <th scope="row">
        <Link className="row-link" href={`/runs/${run.number}`} prefetch={false}>
          <span className="title">
            {run.card ? (
              <>
                <span className="card">{run.card}</span> {run.title}
              </>
            ) : (
              run.title
            )}
          </span>
          <span className="small run-no">
            run #{run.number}
            {run.card ? "" : ", no card"}
          </span>
        </Link>
      </th>
      {run.cells.map((cell) => (
        <StationCell key={cell.station} cell={cell} run={run} />
      ))}
      <td className="result">
        <span className="state">
          <Shape state={state} />
          <span className={TEXT_CLASS[state]}>{result}</span>
        </span>
      </td>
    </tr>
  );
}

const head = () => (
  <tr>
    <th scope="col">Run</th>
    {STATIONS.map((station, i) => (
      <th key={station} scope="col">
        {STATION_NAMES[station]}
        <small>{WHO[i]}</small>
      </th>
    ))}
    <th scope="col">Result</th>
  </tr>
);

function BandView({ band: b }: { band: Band }) {
  return (
    <section className="band" style={{ background: b.background, color: b.text }} aria-labelledby="band-headline">
      <h2 id="band-headline">{b.headline}</h2>
      {b.summary ? <p>{b.summary}</p> : null}
      {b.runs.length > 0 ? (
        <ul>
          {b.runs.map((run) => (
            <li key={run.number}>
              {run.card ? <span className="card">{run.card} </span> : null}
              {run.title}
              <span className="band-detail">
                {run.station}, {run.how}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

// What the page says about its read: a notice when a read failed or was cut short, and how old the data is.
export function Notice({ read }: { read: PanelRead }) {
  return read.notice ? (
    <p className="notice" role="status">
      {read.notice}
    </p>
  ) : null;
}

export function Updated({ read }: { read: PanelRead }) {
  return read.at ? <p className="updated">{updatedAgo((read.now.getTime() - read.at.getTime()) / 1000)}</p> : null;
}

export function Panel({ read, showAll }: { read: PanelRead; showAll: boolean }) {
  const { runs } = read;
  const known = read.at !== null; // with no good answer the panel does not know the line is idle, or that there are no runs
  const shown = showAll ? runs : runs.slice(0, PAGE_SIZE);
  const hidden = runs.length - shown.length;
  return (
    <main className="panel">
      <h1>agentic-sdlc factory</h1>
      <p className="lede">Every run of the factory, station by station. People decide on the board.</p>
      <Notice read={read} />
      {read.at ? <BandView band={band(runs, read.at)} /> : null}
      {!known ? (
        <div className="scroll">
          <table>
            <thead>{head()}</thead>
            <tbody />
          </table>
        </div>
      ) : runs.length === 0 ? (
        <p className="empty">No runs yet.</p>
      ) : (
        <>
          <div className="scroll">
            <table>
              <thead>{head()}</thead>
              <tbody>
                {shown.map((run) => (
                  <Row key={run.number} run={run} />
                ))}
              </tbody>
            </table>
          </div>
          {hidden > 0 ? (
            <p className="more">
              <Link href="/?all=1" prefetch={false}>
                Show more ({hidden} more {hidden === 1 ? "run" : "runs"})
              </Link>
            </p>
          ) : null}
          <ul className="legend" aria-label="Legend">
            {LEGEND.map((item) => (
              <li key={item.state}>
                <Shape state={item.state} />
                {item.label}
              </li>
            ))}
          </ul>
        </>
      )}
      <Updated read={read} />
    </main>
  );
}
