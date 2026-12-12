/**
 * Fetches and normalises data from Jira, Confluence and the Teamwork Graph
 * into the shapes the engine expects (see src/engine/trace.js).
 *
 * Conventions (configurable per project, see DEFAULT_CONFIG):
 *  - Requirements are Confluence pages in one space, labelled `requirement`, titled "REQ-123: ...".
 *    A page with the label `approved` counts as approved.
 *  - Work items reference requirements with a label (REQ-123) or by mentioning REQ-123 in the summary.
 *  - Tests are Jira work items of type "Test", linked to the work item they verify.
 *    Done = passed, status in `failedStatuses` = failed, anything else = not run.
 */
import api, { route } from '@forge/api';
import { extractReqIds } from '../engine/trace.js';

export const DEFAULT_CONFIG = {
  spaceKey: '',
  requirementLabel: 'requirement',
  approvedLabel: 'approved',
  testIssueType: 'Test',
  failedStatuses: ['Failed'],
};

const MAX_ISSUES = 1000;
const MAX_PAGES = 500;

async function json(res, what) {
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`${what} failed: HTTP ${res.status} ${body.slice(0, 300)}`);
  }
  return res.json();
}

// ---------- Confluence ----------

export async function fetchRequirements(config) {
  if (!config.spaceKey) return [];
  const cql = `space = "${config.spaceKey}" and type = page and label = "${config.requirementLabel}"`;
  const out = [];
  let start = 0;
  while (out.length < MAX_PAGES) {
    const res = await api
      .asUser()
      .requestConfluence(
        route`/wiki/rest/api/content/search?cql=${cql}&expand=version,metadata.labels,space&limit=100&start=${start}`
      );
    const data = await json(res, 'Confluence requirement search');
    const base = data._links?.base || '';
    for (const page of data.results || []) {
      const [id] = extractReqIds(page.title);
      if (!id) continue; // a labelled page without a REQ-id is ignored
      const labels = (page.metadata?.labels?.results || []).map((l) => l.name.toLowerCase());
      out.push({
        id,
        title: page.title.replace(/^\s*REQ-\d+\s*[:\-–]\s*/i, ''),
        url: base + (page._links?.webui || ''),
        approved: labels.includes(config.approvedLabel.toLowerCase()),
        lastModified: page.version?.when,
        pageId: page.id,
        spaceId: page.space?.id,
      });
    }
    if (!data._links?.next || !data.results?.length) break;
    start += data.results.length;
  }
  return out;
}

export async function publishConfluencePage({ spaceId, title, storage }) {
  const res = await api.asUser().requestConfluence(route`/wiki/api/v2/pages`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ spaceId, status: 'current', title, body: { representation: 'storage', value: storage } }),
  });
  const page = await json(res, 'Publishing audit report');
  return { id: page.id, url: (page._links?.base || '') + (page._links?.webui || '') };
}

export async function getSpaceId(spaceKey) {
  const res = await api.asUser().requestConfluence(route`/wiki/api/v2/spaces?keys=${spaceKey}`);
  const data = await json(res, 'Confluence space lookup');
  const space = data.results?.[0];
  if (!space) throw new Error(`Confluence space "${spaceKey}" not found or not visible to you.`);
  return space.id;
}

// ---------- Jira ----------

async function searchJira(jql, fields) {
  const issues = [];
  let nextPageToken;
  do {
    const res = await api.asUser().requestJira(route`/rest/api/3/search/jql`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ jql, fields, maxResults: 100, ...(nextPageToken ? { nextPageToken } : {}) }),
    });
    const data = await json(res, 'Jira search');
    issues.push(...(data.issues || []));
    nextPageToken = data.nextPageToken;
  } while (nextPageToken && issues.length < MAX_ISSUES);
  return issues;
}

/** Keys of issues with commits or pull requests. Returns null when the dev-tool fields can't be queried. */
async function keysWithCode(projectKey) {
  try {
    const issues = await searchJira(
      `project = "${projectKey}" AND (development[commits].all > 0 OR development[pullrequests].all > 0)`,
      ['summary']
    );
    return new Set(issues.map((i) => i.key));
  } catch (e) {
    console.warn('Development info unavailable, code evidence will be "unknown":', e.message);
    return null;
  }
}

export async function fetchProjects() {
  const res = await api.asUser().requestJira(route`/rest/api/3/project/search?maxResults=100&orderBy=name`);
  const data = await json(res, 'Jira project list');
  return (data.values || []).map((p) => ({ key: p.key, name: p.name }));
}

export async function fetchWorkItems(projectKey, config, siteUrl = '') {
  const fields = ['summary', 'status', 'issuetype', 'labels', 'issuelinks', 'fixVersions', 'resolutiondate', 'updated'];
  const [issues, codeKeys] = await Promise.all([
    searchJira(`project = "${projectKey}" ORDER BY key ASC`, fields),
    keysWithCode(projectKey),
  ]);

  const testType = config.testIssueType.toLowerCase();
  const failed = new Set(config.failedStatuses.map((s) => s.toLowerCase()));
  const isTest = (issue) => issue.fields?.issuetype?.name?.toLowerCase() === testType;
  const url = (key) => (siteUrl ? `${siteUrl}/browse/${key}` : `/browse/${key}`);

  const tests = [];
  const stories = [];
  for (const issue of issues) {
    const f = issue.fields;
    const done = f.status?.statusCategory?.key === 'done';
    if (isTest(issue)) {
      const statusName = (f.status?.name || '').toLowerCase();
      tests.push({
        key: issue.key,
        summary: f.summary,
        url: url(issue.key),
        status: f.status?.name,
        result: failed.has(statusName) ? 'failed' : done ? 'passed' : 'not-run',
        lastRun: f.resolutiondate || (done ? f.updated : null),
      });
      continue;
    }
    if (f.issuetype?.name?.toLowerCase() === 'epic') continue;
    const linked = (f.issuelinks || []).map((l) => l.inwardIssue || l.outwardIssue).filter(Boolean);
    stories.push({
      key: issue.key,
      id: issue.id,
      summary: f.summary,
      url: url(issue.key),
      status: f.status?.name,
      done,
      reqIds: extractReqIds(f.labels || [], f.summary),
      hasCode: codeKeys ? codeKeys.has(issue.key) : null,
      fixVersions: (f.fixVersions || []).map((v) => ({ name: v.name, released: !!v.released })),
      testKeys: linked.filter((li) => li.fields?.issuetype?.name?.toLowerCase() === testType).map((li) => li.key),
    });
  }
  return { stories, tests };
}

export async function createGapTask({ projectKey, summary, description, linkTo }) {
  const res = await api.asUser().requestJira(route`/rest/api/3/issue`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fields: {
        project: { key: projectKey },
        issuetype: { name: 'Task' },
        summary: summary.slice(0, 250),
        labels: ['traceline-gap'],
        description: {
          type: 'doc',
          version: 1,
          content: [{ type: 'paragraph', content: [{ type: 'text', text: description }] }],
        },
      },
    }),
  });
  const issue = await json(res, 'Creating gap task');
  if (linkTo) {
    await api
      .asUser()
      .requestJira(route`/rest/api/3/issueLink`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: { name: 'Relates' }, inwardIssue: { key: issue.key }, outwardIssue: { key: linkTo } }),
      })
      .catch((e) => console.warn('Could not link gap task', e.message));
  }
  return { key: issue.key };
}

// ---------- Teamwork Graph (EAP) ----------

/**
 * Extra audit evidence for one work item from the Teamwork Graph: linked pull requests
 * and deployments, and who contributed to the requirement pages. Never throws: the
 * Teamwork Graph API is in EAP, so any failure just returns { available: false }.
 */
export async function teamworkGraphEvidence({ cloudId, issueId, pageIds = [] }) {
  const diagnostics = [];
  const run = async (label, query, variables) => {
    try {
      const res = await api.asUser().requestTeamworkGraph(query, variables);
      if (!res.ok) return diagnostics.push(`${label}:http_${res.status}`), null;
      const body = await res.json();
      if (body.errors?.length) return diagnostics.push(`${label}:graphql_error`), null;
      diagnostics.push(`${label}:ok`);
      return body.data;
    } catch (e) {
      diagnostics.push(`${label}:${e.message}`);
      return null;
    }
  };
  const count = (d, field) => d?.[field]?.edges?.length ?? null;
  const out = { available: false, pullRequests: null, deployments: null, contributors: [], diagnostics };
  if (!cloudId) return out;

  if (issueId) {
    const id = `ari:cloud:jira:${cloudId}:issue/${issueId}`;
    const prs = await run(
      'pullRequests',
      `query tlPRs($id: ID!) { jiraWorkItemLinkedExternalPullRequests(id: $id, first: 50) { edges { node { __typename } } } }`,
      { id }
    );
    const deps = await run(
      'deployments',
      `query tlDeps($id: ID!) { jiraWorkItemLinkedExternalDeployments(id: $id, first: 50) { edges { node { __typename } } } }`,
      { id }
    );
    out.pullRequests = count(prs, 'jiraWorkItemLinkedExternalPullRequests');
    out.deployments = count(deps, 'jiraWorkItemLinkedExternalDeployments');
  }

  for (const pageId of pageIds.slice(0, 5)) {
    const data = await run(
      'contributors',
      `query tlContrib($id: ID!) { confluencePageContributors(id: $id, first: 10) { edges { node { ... on AtlassianUser { accountId name } } } } }`,
      { id: `ari:cloud:confluence:${cloudId}:page/${pageId}` }
    );
    for (const e of data?.confluencePageContributors?.edges || []) {
      if (e.node?.name && !out.contributors.includes(e.node.name)) out.contributors.push(e.node.name);
    }
  }

  out.available = diagnostics.some((d) => d.endsWith(':ok'));
  return out;
}
