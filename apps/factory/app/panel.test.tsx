import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import recorded from "../lib/panel/recorded-runs.json";
import { project, sortRuns, type RecordedIssue, type RunView } from "../lib/panel/project";
import { Panel } from "./panel";
import { Shape } from "./shapes";

const { recordedAt, issues } = recorded as unknown as { recordedAt: string; issues: RecordedIssue[] };
const now = new Date(recordedAt);
const recordedRuns = () => sortRuns(issues.map((issue) => project(issue, now)));
// `count` runs: the recorded ones, over and over, with their own numbers.
const manyRuns = (count: number): RunView[] => Array.from({ length: count }, (_, i) => ({ ...recordedRuns()[i % 11], number: 1000 - i }));

const render = (runs: RunView[], showAll = false) => renderToStaticMarkup(<Panel read={{ runs, at: now, now, notice: null }} showAll={showAll} />);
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

  it("with 21 runs shows 20 and the link, a plain `<a>` to `/?all=1`", () => {
    const html = render(manyRuns(21));
    expect(rows(html)).toBe(20);
    expect(html).toContain('<a href="/?all=1">Show more (1 more run)</a>');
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
    expect(html).toContain('aria-label="Not needed"');
  });

  it("says 'not needed' in the four cells of the runs that passed over the spec approval, with no link, time or other words", () => {
    const html = render(recordedRuns());
    const cells = html.match(/<td class="station">(?:(?!<\/td>).)*not needed<\/span><\/span><\/td>/g) ?? [];
    expect(cells).toHaveLength(4);
    for (const cell of cells) expect(cell).not.toMatch(/<a |<small| min| s</);
  });

  it("draws the not-needed shape as a dash, never as the dot of not reached", () => {
    const needed = renderToStaticMarkup(<Shape state="not-needed" />);
    expect(needed).toContain('aria-label="Not needed"');
    expect(needed).toContain("<path");
    expect(needed).not.toContain("<circle");
    expect(renderToStaticMarkup(<Shape state="not-reached" />)).toContain("<circle");
  });

  it("names the column Spec approval and explains the shape in the legend", () => {
    const html = render(recordedRuns());
    expect(html).toContain("Spec approval<small>a person</small>");
    expect(html).toContain("Not needed, the run went on without it");
  });

  it("says how old its data is, in plain words, and no longer says it is a recording", () => {
    const html = renderToStaticMarkup(<Panel read={{ runs: recordedRuns(), at: now, now: new Date(now.getTime() + 4000), notice: null }} showAll />);
    expect(html).toContain('<p class="updated">Updated 4 s ago</p>');
    expect(html).not.toContain("Recorded from GitHub");
    expect(html).not.toContain('class="notice"');
  });

  it("shows the notice above the grid and still shows the runs", () => {
    const notice = "The latest read from GitHub did not go through. These runs are from 38 s ago.";
    const html = renderToStaticMarkup(<Panel read={{ runs: recordedRuns(), at: now, now: new Date(now.getTime() + 38000), notice }} showAll />);
    expect(html).toContain(`<p class="notice" role="status">${notice}</p>`);
    expect(html.indexOf("notice")).toBeLessThan(html.indexOf("<table"));
    expect(rows(html)).toBe(11);
    expect(html).toContain("Updated 38 s ago");
  });

  it("with no good answer shows the notice and an empty grid, and claims neither an idle line nor 'No runs yet.'", () => {
    const notice = "No read from GitHub has gone through yet, so no runs are shown.";
    const html = renderToStaticMarkup(<Panel read={{ runs: [], at: null, now, notice }} showAll={false} />);
    expect(html).toContain(notice);
    expect(html).toContain("<table");
    expect(rows(html)).toBe(0);
    expect(html).not.toContain("The line is idle");
    expect(html).not.toContain("No runs yet.");
    expect(html).not.toContain("Updated");
  });
});
