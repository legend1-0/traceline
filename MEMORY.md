# Codegeist 2026 – project memory (read this first in a new chat)

## Hackathon facts (from Devpost/aggregators; launchpanda.dev was blocked by network)
- Atlassian Codegeist 2026: "Build with context. Ship with confidence." – https://codegeist2026.devpost.com/
- Build a Forge app using Teamwork Graph context; must integrate ≥1 of Jira, Confluence, JSM, Bitbucket, Teamwork Graph, Rovo.
- $120K pool; 1st place per category (3 categories) US$15,000 + Team '27 tickets. Possibly "Best App with Atlassian MCP" bonus.
- No Forge LLM credits provided. Free entry.
- Deadline: ~22 Dec 2026 12:00 PM PT (verify on Devpost).

## Status log
- 2026-12-12: Read brief, proposed 4 ideas. USER CHOSE: **Release Risk Radar**.

## Chosen idea: Release Risk Radar
A Forge app for Bitbucket PRs and Jira releases. It pulls the linked Jira issues, past JSM incidents on the same components and related Confluence docs, then shows a risk score and a pre-merge checklist. An optional Rovo agent explains the score.
Ideas not picked: Incident Context Pack, Decision Trail, Who Knows This?
Next step: plan the architecture (Forge modules, scoring model, demo script), then scaffold the app.

## 2026-12-12 update: user REJECTED Release Risk Radar ("just another code review")
User wants something deeper. The 3 hackathon categories are: Apps for Software Teams, Apps for Business Teams, Apps for Specialized Industries.
New shortlist presented (waiting on user pick):
- Software: Déjà Vu (new bug -> finds past fix + fixer), Bus-Factor Guard (knowledge handover when someone leaves)
- Business: Customer Echo (support/sales requests -> roadmap -> auto-tell customers when it ships), Policy Tripwire (legal/HR rules checked against new work)
- Industries (RECOMMENDED): TraceLine, an audit-ready traceability matrix for regulated teams (medical devices, automotive, finance): requirement -> Jira -> commit -> test -> release, flags gaps before audits

## 2026-12-12 correction: user actually meant CUSTOMER ECHO ("or can we add both together")
- Started TraceLine code by mistake: src/engine/trace.js, report.js, fixtures.js (requirement->story->code->test gap engine). Its chain-tracing pattern can be reused for Customer Echo.
- Advised: don't merge both into one app (different buyers/categories, which confuses judges). Either Customer Echo alone, or two separate submissions if the Devpost rules allow (not verified).
- Waiting on user's decision.
- FINAL DECISION (2026-12-12): user chose to **continue with TraceLine** (Specialized Industries). Customer Echo is parked.

## Bonus prizes (user-provided, 2026-12-12), each $1,500 x 6 winners. TARGET ALL FOUR with TraceLine:
1. Best Agents: Forge app with rovo:agent, rovo:agentConnector, or reusable rovo:skill / rovo:action modules that other agents can call as tools
2. Best app with Atlassian MCP: Forge app exposing an MCP server
3. Best Teamwork Graph integration: connects data INTO the graph and/or consumes the TWG API
4. Best Marketplace published app: published or submitted for listing (give the listing link or the review ticket)

## Build progress
- [x] Engine: src/engine/trace.js (9 gap rules), report.js (Confluence audit report), fixtures.js (insulin-pump demo). 11 tests pass (`npm test`). `npm run preview` prints the sample matrix.
- [x] Data layer src/data/atlassian.js (Confluence CQL for REQ pages, Jira /rest/api/3/search/jql, development[] JQL for code, TWG GraphQL via requestTeamworkGraph: jiraWorkItemLinkedExternalPullRequests/Deployments, confluencePageContributors)
- [x] src/service.js (shared use cases, kvs config per project), src/index.js (resolver + 5 action handlers)
- [x] UI Kit: src/frontend/index.jsx (project page: setup, summary + donut, matrix, gaps + Create fix task, Publish report, sample-data preview), issuePanel.jsx
- [x] manifest.yml: jira:projectPage, jira:issuePanel, rovo:agent (TraceLine Auditor), rovo:skill (skills/audit-readiness), rovo:mcp, 5 actions. nodejs24.x. Passes offline `forge lint` schema check (full lint needs login).
- [x] README.md with deploy steps + 3-min demo script. Local git repo, 1 commit (not pushed anywhere yet).
- [ ] NEXT: user deploys on own machine (forge login/register/deploy/install), real-site test, demo seed script (create sample REQ pages + issues on the site), demo video, Devpost write-up, Marketplace submission, push to GitHub.
- Reference used for rovo:mcp/TWG syntax: github.com/rhtlemfwkd-tech/ops-context-mcp and github.com/atlassian/forge-skills.
- Unverified until deployed: rovo:mcp + TWG are Preview/EAP; TWG GraphQL field names; icon `resource:static;icon.svg` syntax.
- NOTE: Atlassian hosts are blocked in the cloud session, so deploy/test with the forge CLI on the user's machine.

## GitHub (2026-12-12)
- Cloud session cannot create repos (403). User's GitHub login: legend1-0. Plan: user creates an EMPTY repo `legend1-0/traceline` on github.com, then Claude attaches it (add_repo, push access) and pushes `main`.
- A zip backup (traceline-backup.zip) was sent to the user.
- DONE: code pushed to https://github.com/legend1-0/traceline (branch main). THIS REPO IS THE SOURCE OF TRUTH: in a new chat, clone it and read MEMORY.md first. Push after every work session.

## Atlassian account (2026-12-12)
- User already has an Atlassian account (from Loom). Told them: reuse it; create a free developer site (Jira + Confluence) at go.atlassian.com/cloud-dev; create an API token for `forge login`.
- Dev site name: probably `traceline-jacob.atlassian.net` (user said "-jacob"; confirm the full address).
- 2026-12-12 first deploy (user is on Windows PowerShell, C:\Users\USER\traceline, Forge CLI 14.2): lint error "app should NOT have additional property 'rovo'" -> removed the optional app.rovo block. Told user to upgrade the CLI to 16.x.
- Forge CLI 16.1 needs Node ^22.23.4 / ^24.22.1. User had Node 22.22.1 on Windows, so told them to install Node 24 LTS, reopen PowerShell, then reinstall the CLI.
- User's PC has NVM for Windows (C:\nvm4w, Node 22.22.1, first in PATH) plus Node 26.15 in Program Files. Fix: admin PowerShell `nvm install 24` + `nvm use 24`, then reinstall @forge/cli (nvm keeps global packages per version).
- Deploy #2 lint errors: action descriptions >255 chars (Forge limit) -> shortened to <=200 and quoted (colons need quotes in YAML). Keep ALL manifest descriptions <255.
- ✅ 2026-12-12: DEPLOYED and installed in Jira on traceline-jacob.atlassian.net (development env). The site is a regular free site, not a Forge "demo site", so it shows a harmless warning. Next: `forge install -p Confluence -s traceline-jacob.atlassian.net -e development`, then test the project page.
- User's app id lives only in their local manifest (not committed yet). Ask them to commit and push it.
- In Jira's new nav ("spaces"), the jira:projectPage did NOT show in the space tabs or the More menu. Added a jira:globalPage (sidebar Apps > TraceLine) with a space picker. Resolvers now take projectKey from the payload when there's no project context. New resolver: listProjects.
- User's local update flow (keeps their app id): `git stash`, `git pull`, `git stash pop`, then `forge deploy`.
- ✅ Apps > TraceLine page renders on the site. Bug: "out_namespaceObject is not a constructor", caused by `"type": "module"` in package.json breaking webpack's default-import interop for the CJS @forge/* packages. Removed it (NEVER add it back). Node 22+ still runs the ESM tests via syntax detection.
- Preview page went blank (a render crash). Fixed the likely cause (Badge inside Text; UI Kit Text only accepts text children) and added an ErrorBoundary (shared.jsx) around the App, chart, matrix, gaps and issue panel, so errors show on screen.
