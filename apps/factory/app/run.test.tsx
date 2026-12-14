import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { readRecorded } from "../lib/panel/recorded";
import { findRun } from "../lib/panel/project";
import { Panel } from "./panel";
import { RunDetail } from "./run";
import RunPage from "./runs/[number]/page";

const { runs, now } = readRecorded();
const page = (number: number) => renderToStaticMarkup(<RunDetail run={findRun(runs, String(number))!} now={now} />);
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

  it("states what it is: recorded, not live", () => {
    expect(text(html)).toContain("Recorded from GitHub on 14 Dec 2026, not live yet.");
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

describe("the grid and the run page", () => {
  const grid = renderToStaticMarkup(<Panel runs={runs} now={now} showAll />);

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
  it.each(["999", "abc", "019", "0"])("/runs/%s is the 404 page", async (number) => {
    await expect(RunPage({ params: Promise.resolve({ number }) })).rejects.toMatchObject({ digest: "NEXT_HTTP_ERROR_FALLBACK;404" });
  });

  it("/runs/19 is not", async () => {
    await expect(RunPage({ params: Promise.resolve({ number: "19" }) })).resolves.toBeTruthy();
  });
});
