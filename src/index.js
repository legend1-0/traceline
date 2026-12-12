/**
 * Forge entry points.
 *  - handler:          resolver for the UI Kit project page and issue panel
 *  - *Action:          Rovo actions, also exposed as MCP tools through the rovo:mcp module
 */
import Resolver from '@forge/resolver';
import {
  loadTrace,
  traceWorkItem,
  publishReport,
  createTaskForGap,
  getConfig,
  saveConfig,
  compactTrace,
  normaliseProjectKey,
} from './service.js';

// ---------- UI resolver ----------

const resolver = new Resolver();
const ext = (context) => context?.extension || {};
const projectOf = (context) => ext(context).project?.key;

resolver.define('getTrace', async ({ payload, context }) => {
  const result = await loadTrace(payload?.projectKey || projectOf(context), {
    siteUrl: context.siteUrl,
    demoMode: !!payload?.demo,
  });
  return result.trace ? { ...result, requirements: undefined } : result;
});

resolver.define('getConfig', async ({ context }) => getConfig(projectOf(context)));

resolver.define('saveConfig', async ({ payload, context }) => saveConfig(projectOf(context), payload || {}));

resolver.define('traceIssue', async ({ context }) => {
  const { issue } = ext(context);
  return traceWorkItem(issue.key, { siteUrl: context.siteUrl, cloudId: context.cloudId, issueId: issue.id });
});

resolver.define('publishReport', async ({ context }) => publishReport(projectOf(context), { siteUrl: context.siteUrl }));

resolver.define('createGapTask', async ({ payload, context }) =>
  createTaskForGap({ projectKey: projectOf(context), gapType: payload.type, refs: payload.refs, detail: payload.detail })
);

export const handler = resolver.getDefinitions();

// ---------- Rovo actions / MCP tools ----------
// Actions return plain objects; errors are returned (not thrown) so the agent can explain them.

const safe = (fn) => async (payload) => {
  try {
    return await fn(payload || {});
  } catch (e) {
    console.error(e);
    return { error: e.message };
  }
};

const projectFromPayload = (p) => p.projectKey || p.context?.jira?.projectKey || String(p.context?.jira?.issueKey || '').split('-')[0];

export const getTraceMatrixAction = safe(async (p) => {
  const { trace, needsSetup } = await loadTrace(projectFromPayload(p));
  if (needsSetup) return { error: 'TraceLine is not configured for this project. Open the TraceLine project page to set the requirements space.' };
  return compactTrace(trace);
});

export const findGapsAction = safe(async (p) => {
  const { trace, needsSetup } = await loadTrace(projectFromPayload(p));
  if (needsSetup) return { error: 'TraceLine is not configured for this project.' };
  const severity = ['critical', 'high', 'medium'].includes(p.severity) ? p.severity : undefined;
  const { summary, gaps } = compactTrace(trace, { severity });
  return { summary, gaps };
});

export const traceWorkItemAction = safe(async (p) => {
  const issueKey = String(p.issueKey || p.context?.jira?.issueKey || '').toUpperCase();
  if (!/^[A-Z][A-Z0-9_]+-\d+$/.test(issueKey)) return { error: 'Provide a Jira work item key such as PUMP-12.' };
  const r = await traceWorkItem(issueKey, { cloudId: p.context?.cloudId });
  if (r.needsSetup) return { error: `TraceLine is not configured for project ${r.projectKey}.` };
  return {
    issueKey,
    tracedToRequirement: !r.orphan && r.rows.length > 0,
    requirements: r.rows.map((x) => ({ id: x.requirement.id, title: x.requirement.title, url: x.requirement.url, status: x.status })),
    gaps: r.gaps.map(({ severity, label, detail }) => ({ severity, label, detail })),
    teamworkGraphEvidence: r.evidence,
  };
});

export const publishReportAction = safe(async (p) => {
  const r = await publishReport(normaliseProjectKey(projectFromPayload(p)));
  return { message: 'Audit report published to Confluence.', url: r.url, summary: r.summary };
});

export const createGapTaskAction = safe(async (p) => {
  const refs = String(p.trace || '')
    .split(/\s*(?:→|->|,)\s*/)
    .filter(Boolean);
  const r = await createTaskForGap({ projectKey: projectFromPayload(p), gapType: p.gapType, refs, detail: p.detail });
  return { message: `Created ${r.key} to track the gap.`, key: r.key };
});
