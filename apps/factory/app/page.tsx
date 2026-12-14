import recorded from "../lib/panel/recorded-runs.json";
import { project, sortRuns, type RecordedIssue } from "../lib/panel/project";
import { Panel } from "./panel";

const { recordedAt, issues } = recorded as unknown as { recordedAt: string; issues: RecordedIssue[] };

// `?all=1` is the "Show more" link: it works without JavaScript. Reading it makes the page render on demand.
export default async function Home({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const { all } = await searchParams;
  const now = new Date(recordedAt);
  const runs = sortRuns(issues.map((issue) => project(issue, now)));
  return <Panel runs={runs} now={now} showAll={all === "1"} />;
}
