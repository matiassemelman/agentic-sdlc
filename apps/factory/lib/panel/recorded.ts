// The panel's one source until STAGE-003-002 lands: the recording, with the time of the recording as its clock.
// The grid and the run page both read it here, so the live read replaces it in one place.
import recorded from "./recorded-runs.json";
import { project, sortRuns, type RecordedIssue, type RunView } from "./project";

export function readRecorded(): { runs: RunView[]; now: Date } {
  const { recordedAt, issues } = recorded as unknown as { recordedAt: string; issues: RecordedIssue[] };
  const now = new Date(recordedAt);
  return { runs: sortRuns(issues.map((issue) => project(issue, now))), now };
}
