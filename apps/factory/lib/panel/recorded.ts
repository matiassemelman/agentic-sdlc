// The recording of the 11 runs of 2026-12-14: input for tests. No page imports it; the pages read `source.ts`.
import recorded from "./recorded-runs.json";
import { project, sortRuns, type RecordedIssue, type RunView } from "./project";
import type { PanelRead } from "./source";

export function readRecorded(): { runs: RunView[]; now: Date } {
  const { recordedAt, issues } = recorded as unknown as { recordedAt: string; issues: RecordedIssue[] };
  const now = new Date(recordedAt);
  return { runs: sortRuns(issues.map((issue) => project(issue, now))), now };
}

// The recording as a good, whole read made `ageSeconds` ago.
export function recordedRead(ageSeconds = 0): PanelRead {
  const { runs, now } = readRecorded();
  return { runs, at: now, now: new Date(now.getTime() + ageSeconds * 1000), notice: null };
}
