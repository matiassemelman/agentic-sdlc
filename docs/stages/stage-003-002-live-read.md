# STAGE-003-002: The live read from GitHub

Epic: [`../epics/epic-003-panel.md`](../epics/epic-003-panel.md). Read it first.

After this stage the grid shows what GitHub holds now, at most a few seconds old, and keeps working when GitHub does not answer.

## Before it starts

It needs a GitHub token that can only read public repositories, in the Vercel project `agentic-sdlc-factory` as `PANEL_GITHUB_TOKEN`, for Preview and Production. A token is a secret, so Matias creates it and puts it there; an agent does neither. GitHub's GraphQL API takes no anonymous calls, and the relay's `GITHUB_DISPATCH_TOKEN` can start workflows, so the panel does not read with it.

## Steps

1. Read the Next.js 16 docs on caching a server function's result before choosing how to cache. The API changed in 16.
2. Write `apps/factory/lib/panel/github.ts`: the epic's query as one `POST` to `https://api.github.com/graphql`. It takes the token and `fetch` as arguments, so a test passes a fake.
3. Write `apps/factory/lib/panel/source.ts`: `readPanel()` returns the runs, the time of the read and an optional notice. Every viewer shares one cached answer for 5 s.
4. Make the page read `readPanel()`. Replace the "Recorded from GitHub" line with "Updated 4 s ago". The recorded file stays as test input and the page no longer imports it.
5. Write the tests below, and show each new guard red (`CODING_STANDARDS.md`, rule 4).
6. Correct `docs/design.md`: line 40 says "one server route"; line 24 promises "the share spent waiting for a person", which D3 of the epic drops.
7. Run the four gates from the root, then the relay check of the epic on the preview.

## Rules

- **The build never calls GitHub.** `pnpm build` passes with no token and no network to GitHub. Why: a build that fails on GitHub's bad day blocks every deploy of this app, the relay included.
- **A failed read never breaks the page.** GitHub down, a bad token, a rate limit or a missing token all end the same way: the last good answer if there is one, and a notice that says how old it is. With no good answer yet: the notice and the empty grid.
- **The fake lags like GitHub** (rule 1). GitHub's listing lags behind its writes, so the fake can return an issue as `OPEN` whose history already has a `closed` event. The panel shows that run closed.
- **Nothing is cut silently.** When GitHub reports more than 50 runs, or more events than the query asked for (`hasNextPage`), the page says that it shows the newest 50.
- **The token stays on the server.** It is never rendered, logged or sent to the browser.
- **No app-wide switch without the relay check.** If the caching you choose needs a flag in `next.config.ts`, the relay check on the preview is what allows it.

## Out of this stage

- `apps/factory/app/api/`, `apps/factory/lib/relay.ts`, `packages/stations`, `.github/`, `apps/hotel`.
- Creating, reading or printing any secret.
- The band, the phone layout, the run page.

## Acceptance

- [ ] The four gates pass from the root with no `PANEL_GITHUB_TOKEN` in the environment.
- [ ] A test: a failed read after a good one returns the good one and a notice with its age.
- [ ] A test: a failed first read returns the notice and no runs, and does not throw.
- [ ] A test: an issue listed as `OPEN` with a `closed` event in its history is shown closed.
- [ ] A test: `hasNextPage` or more than 50 runs produces the "newest 50" line.
- [ ] Each new guard was shown red.
- [ ] The preview, with the real token, shows the same 11 runs as STAGE-003-001 and "Updated N s ago" under 10 s after a reload. This is the check with the real producer (rule 3); say in the pull request what you saw.
- [ ] The relay check of the epic passes on the preview: 401 and 405.

## Progress

- [ ] Matias put `PANEL_GITHUB_TOKEN` in Vercel
- [ ] Built and committed on `panel/stage-003-002`
- [ ] Reviewed by a different agent
- [ ] Pull request open, preview checked
- [ ] Merged by Matias, relay check on production
