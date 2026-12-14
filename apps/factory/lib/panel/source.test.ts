import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { answerOf, fakeGithub, jsonResponse, lagging, recordedIssues } from "./fakes";
import { MAX_RUNS } from "./github";
import { CACHE_MS, createPanelSource } from "./source";

const TOKEN = "test-token-not-a-secret";
const START = Date.parse("2026-12-14T12:00:00Z");

// A source with a clock the test moves and a fake GitHub.
function setup() {
  const github = fakeGithub();
  const clock = { ms: START };
  const read = createPanelSource({ fetch: github.fetch, now: () => clock.ms });
  return { github, clock, read };
}
const down = () => jsonResponse({ message: `Bad credentials ${TOKEN}` }, 401);

beforeEach(() => vi.stubEnv("PANEL_GITHUB_TOKEN", TOKEN));
afterEach(() => vi.unstubAllEnvs());

describe("a good read", () => {
  it("returns the 11 runs, open ones first, with the time of the read as the clock and no notice", async () => {
    const { read } = setup();
    const panel = await read();
    expect(panel.runs.map((run) => run.number)).toEqual([41, 39, 27, 19, 15, 13, 11, 8, 7, 6, 4]);
    expect(panel.at).toEqual(new Date(START));
    expect(panel.now).toEqual(new Date(START));
    expect(panel.notice).toBeNull();
    // Run #41 has waited since 21 Oct: the clock of the read, 14 Dec, makes it parked.
    expect(panel.runs[0].cells.at(-1)?.state).toBe("parked");
  });

  it("reads the token from the environment, on the server, when it makes the call", async () => {
    const { github, read } = setup();
    await read();
    expect(github.requests[0].init.headers).toMatchObject({ authorization: `Bearer ${TOKEN}` });
  });
});

describe("the cache of 5 s", () => {
  it("answers every viewer within 5 s from one read, and says how old it is", async () => {
    const { github, clock, read } = setup();
    await read();
    clock.ms += CACHE_MS - 1;
    const panel = await read();
    expect(github.requests).toHaveLength(1);
    expect(panel.now.getTime() - (panel.at?.getTime() ?? 0)).toBe(CACHE_MS - 1);
  });

  it("reads again once 5 s have passed", async () => {
    const { github, clock, read } = setup();
    await read();
    clock.ms += CACHE_MS;
    await read();
    expect(github.requests).toHaveLength(2);
  });

  it("shares one read among viewers who arrive while it is still under way", async () => {
    const { github, read } = setup();
    let answer!: () => void;
    github.next = () => new Promise<Response>((resolve) => (answer = () => resolve(jsonResponse(answerOf(recordedIssues())))));
    const viewers = [read(), read(), read()];
    await vi.waitFor(() => expect(github.requests).toHaveLength(1));
    answer();
    const panels = await Promise.all(viewers);
    expect(github.requests).toHaveLength(1);
    expect(panels.every((panel) => panel.runs.length === 11)).toBe(true);
  });

  it("is one cache for every copy of the module, as Next.js may load one per route", async () => {
    const github = fakeGithub();
    vi.stubGlobal("fetch", github.fetch);
    try {
      vi.resetModules();
      const first = await import("./source");
      vi.resetModules();
      const second = await import("./source");
      expect(first).not.toBe(second);
      await first.readPanel();
      await second.readPanel();
      expect(github.requests).toHaveLength(1);
    } finally {
      vi.unstubAllGlobals();
      delete (globalThis as Record<symbol, unknown>)[Symbol.for("agentic-sdlc.panel-source")];
    }
  });
});

describe("a failed read", () => {
  it("after a good one returns the good one, and a notice with its age", async () => {
    const { github, clock, read } = setup();
    const good = await read();
    github.next = down;
    clock.ms += 38_000;
    const panel = await read();
    expect(panel.runs).toEqual(good.runs);
    expect(panel.at).toEqual(good.at);
    expect(panel.notice).toBe("The latest read from GitHub did not go through. These runs are from 38 s ago.");
  });

  it.each([
    ["a bad token", down],
    ["a rate limit", () => jsonResponse({ message: "API rate limit exceeded" }, 403)],
    ["errors in a 200", () => jsonResponse({ errors: [{ message: "Something broke" }] })],
    ["a network failure", () => Promise.reject(new TypeError("fetch failed"))],
    ["an answer that is not JSON", () => new Response("<html>Bad gateway</html>", { status: 502 })],
  ])("with %s ends the same way, and the notice quotes nothing of GitHub", async (_name, next) => {
    const { github, clock, read } = setup();
    await read();
    github.next = next;
    clock.ms += CACHE_MS;
    const panel = await read();
    expect(panel.runs).toHaveLength(11);
    expect(panel.notice).toMatch(/^The latest read from GitHub did not go through\. These runs are from 5 s ago\.$/);
    expect(JSON.stringify(panel)).not.toMatch(new RegExp(`${TOKEN}|credentials|rate limit|Something broke|Bad gateway|authorization|bearer`, "i"));
  });

  it("with one broken event in the answer returns the good runs and the notice, not a broken page", async () => {
    const { github, clock, read } = setup();
    const good = await read();
    const issues = recordedIssues();
    delete (issues[3].timelineItems.nodes[0] as { createdAt?: string }).createdAt;
    github.next = () => jsonResponse(answerOf(issues));
    clock.ms += 60_000;
    const panel = await read();
    expect(panel.runs).toEqual(good.runs);
    expect(panel.notice).toBe("The latest read from GitHub did not go through. These runs are from 60 s ago.");
  });

  it("as the first read returns the notice and no runs, and does not throw", async () => {
    const { github, read } = setup();
    github.next = down;
    const panel = await read();
    expect(panel.runs).toEqual([]);
    expect(panel.at).toBeNull();
    expect(panel.notice).toBe("No read from GitHub has gone through yet, so no runs are shown.");
  });

  it("with no token makes no call and ends the same way", async () => {
    vi.stubEnv("PANEL_GITHUB_TOKEN", "");
    const { github, read } = setup();
    const panel = await read();
    expect(github.requests).toHaveLength(0);
    expect(panel.runs).toEqual([]);
    expect(panel.notice).toContain("No read from GitHub has gone through yet");
  });

  it("is asked about once per 5 s, so a GitHub that is down is not hit by every viewer", async () => {
    const { github, clock, read } = setup();
    github.next = down;
    await read();
    await read();
    clock.ms += CACHE_MS - 1;
    await read();
    expect(github.requests).toHaveLength(1);
    clock.ms += 1;
    await read();
    expect(github.requests).toHaveLength(2);
  });

  it("is forgotten when the next read goes through", async () => {
    const { github, clock, read } = setup();
    await read();
    github.next = down;
    clock.ms += CACHE_MS;
    expect((await read()).notice).not.toBeNull();
    github.next = () => jsonResponse(answerOf(recordedIssues()));
    clock.ms += CACHE_MS;
    const panel = await read();
    expect(panel.notice).toBeNull();
    expect(panel.at).toEqual(new Date(clock.ms));
  });
});

describe("a listing that lags behind GitHub's writes", () => {
  it("lists run #27 as OPEN with its history already closed: the panel shows it closed", async () => {
    const { github, read } = setup();
    github.next = () => jsonResponse(answerOf(recordedIssues().map((issue) => (issue.number === 27 ? lagging(issue) : issue))));
    const panel = await read();
    const run = panel.runs.find((r) => r.number === 27)!;
    expect(run.open).toBe(false);
    expect(run.outcome).toBe("failed");
    expect(panel.runs.map((r) => r.number)).toEqual([41, 39, 27, 19, 15, 13, 11, 8, 7, 6, 4]);
  });
});

describe("an answer GitHub cut short", () => {
  it("says it shows the newest 50 when GitHub holds more than 50 runs", async () => {
    const { github, read } = setup();
    github.next = () => jsonResponse(answerOf(recordedIssues(), MAX_RUNS + 1));
    const panel = await read();
    expect(panel.runs).toHaveLength(11);
    expect(panel.notice).toContain("Showing the newest 50 runs");
  });

  it("says it too when a run has more events than the query asked for", async () => {
    const { github, read } = setup();
    const issues = recordedIssues();
    issues[3].timelineItems.pageInfo = { hasNextPage: true };
    github.next = () => jsonResponse(answerOf(issues));
    expect((await read()).notice).toContain("Showing the newest 50 runs");
  });

  it("says nothing at 50 runs and no more events", async () => {
    const { github, read } = setup();
    github.next = () => jsonResponse(answerOf(recordedIssues(), MAX_RUNS));
    expect((await read()).notice).toBeNull();
  });

  it("keeps saying it while a failed read shows the answer that was cut", async () => {
    const { github, clock, read } = setup();
    github.next = () => jsonResponse(answerOf(recordedIssues(), MAX_RUNS + 1));
    await read();
    github.next = down;
    clock.ms += CACHE_MS;
    const notice = (await read()).notice ?? "";
    expect(notice).toContain("did not go through");
    expect(notice).toContain("Showing the newest 50 runs");
  });
});
