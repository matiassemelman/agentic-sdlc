import { notFound } from "next/navigation";
import { findRun, isRunNumber } from "../../../lib/panel/project";
import { readPanel } from "../../../lib/panel/source";
import { RunDetail, RunUnknown } from "../../run";

// Rendered on every request: the build never reads GitHub (STAGE-003-002).
export const dynamic = "force-dynamic";

// With a good answer, a number that is not a run answers 404. With none, the panel does not know that the run is missing:
// it shows the notice instead. A segment that is not a plain number names no run, so it is a 404 either way.
export default async function RunPage({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  if (!isRunNumber(number)) notFound();
  const read = await readPanel();
  const run = findRun(read.runs, number);
  if (run) return <RunDetail run={run} read={read} />;
  if (read.at === null) return <RunUnknown number={number} read={read} />;
  notFound();
}
