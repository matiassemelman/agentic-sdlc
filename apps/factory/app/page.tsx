import { readPanel } from "../lib/panel/source";
import { Panel } from "./panel";

// Rendered on every request: the build never reads GitHub (STAGE-003-002).
export const dynamic = "force-dynamic";

// `?all=1` is the "Show more" link: it works without JavaScript.
export default async function Home({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const { all } = await searchParams;
  return <Panel read={await readPanel()} showAll={all === "1"} />;
}
