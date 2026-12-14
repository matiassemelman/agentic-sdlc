// A fake of GitHub's GraphQL API for the panel's tests: it answers with the 11 recorded runs and counts the requests it gets.
// It lags like GitHub (CODING_STANDARDS.md, rule 1): `lagging` lists an issue as OPEN after its history has the `closed` event.
import recorded from "./recorded-runs.json";
import type { RecordedIssue } from "./project";

export const recordedIssues = (): RecordedIssue[] => structuredClone((recorded as unknown as { issues: RecordedIssue[] }).issues);

export const lagging = (issue: RecordedIssue): RecordedIssue => ({ ...issue, state: "OPEN", closedAt: null });

export const answerOf = (issues: RecordedIssue[], totalCount = issues.length) => ({ data: { repository: { issues: { totalCount, nodes: issues } } } });

export const jsonResponse = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

export function fakeGithub() {
  const requests: { url: string; init: RequestInit }[] = [];
  const github = {
    requests,
    // What the next request gets; a test replaces it to make GitHub lag, fail or answer slowly.
    next: (): Promise<Response> | Response => jsonResponse(answerOf(recordedIssues())),
    fetch: (async (url: string | URL | Request, init?: RequestInit) => {
      requests.push({ url: String(url), init: init ?? {} });
      return github.next();
    }) as typeof globalThis.fetch,
  };
  return github;
}
