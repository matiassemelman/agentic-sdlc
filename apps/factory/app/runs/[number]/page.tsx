import { notFound } from "next/navigation";
import { findRun } from "../../../lib/panel/project";
import { readRecorded } from "../../../lib/panel/recorded";
import { RunDetail } from "../../run";

// A number that is not a run answers 404.
export default async function RunPage({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const { runs, now } = readRecorded();
  const run = findRun(runs, number);
  if (!run) notFound();
  return <RunDetail run={run} now={now} />;
}
