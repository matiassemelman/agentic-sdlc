import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { recordedRead } from "../lib/panel/recorded";
import { findRun, project, type RecordedIssue } from "../lib/panel/project";
import { readPanel, type PanelRead } from "../lib/panel/source";
import { Panel } from "./panel";
import { RunDetail } from "./run";
import RunPage from "./runs/[number]/page";

// The page reads the panel's source; these tests give it a read of their own, and the source's own tests use a fake `fetch`.
vi.mock("../lib/panel/source", () => ({ readPanel: vi.fn() }));

const { runs } = recordedRead();
const read = recordedRead();
const page = (number: number, of: PanelRead = read) => renderToStaticMarkup(<RunDetail run={findRun(of.runs, String(number))!} read={of} />);
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("the run page of #19", () => {
  const html = page(19);

  it("has the card, the title, the run, the result in words and the link to the issue", () => {
    expect(html).toContain('<span class="card">KAN-3 </span>Prices in euros or US dollars');
    expect(text(html)).toContain("run #19");
    expect(html).toContain('aria-label="Passed"');
    expect(text(html)).toContain("Merged");
    expect(html).toContain('<a href="https://github.com/matiassemelman/agentic-sdlc/issues/19">Issue on GitHub</a>');
  });

  it("has the bar: three blocks, the name and time of the wide one, and three flags with their lengths", () => {
    expect(html.match(/class="block"/g)).toHaveLength(3);
    expect(html).toContain(">build 63 min</span>");
    expect(html.match(/class="pole stopped"/g)).toHaveLength(3);
    for (const label of ["2 min", "10.1 h", "4 min"]) expect(html).toMatch(new RegExp(`class="flag-label stopped (start|end)"[^>]*>${label}</span>`));
  });

  it("lists the nine events, oldest first, each time in UTC with UTC written beside it", () => {
    const list = html.match(/<ol class="events">[\s\S]*<\/ol>/)![0];
    expect(list.match(/<li/g)).toHaveLength(9);
    expect(list).toContain('<time dateTime="2026-10-21T01:36:38Z">21 Oct 2026, 01:36:38</time> <span class="zone">UTC</span>');
    expect(text(list).indexOf("entered Spec")).toBeLessThan(text(list).indexOf("merged"));
  });

  it("writes UTC even when the server runs in another zone, so the page reads right without JavaScript", () => {
    const before = process.env.TZ;
    process.env.TZ = "America/Argentina/Buenos_Aires";
    try {
      expect(page(19)).toContain('<time dateTime="2026-10-21T01:36:38Z">21 Oct 2026, 01:36:38</time> <span class="zone">UTC</span>');
    } finally {
      if (before === undefined) delete process.env.TZ;
      else process.env.TZ = before;
    }
  });

  it("says how old its data is", () => {
    expect(text(page(19, recordedRead(4)))).toContain("Updated 4 s ago");
    expect(text(html)).not.toContain("Recorded from GitHub");
  });

  it("has no notice when the read is whole, and shows it when a read failed", () => {
    expect(html).not.toContain('class="notice"');
    const failed = { ...recordedRead(38), notice: "The latest read from GitHub did not go through. These runs are from 38 s ago." };
    expect(text(page(19, failed))).toContain("These runs are from 38 s ago.");
  });
});

describe("the run page of the others", () => {
  it("#41 has a grey flag, parked since 21 Oct, and the parked result", () => {
    const html = page(41);
    expect(html).toContain('class="pole parked"');
    expect(html).toContain(">parked since 21 Oct</span>");
    expect(text(html)).toContain("Parked");
  });

  it("#8 is cut", () => {
    expect(text(page(8))).toContain("Cut");
  });

  it("a run with no card says so, as the grid does", () => {
    expect(text(page(7))).toContain("run #7, no card");
  });
});

describe("the run page while GitHub does not answer", () => {
  // Run #50 began its build at 11:29 and has been stopped for a person since 11:50. The read, at 12:00, is 10 minutes old when the page is asked for.
  const readAt = new Date("2026-12-14T12:00:00Z");
  const issue: RecordedIssue = {
    number: 50,
    title: "KAN-50: A made-up run",
    state: "OPEN",
    createdAt: "2026-12-14T11:29:00Z",
    closedAt: null,
    timelineItems: {
      nodes: [
        { __typename: "LabeledEvent", createdAt: "2026-12-14T11:29:00Z", label: { name: "station:build" } },
        { __typename: "LabeledEvent", createdAt: "2026-12-14T11:50:00Z", label: { name: "escalated" } },
      ],
    },
  };
  const run = project(issue, readAt);
  const stale: PanelRead = { runs: [run], at: readAt, now: new Date(readAt.getTime() + 10 * 60 * 1000), notice: "The latest read from GitHub did not go through. These runs are from 10 min ago." };

  it("prints the stop and the work of the time of the read, as the grid does, not of the request", () => {
    const html = renderToStaticMarkup(<RunDetail run={run} read={stale} />);
    expect(run.cells.find((cell) => cell.station === "build")).toMatchObject({ state: "waiting", workedSeconds: 21 * 60 });
    expect(html).toMatch(/class="flag-label waiting [a-z]+"[^>]*>waiting 10 min<\/span>/);
    expect(text(html)).toContain("Build worked 21 min");
    expect(text(html)).not.toContain("waiting 20 min");
    expect(text(html)).toContain("Updated 10 min ago");
  });
});

describe("the grid and the run page", () => {
  const grid = renderToStaticMarkup(<Panel read={read} showAll />);

  it("link each row to its run", () => {
    for (const run of runs) expect(grid).toContain(`href="/runs/${run.number}"`);
  });

  it("link each reached station to a place on the run page, and a station not reached or not needed to nothing", () => {
    for (const run of runs) {
      const html = page(run.number);
      for (const cell of run.cells) {
        const link = `href="/runs/${run.number}#station-${cell.station}"`;
        if (cell.state === "not-reached" || cell.state === "not-needed") expect(grid, link).not.toContain(link);
        else {
          expect(grid, link).toContain(link);
          expect(html, `run #${run.number} ${cell.station}`).toContain(`id="station-${cell.station}"`);
        }
      }
    }
  });
});

describe("a number that is not a run", () => {
  const noAnswer: PanelRead = { runs: [], at: null, now: read.now, notice: "No read from GitHub has gone through yet, so no runs are shown." };
  beforeEach(() => vi.mocked(readPanel).mockResolvedValue(read));

  it.each(["999", "abc", "019", "0"])("/runs/%s is the 404 page", async (number) => {
    await expect(RunPage({ params: Promise.resolve({ number }) })).rejects.toMatchObject({ digest: "NEXT_HTTP_ERROR_FALLBACK;404" });
  });

  it("/runs/19 is not", async () => {
    await expect(RunPage({ params: Promise.resolve({ number: "19" }) })).resolves.toBeTruthy();
  });

  it("with no good answer, a run number gets the notice and not a 404", async () => {
    vi.mocked(readPanel).mockResolvedValue(noAnswer);
    const html = renderToStaticMarkup(await RunPage({ params: Promise.resolve({ number: "19" }) }));
    expect(text(html)).toContain("Run #19");
    expect(text(html)).toContain("No read from GitHub has gone through yet");
  });

  it("with no good answer, a segment that is not a number is still a 404", async () => {
    vi.mocked(readPanel).mockResolvedValue(noAnswer);
    await expect(RunPage({ params: Promise.resolve({ number: "abc" }) })).rejects.toMatchObject({ digest: "NEXT_HTTP_ERROR_FALLBACK;404" });
  });
});
