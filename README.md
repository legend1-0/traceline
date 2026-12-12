# TraceLine: audit-ready traceability for regulated teams

**Codegeist 2026 · Apps for Specialized Industries**

Teams building medical devices (ISO 13485 / IEC 62304), automotive software (ISO 26262) or financial systems (SOX)
must prove that every requirement was **approved → built → coded → tested → released**. Today they keep that proof
in huge spreadsheets that go stale. Audits take weeks, and a single gap can block a launch.

TraceLine builds that proof live from context you already have in Atlassian:

```
Requirement (Confluence) → Work item (Jira) → Code (Bitbucket/dev tools) → Test (Jira) → Release (Jira version)
```

## What it does

| Surface | What you get |
|---|---|
| **Jira project page** | Audit-readiness verdict, coverage %, gaps by severity, the full traceability matrix, one-click **Create fix task**, one-click **Publish audit report** to Confluence |
| **Jira issue panel** | The requirement this item fulfils, its tests and release, its gaps, plus **Teamwork Graph evidence** (linked PRs, deployments, requirement authors) |
| **Rovo agent: TraceLine Auditor** | "Are we audit ready?", "Which requirements aren't verified?", "Publish the audit report" |
| **Rovo skill + 5 actions** | Reusable tools any other Rovo agent can call |
| **MCP server** (`rovo:mcp`) | The same 5 tools available to Claude, Cursor and other MCP clients |

### Gap rules

| Gap | Severity |
|---|---|
| Requirement not implemented by any work item | critical |
| Work item has no verification test | critical |
| Verification test failed | critical |
| Released with an incomplete trace | critical |
| **Requirement changed after it was verified** (re-test needed) | high |
| Work done without linked code | high |
| Test never executed | high |
| Requirement not approved | medium |
| Finished work not traced to any requirement | medium |

## Conventions (configurable in the app's Settings)

- **Requirements:** Confluence pages in one space, labelled `requirement`, titled `REQ-123: …`. Label `approved` = approved.
- **Work items:** reference a requirement with a label `REQ-123` (or mention it in the summary).
- **Tests:** Jira work items of type `Test`, linked to the work item they verify. Done = passed, `Failed` status = failed.
- **Code:** commits or PRs linked through Jira's development panel (Bitbucket, GitHub, GitLab). Teamwork Graph adds PR and deployment counts.
- **Release:** the work item's fix version, marked released or not.

## Bonus prize coverage

- **Best Agents:** `rovo:agent` + reusable `rovo:skill` + 5 `action` modules
- **Best app with Atlassian MCP:** `rovo:mcp` exposes all 5 actions as MCP tools
- **Best Teamwork Graph integration:** consumes the TWG API (`requestTeamworkGraph`) for PR, deployment and contributor evidence
- **Best Marketplace app:** submit the listing (see below)

## Run it

```bash
npm install
npm test          # engine unit tests
npm run preview   # prints the sample project's matrix and gaps in the terminal
```

### Deploy to your Atlassian site (on your own machine)

Prerequisites: Node 22+, a free [Atlassian developer site](https://go.atlassian.com/cloud-dev) with Jira and Confluence, and an API token.

```bash
npm install -g @forge/cli
forge login
forge register          # replaces the placeholder app id in manifest.yml
forge deploy
forge install --product jira
forge install --product confluence   # same site, so the app can read requirement pages
```

Then in Jira, open a project → **TraceLine** in the sidebar → enter the Confluence space key, or click **Preview with sample data**.

To use the MCP server, a site admin enables the tools under **Atlassian Administration → Apps → Connected apps → TraceLine**.
The endpoint is `https://mcp.atlassian.com/forge/<app-uuid>` (the UUID part of `app.id`).

## 3-minute demo script

1. **Problem (20 s):** "An insulin pump team has to prove every requirement is tested. This is usually a spreadsheet."
2. **Project page (40 s):** not audit ready, 25% coverage. Open the matrix, where REQ-003 shows red because it was released without a test.
3. **The clever one (30 s):** REQ-002 shows amber. Someone edited the requirement *after* its test passed, so it must be re-verified. Nobody catches this by hand.
4. **Fix it (30 s):** click **Create fix task**, link a passing test, refresh, and the row turns green.
5. **Rovo (30 s):** ask TraceLine Auditor "Are we audit ready?" and it answers with the prioritised gaps.
6. **MCP (15 s):** ask the same question from Claude over MCP.
7. **Evidence (15 s):** click **Publish audit report**, and a dated Confluence page appears that is ready for the auditor.

## Project layout

```
manifest.yml               Forge modules: project page, issue panel, Rovo agent/skill, MCP, actions
src/engine/trace.js        Gap rules and matrix (pure, unit-tested)
src/engine/report.js       Confluence audit report
src/data/atlassian.js      Jira, Confluence and Teamwork Graph fetchers
src/service.js             Shared use cases (UI, Rovo and MCP give the same answers)
src/index.js               Resolver and action handlers
src/frontend/*.jsx         UI Kit screens
skills/audit-readiness/    Rovo skill
```
