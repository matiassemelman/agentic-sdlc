import Link from "next/link";
import type { CSSProperties } from "react";
import { STATION_NAMES } from "../lib/panel/band";
import { runEvents } from "../lib/panel/events";
import { formatDuration } from "../lib/panel/format";
import type { RunView } from "../lib/panel/project";
import type { PanelRead } from "../lib/panel/source";
import { workBar, type Flag } from "../lib/panel/workbar";
import { LocalTime } from "./local-time";
import { Notice, RESULT_STATE, TEXT_CLASS, Updated } from "./panel";
import { Shape } from "./shapes";

// A flag is three pieces on the bar: its pole, its pennant and its label, placed by the layout in `lib/panel/workbar.ts`.
function FlagView({ flag }: { flag: Flag }) {
  const style = { left: `${flag.at}%`, "--lane": flag.lane } as CSSProperties;
  return (
    <>
      <span className={`pole ${flag.kind}`} style={style} />
      <span className={`pennant ${flag.kind} ${flag.anchor}`} style={style} />
      <span className={`flag-label ${flag.kind} ${flag.anchor}`} style={style}>
        {flag.label}
      </span>
    </>
  );
}

// A run page with nothing to show: no read from GitHub has gone through, so the panel cannot say the run exists or not.
export function RunUnknown({ number, read }: { number: string; read: PanelRead }) {
  return (
    <main className="panel run">
      <p className="back">
        <Link href="/" prefetch={false}>
          All runs
        </Link>
      </p>
      <h1>Run #{number}</h1>
      <Notice read={read} />
    </main>
  );
}

export function RunDetail({ run, read }: { run: RunView; read: PanelRead }) {
  const now = read.at ?? read.now; // the clock of the read, as for the grid
  const bar = workBar(run, now);
  const events = runEvents(run);
  const state = RESULT_STATE[bar.result];
  const stops = bar.flags.some((flag) => flag.kind !== "parked");
  const parked = bar.flags.some((flag) => flag.kind === "parked");
  return (
    <main className="panel run">
      <p className="back">
        <Link href="/" prefetch={false}>
          All runs
        </Link>
      </p>
      <Notice read={read} />
      <h1>
        {run.card ? <span className="card">{run.card} </span> : null}
        {run.title}
      </h1>
      <p className="run-meta">
        <span>
          run #{run.number}
          {run.card ? "" : ", no card"}
        </span>
        <span className="state">
          <Shape state={state} />
          <span className={TEXT_CLASS[state]}>{bar.result}</span>
        </span>
        <a href={run.url}>Issue on GitHub</a>
      </p>

      <section className="work" aria-labelledby="bar-heading">
        <h2 id="bar-heading">Work bar</h2>
        <p className="small">
          {bar.blocks.length > 0 ? `The factory worked ${formatDuration(bar.totalSeconds)}. ` : "The factory has not started work on this run. "}
          A flag is where the run stopped for a person; it takes no width.
        </p>
        <div className="bar-row" style={{ "--lanes": bar.lanes } as CSSProperties}>
          <div className="bar">
            {bar.blocks.map((block) => (
              <div key={block.station} className="block" style={{ left: `${block.left}%`, width: `${block.width}%` }}>
                {block.label ? (
                  <span className="block-label" style={{ left: `${block.labelAt}%` }}>
                    {block.label}
                  </span>
                ) : null}
              </div>
            ))}
            {bar.flags.map((flag, i) => (
              <FlagView key={i} flag={flag} />
            ))}
          </div>
          <Shape state={state} />
        </div>
        <ul className="key" aria-label="Key">
          {bar.blocks.map((block) => (
            <li key={block.station}>
              <span className="swatch block-swatch" />
              {STATION_NAMES[block.station]} worked {formatDuration(block.seconds)}
            </li>
          ))}
          {stops ? (
            <li>
              <span className="swatch stopped" />
              Stopped for a person
            </li>
          ) : null}
          {parked ? (
            <li>
              <span className="swatch parked" />
              Parked, waiting for more than 7 days
            </li>
          ) : null}
        </ul>
      </section>

      <section className="events-section" aria-labelledby="events-heading">
        <h2 id="events-heading">Events</h2>
        <ol className="events">
          {events.map((event, i) => (
            <li key={i} id={event.anchor ? `station-${event.anchor}` : undefined}>
              <span className="when">
                <LocalTime iso={event.at} />
              </span>
              <span>{event.text}</span>
            </li>
          ))}
        </ol>
      </section>
      <Updated read={read} />
    </main>
  );
}
