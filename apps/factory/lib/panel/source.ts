// The panel's one source (STAGE-003-002): the runs as GitHub holds them now, read at most once every 5 s.
// The grid, the band and the run page all read here, so a change of source happens in this one place.
//
// The cache is this process's memory. Next.js 16 has two ways to cache without a flag in `next.config.ts`, `fetch` with
// `next.revalidate` and `unstable_cache`; both are stale-while-revalidate, so the first viewer after a quiet hour would
// get an hour-old answer. `use cache` needs `cacheComponents`. The last good answer has to live in memory anyway
// (nothing is stored on disk), so one mechanism holds both and a test sets its clock.
import { MAX_EVENTS, MAX_RUNS, readRuns } from "./github";
import { formatDuration } from "./format";
import { project, sortRuns, type RunView } from "./project";

export const CACHE_MS = 5000;

export type PanelRead = {
  runs: RunView[];
  // When GitHub last answered, and the clock every projection uses. Null: no read has gone through, so nothing is known.
  at: Date | null;
  // The time of this request, for ages.
  now: Date;
  // Page text for a failed read or a cut-short answer; null when the read is whole.
  notice: string | null;
};

type Good = { runs: RunView[]; at: Date; truncated: boolean };
type Attempt = { promise: Promise<void>; settledAt: number | null; failed: boolean };
type Deps = { fetch?: typeof fetch; now?: () => number };

const CUT_NOTICE = `Showing the newest ${MAX_RUNS} runs, with up to ${MAX_EVENTS} events each; GitHub holds more than that.`;

export function createPanelSource(deps: Deps = {}): () => Promise<PanelRead> {
  const clock = deps.now ?? (() => Date.now());
  let good: Good | null = null;
  let attempt: Attempt | null = null;

  async function load(): Promise<void> {
    // The token is read here, on the server, and goes nowhere but the request header.
    const token = process.env.PANEL_GITHUB_TOKEN;
    if (!token) throw new Error("No token");
    const answer = await readRuns(token, deps.fetch ?? globalThis.fetch);
    const at = new Date(clock());
    good = {
      runs: sortRuns(answer.issues.map((issue) => project(issue, at))),
      at,
      truncated: answer.totalCount > MAX_RUNS || answer.issues.some((issue) => issue.timelineItems.pageInfo?.hasNextPage === true),
    };
  }

  function start(): Attempt {
    const next: Attempt = { promise: Promise.resolve(), settledAt: null, failed: false };
    // A failed read is kept for the same 5 s as a good one, so a GitHub that is down is asked once per window, not once per viewer.
    next.promise = load()
      .catch(() => {
        next.failed = true;
      })
      .then(() => {
        next.settledAt = clock();
      });
    return next;
  }

  return async function readPanel(): Promise<PanelRead> {
    if (!attempt || (attempt.settledAt !== null && clock() - attempt.settledAt >= CACHE_MS)) attempt = start();
    const current = attempt;
    await current.promise;
    const now = new Date(clock());
    const snapshot = good;
    if (!snapshot) return { runs: [], at: null, now, notice: "No read from GitHub has gone through yet, so no runs are shown." };
    const notices: string[] = [];
    if (current.failed) notices.push(`The latest read from GitHub did not go through. These runs are from ${formatDuration((now.getTime() - snapshot.at.getTime()) / 1000)} ago.`);
    if (snapshot.truncated) notices.push(CUT_NOTICE);
    return { runs: snapshot.runs, at: snapshot.at, now, notice: notices.length > 0 ? notices.join(" ") : null };
  };
}

// One source per process. Next.js can load this module once per route, so the state sits on `globalThis`:
// the grid and the run page then share one cache and one last good answer.
const KEY = Symbol.for("agentic-sdlc.panel-source");
const holder = globalThis as unknown as Record<symbol, (() => Promise<PanelRead>) | undefined>;

export function readPanel(): Promise<PanelRead> {
  return (holder[KEY] ??= createPanelSource())();
}
