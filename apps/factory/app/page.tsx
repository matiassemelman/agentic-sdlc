import { readRecorded } from "../lib/panel/recorded";
import { Panel } from "./panel";

// `?all=1` is the "Show more" link: it works without JavaScript. Reading it makes the page render on demand.
export default async function Home({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const { all } = await searchParams;
  const { runs, now } = readRecorded();
  return <Panel runs={runs} now={now} showAll={all === "1"} />;
}
