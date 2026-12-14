import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import recorded from "../lib/panel/recorded-runs.json";
import { project, sortRuns, type RecordedIssue, type RunView } from "../lib/panel/project";
import { Panel } from "./panel";

const { recordedAt, issues } = recorded as unknown as { recordedAt: string; issues: RecordedIssue[] };
const now = new Date(recordedAt);
const recordedRuns = () => sortRuns(issues.map((issue) => project(issue, now)));
// `count` runs: the recorded ones, over and over, with their own numbers.
const manyRuns = (count: number): RunView[] => Array.from({ length: count }, (_, i) => ({ ...recordedRuns()[i % 11], number: 1000 - i }));

const render = (runs: RunView[], showAll = false) => renderToStaticMarkup(<Panel runs={runs} now={now} showAll={showAll} />);
const rows = (html: string) => (html.match(/<tbody>[\s\S]*<\/tbody>/)?.[0].match(/<tr>/g) ?? []).length;

describe("the panel page", () => {
  it("puts the band above the grid", () => {
    const html = render(recordedRuns());
    expect(html.indexOf("The line is idle")).toBeGreaterThan(-1);
    expect(html.indexOf("The line is idle")).toBeLessThan(html.indexOf("<table"));
  });

  it("shows the 11 recorded runs with no link to show more", () => {
    const html = render(recordedRuns());
    expect(rows(html)).toBe(11);
    expect(html).not.toContain("Show more");
  });

  it("with 20 runs shows all of them and no link", () => {
    const html = render(manyRuns(20));
    expect(rows(html)).toBe(20);
    expect(html).not.toContain("Show more");
  });

  it("with 21 runs shows 20 and the link, a plain link that needs no JavaScript", () => {
    const html = render(manyRuns(21));
    expect(rows(html)).toBe(20);
    expect(html).toContain('<a href="/?all=1">Show more (1 more run)</a>');
    expect(html).not.toContain("<script");
  });

  it("with 31 runs shows 20 and counts the rest", () => {
    expect(render(manyRuns(31))).toContain("Show more (11 more runs)");
  });

  it("shows every run after the link is followed", () => {
    const html = render(manyRuns(31), true);
    expect(rows(html)).toBe(31);
    expect(html).not.toContain("Show more");
  });

  it("says 'No runs yet.' with no link and no table when there are none", () => {
    const html = render([]);
    expect(html).toContain("No runs yet.");
    expect(html).not.toContain("<table");
    expect(html).not.toContain("<a ");
  });

  it("keeps the header cells with their scope, and a name for every shape", () => {
    const html = render(recordedRuns());
    expect(html.match(/<th scope="col">/g)).toHaveLength(7);
    expect(html.match(/<th scope="row">/g)).toHaveLength(11);
    expect(html).toContain('aria-label="Parked"');
    expect(html).toContain('aria-label="Not reached"');
  });
});
