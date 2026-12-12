/**
 * TraceLine use-cases. Shared by the UI resolvers, the Rovo actions and the MCP tools,
 * so every surface gives the same answer.
 */
import { kvs } from '@forge/kvs';
import { buildTrace, traceForIssue, GAP_TYPES } from './engine/trace.js';
import { buildReport, reportTitle } from './engine/report.js';
import { demo } from './engine/fixtures.js';
import {
  DEFAULT_CONFIG,
  fetchRequirements,
  fetchWorkItems,
  publishConfluencePage,
  getSpaceId,
  createGapTask,
  teamworkGraphEvidence,
  fetchProjects,
} from './data/atlassian.js';

export const listProjects = () => fetchProjects();

const PROJECT_KEY_RE = /^[A-Z][A-Z0-9_]{0,19}$/;
const SPACE_KEY_RE = /^[A-Za-z0-9~_-]{1,255}$/;

export function normaliseProjectKey(key) {
  const k = String(key || '').trim().toUpperCase();
  if (!PROJECT_KEY_RE.test(k)) throw new Error(`"${key}" is not a valid Jira project key.`);
  return k;
}

export async function getConfig(projectKey) {
  const saved = await kvs.get(`config:${normaliseProjectKey(projectKey)}`);
  return { ...DEFAULT_CONFIG, ...(saved || {}) };
}

export async function saveConfig(projectKey, input) {
  const config = { ...DEFAULT_CONFIG };
  if (!SPACE_KEY_RE.test(input.spaceKey || '')) throw new Error('Enter a valid Confluence space key.');
  config.spaceKey = input.spaceKey.trim();
  for (const k of ['requirementLabel', 'approvedLabel', 'testIssueType']) {
    if (typeof input[k] === 'string' && input[k].trim()) config[k] = input[k].trim().slice(0, 100);
  }
  if (Array.isArray(input.failedStatuses)) {
    config.failedStatuses = input.failedStatuses.map(String).map((s) => s.trim()).filter(Boolean).slice(0, 20);
  }
  await kvs.set(`config:${normaliseProjectKey(projectKey)}`, config);
  return config;
}

/** Load live data and build the trace. `demoMode` returns the built-in sample project instead. */
export async function loadTrace(projectKey, { siteUrl, demoMode } = {}) {
  if (demoMode) return { trace: buildTrace(demo), config: { ...DEFAULT_CONFIG, spaceKey: 'DEMO' }, demo: true };
  const key = normaliseProjectKey(projectKey);
  const config = await getConfig(key);
  if (!config.spaceKey) return { trace: null, config, needsSetup: true };
  const [requirements, { stories, tests }] = await Promise.all([
    fetchRequirements(config),
    fetchWorkItems(key, config, siteUrl),
  ]);
  return { trace: buildTrace({ requirements, stories, tests }), config, requirements };
}

export async function traceWorkItem(issueKey, { siteUrl, cloudId, issueId } = {}) {
  const projectKey = String(issueKey).split('-')[0];
  const { trace, needsSetup, requirements = [] } = await loadTrace(projectKey, { siteUrl });
  if (needsSetup) return { needsSetup: true, projectKey };
  const result = traceForIssue(trace, issueKey);
  const reqIds = new Set(result.rows.map((r) => r.requirement.id));
  const pageIds = requirements.filter((r) => reqIds.has(r.id)).map((r) => r.pageId);
  const story = result.rows.flatMap((r) => r.stories).find((c) => c.story.key === issueKey)?.story;
  const evidence = await teamworkGraphEvidence({ cloudId, issueId: issueId || story?.id, pageIds });
  return { issueKey, ...result, evidence };
}

export async function publishReport(projectKey, { siteUrl } = {}) {
  const key = normaliseProjectKey(projectKey);
  const { trace, config, needsSetup } = await loadTrace(key, { siteUrl });
  if (needsSetup) throw new Error('TraceLine is not set up for this project yet. Open the TraceLine project page to configure it.');
  const spaceId = await getSpaceId(config.spaceKey);
  const page = await publishConfluencePage({
    spaceId,
    title: reportTitle(key),
    storage: buildReport(trace, { projectKey: key }),
  });
  return { ...page, summary: trace.summary };
}

export async function createTaskForGap({ projectKey, gapType, refs = [], detail }) {
  const key = normaliseProjectKey(projectKey);
  const label = GAP_TYPES[gapType]?.label || 'Traceability gap';
  const workItem = refs.find((r) => /^[A-Z][A-Z0-9_]+-\d+$/.test(r) && !/^REQ-/i.test(r));
  return createGapTask({
    projectKey: key,
    summary: `[TraceLine] ${label}: ${refs.join(' → ')}`,
    description: `${detail || label}\n\nCreated by TraceLine so the gap is tracked to closure before the next audit.`,
    linkTo: workItem,
  });
}

/** Compact, LLM-friendly view of a trace (keeps agent/MCP responses small). */
export function compactTrace(trace, { severity } = {}) {
  const gaps = severity ? trace.gaps.filter((g) => g.severity === severity) : trace.gaps;
  return {
    summary: trace.summary,
    matrix: trace.rows.map((r) => ({
      requirement: `${r.requirement.id}: ${r.requirement.title}`,
      url: r.requirement.url,
      approved: r.requirement.approved,
      status: r.status,
      workItems: r.stories.map((c) => ({
        key: c.story.key,
        status: c.story.status,
        code: c.story.hasCode,
        tests: c.tests.map((t) => `${t.key}:${t.result}`),
        releases: (c.story.fixVersions || []).map((v) => v.name),
      })),
    })),
    gaps: gaps.map(({ severity: s, label, refs, detail, type }) => ({ severity: s, type, label, trace: refs.join(' → '), detail })),
  };
}
