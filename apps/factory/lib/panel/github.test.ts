import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { answerOf, fakeGithub, jsonResponse, recordedIssues } from "./fakes";
import { GITHUB_GRAPHQL_URL, GithubReadError, MAX_EVENTS, MAX_RUNS, readRuns, REPO, RUNS_QUERY, TIMEOUT_MS } from "./github";

const TOKEN = "test-token-not-a-secret";
const squash = (text: string) => text.replace(/\s+/g, " ").trim();

describe("the query", () => {
  it("is the text of the epic, which can be sent by hand", () => {
    const epic = readFileSync(new URL("../../../../docs/epics/epic-003-panel.md", import.meta.url), "utf8");
    const block = /```graphql\n([\s\S]*?)```/.exec(epic)?.[1] ?? "";
    expect(squash(RUNS_QUERY)).toBe(squash(block));
  });

  it("asks for the newest 50 runs and 100 events each, the limits the page reports", () => {
    expect([MAX_RUNS, MAX_EVENTS]).toEqual([50, 100]);
    expect(RUNS_QUERY).toContain("first: 50,");
    expect(RUNS_QUERY).toContain("first: 100)");
  });
});

describe("readRuns", () => {
  it("sends one POST to GitHub's GraphQL API with the query and the repository", async () => {
    const github = fakeGithub();
    const read = await readRuns(TOKEN, github.fetch);
    expect(github.requests).toHaveLength(1);
    const { url, init } = github.requests[0];
    expect(url).toBe(GITHUB_GRAPHQL_URL);
    expect(init.method).toBe("POST");
    expect(init.cache).toBe("no-store"); // a read is never reused by Next.js's own fetch cache; the panel's cache is `source.ts`
    expect(JSON.parse(String(init.body))).toEqual({ query: RUNS_QUERY, variables: REPO });
    expect(read.issues).toHaveLength(11);
    expect(read.totalCount).toBe(11);
  });

  it("puts the token in the authorization header and nowhere else", async () => {
    const github = fakeGithub();
    await readRuns(TOKEN, github.fetch);
    const { url, init } = github.requests[0];
    expect(init.headers).toMatchObject({ authorization: `Bearer ${TOKEN}` });
    expect(url).not.toContain(TOKEN);
    expect(String(init.body)).not.toContain(TOKEN);
  });

  it("gives up on a hung answer", async () => {
    const github = fakeGithub();
    await readRuns(TOKEN, github.fetch);
    const signal = github.requests[0].init.signal as AbortSignal;
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(TIMEOUT_MS).toBeLessThanOrEqual(10000);
  });

  it("skips a null run, which GraphQL can return", async () => {
    const github = fakeGithub();
    github.next = () => jsonResponse(answerOf([...recordedIssues(), null as never]));
    expect((await readRuns(TOKEN, github.fetch)).issues).toHaveLength(11);
  });

  const failures: [string, () => Promise<Response> | Response][] = [
    ["a rate limit", () => jsonResponse({ message: `API rate limit exceeded for ${TOKEN}` }, 403)],
    ["a bad token", () => jsonResponse({ message: `Bad credentials ${TOKEN}` }, 401)],
    ["errors beside data", () => jsonResponse({ ...answerOf(recordedIssues()), errors: [{ message: `Partial ${TOKEN}` }] })],
    ["errors in a 200", () => jsonResponse({ errors: [{ message: `Could not resolve ${TOKEN}` }] })],
    ["a repository that is null", () => jsonResponse({ data: { repository: null } })],
    ["an answer that is not JSON", () => new Response(`<html>${TOKEN}</html>`, { status: 200 })],
    ["a run with no history", () => jsonResponse(answerOf([{ number: 1, title: "x" } as never]))],
    ["a network failure", () => Promise.reject(new TypeError(`fetch failed for ${TOKEN}`))],
  ];
  it.each(failures)("fails with %s, and the error says nothing of what GitHub said", async (_name, next) => {
    const github = fakeGithub();
    github.next = next;
    const error = await readRuns(TOKEN, github.fetch).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(GithubReadError);
    expect((error as Error).message).not.toContain(TOKEN);
    expect((error as Error).message).not.toMatch(/credentials|rate limit|resolve/i);
  });
});
