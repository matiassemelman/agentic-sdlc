// One read of the factory's runs from GitHub (STAGE-003-002): the epic's query as a single POST to the GraphQL API.
// The token and `fetch` are arguments, so a test passes a fake and no test needs a secret.
import type { RecordedIssue } from "./project";

export const GITHUB_GRAPHQL_URL = "https://api.github.com/graphql";
export const REPO = { owner: "matiassemelman", name: "agentic-sdlc" };
// What the query asks for; the page says so when GitHub holds more.
export const MAX_RUNS = 50;
export const MAX_EVENTS = 100;
// A hung answer ends the read, so the page never waits on GitHub longer than this.
export const TIMEOUT_MS = 8000;

// The text of EPIC-003 ("What GitHub already records"), kept here so the same text can be sent by hand.
export const RUNS_QUERY = `query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    issues(labels: ["run"], first: ${MAX_RUNS}, orderBy: {field: CREATED_AT, direction: DESC}) {
      totalCount
      nodes {
        number title state createdAt closedAt
        timelineItems(itemTypes: [LABELED_EVENT, UNLABELED_EVENT, CLOSED_EVENT], first: ${MAX_EVENTS}) {
          pageInfo { hasNextPage }
          nodes {
            __typename
            ... on LabeledEvent { createdAt label { name } }
            ... on UnlabeledEvent { createdAt label { name } }
            ... on ClosedEvent { createdAt }
          }
        }
      }
    }
  }
}`;

export type RunsRead = { issues: RecordedIssue[]; totalCount: number };

// The errors carry no text from GitHub: the page never shows one, and a log must never hold one.
export class GithubReadError extends Error {}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

const EVENT_TYPES = ["LabeledEvent", "UnlabeledEvent", "ClosedEvent"];
const isTime = (value: unknown): value is string => typeof value === "string" && Number.isFinite(Date.parse(value));

// One field wrong in one event or run fails the whole read: the projection and the time formatting trust what they get.
function wellFormed(node: Record<string, unknown>): boolean {
  const timeline = node.timelineItems;
  if (typeof node.number !== "number" || typeof node.title !== "string" || typeof node.state !== "string") return false;
  if (!isTime(node.createdAt) || !(node.closedAt === null || isTime(node.closedAt))) return false;
  if (!isRecord(timeline) || !Array.isArray(timeline.nodes)) return false;
  return timeline.nodes.every((event) => {
    if (!isRecord(event) || typeof event.__typename !== "string" || !EVENT_TYPES.includes(event.__typename) || !isTime(event.createdAt)) return false;
    return event.__typename === "ClosedEvent" || (isRecord(event.label) && typeof event.label.name === "string");
  });
}

function parse(body: unknown): RunsRead {
  const issues = isRecord(body) && isRecord(body.data) && isRecord(body.data.repository) ? body.data.repository.issues : undefined;
  if (!isRecord(issues) || typeof issues.totalCount !== "number" || !Array.isArray(issues.nodes)) throw new GithubReadError("The answer has no runs");
  const nodes = issues.nodes.filter(isRecord);
  if (!nodes.every(wellFormed)) throw new GithubReadError("A run in the answer is malformed");
  return { issues: nodes as unknown as RecordedIssue[], totalCount: issues.totalCount };
}

export async function readRuns(token: string, fetchImpl: typeof fetch = fetch): Promise<RunsRead> {
  let response: Response;
  try {
    response = await fetchImpl(GITHUB_GRAPHQL_URL, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json", "user-agent": "agentic-sdlc-panel" },
      body: JSON.stringify({ query: RUNS_QUERY, variables: REPO }),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new GithubReadError("GitHub did not answer"); // the cause may quote the request
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new GithubReadError("The answer is not JSON");
  }
  // GraphQL answers 200 with `errors` for a bad query or a missing repository.
  if (isRecord(body) && Array.isArray(body.errors) && body.errors.length > 0) throw new GithubReadError("GitHub answered with errors");
  return parse(body);
}
