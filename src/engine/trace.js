/**
 * TraceLine traceability engine.
 *
 * Pure functions only: no Forge or network calls. That way the rules can be unit-tested
 * and reused by the UI, the Rovo action and the report generator.
 *
 * Inputs are normalised records (see src/data/*.js for how they are fetched):
 *   requirements: [{ id, title, url, approved, lastModified }]
 *   stories:      [{ key, summary, url, status, done, reqIds[], hasCode: bool|null, fixVersions[{name, released}], testKeys[] }]
 *   tests:        [{ key, summary, url, result: 'passed'|'failed'|'not-run', lastRun }]
 */

export const SEVERITY = { critical: 3, high: 2, medium: 1 };

export const GAP_TYPES = {
  REQ_NOT_APPROVED: { severity: 'medium', label: 'Requirement not approved' },
  REQ_NO_STORY: { severity: 'critical', label: 'Requirement not implemented' },
  STORY_NO_CODE: { severity: 'high', label: 'Story done without linked code' },
  STORY_NO_TEST: { severity: 'critical', label: 'Story has no verification test' },
  TEST_NOT_RUN: { severity: 'high', label: 'Test never executed' },
  TEST_FAILED: { severity: 'critical', label: 'Verification test failed' },
  REQ_CHANGED_AFTER_TEST: { severity: 'high', label: 'Requirement changed after it was verified' },
  ORPHAN_STORY: { severity: 'medium', label: 'Work not traced to any requirement' },
  RELEASED_WITH_GAPS: { severity: 'critical', label: 'Released with an incomplete trace' },
};

const REQ_ID_RE = /\bREQ-\d+\b/gi;

/** Pull every requirement ID (REQ-123) out of arbitrary text or label lists. */
export function extractReqIds(...sources) {
  const ids = new Set();
  for (const src of sources.flat()) {
    if (!src) continue;
    for (const m of String(src).matchAll(REQ_ID_RE)) ids.add(m[0].toUpperCase());
  }
  return [...ids];
}

function gap(type, refs, detail) {
  return { type, severity: GAP_TYPES[type].severity, label: GAP_TYPES[type].label, refs, detail };
}

const toTime = (d) => (d ? new Date(d).getTime() : NaN);

/**
 * Build the traceability matrix and the list of gaps.
 * Returns { rows, gaps, orphanStories, summary }.
 */
export function buildTrace({ requirements = [], stories = [], tests = [] }) {
  const testsByKey = new Map(tests.map((t) => [t.key, t]));
  const storiesByReq = new Map();
  const orphanStories = [];
  const gaps = [];

  for (const s of stories) {
    if (!s.reqIds?.length) {
      // Unfinished, untraced backlog items are normal; only finished work must be traced.
      if (s.done) orphanStories.push(s);
      continue;
    }
    for (const id of s.reqIds) {
      if (!storiesByReq.has(id)) storiesByReq.set(id, []);
      storiesByReq.get(id).push(s);
    }
  }

  const rows = requirements.map((req) => {
    const reqGaps = [];
    const linked = storiesByReq.get(req.id) || [];

    if (!req.approved) {
      reqGaps.push(gap('REQ_NOT_APPROVED', [req.id], `${req.id} has no approval recorded.`));
    }
    if (linked.length === 0) {
      reqGaps.push(gap('REQ_NO_STORY', [req.id], `No Jira work item references ${req.id}.`));
    }

    const storyCells = linked.map((s) => {
      const sTests = (s.testKeys || []).map((k) => testsByKey.get(k)).filter(Boolean);
      const sGaps = [];

      // hasCode: true / false / null (unknown, e.g. no dev tool connected). Only a definite "no" is a gap.
      if (s.done && s.hasCode === false) {
        sGaps.push(gap('STORY_NO_CODE', [req.id, s.key], `${s.key} is done but has no commits or pull requests.`));
      }
      if (sTests.length === 0) {
        sGaps.push(gap('STORY_NO_TEST', [req.id, s.key], `${s.key} has no linked test.`));
      }
      for (const t of sTests) {
        if (t.result === 'failed') {
          sGaps.push(gap('TEST_FAILED', [req.id, s.key, t.key], `${t.key} failed.`));
        } else if (t.result === 'not-run') {
          sGaps.push(gap('TEST_NOT_RUN', [req.id, s.key, t.key], `${t.key} has not been executed.`));
        } else if (t.result === 'passed' && toTime(req.lastModified) > toTime(t.lastRun)) {
          sGaps.push(
            gap(
              'REQ_CHANGED_AFTER_TEST',
              [req.id, s.key, t.key],
              `${req.id} was edited ${req.lastModified} after ${t.key} last passed ${t.lastRun}. Re-verify.`
            )
          );
        }
      }

      const released = (s.fixVersions || []).filter((v) => v.released);
      if (released.length && (sGaps.length || reqGaps.length)) {
        sGaps.push(
          gap(
            'RELEASED_WITH_GAPS',
            [req.id, s.key],
            `${s.key} shipped in ${released.map((v) => v.name).join(', ')} with open trace gaps.`
          )
        );
      }

      gaps.push(...sGaps);
      return { story: s, tests: sTests, gaps: sGaps };
    });

    gaps.push(...reqGaps);
    const allGaps = [...reqGaps, ...storyCells.flatMap((c) => c.gaps)];
    return {
      requirement: req,
      stories: storyCells,
      gaps: allGaps,
      status: statusFor(allGaps),
    };
  });

  for (const s of orphanStories) {
    gaps.push(gap('ORPHAN_STORY', [s.key], `${s.key} ("${s.summary}") is not linked to any requirement.`));
  }

  gaps.sort((a, b) => SEVERITY[b.severity] - SEVERITY[a.severity]);

  const complete = rows.filter((r) => r.status === 'complete').length;
  const summary = {
    requirements: requirements.length,
    complete,
    coverage: requirements.length ? Math.round((complete / requirements.length) * 100) : 0,
    gapCounts: countBy(gaps, (g) => g.severity),
    orphanStories: orphanStories.length,
    auditReady: gaps.every((g) => g.severity === 'medium') && requirements.length > 0,
  };

  return { rows, gaps, orphanStories, summary };
}

function statusFor(gaps) {
  if (gaps.some((g) => g.severity === 'critical')) return 'broken';
  if (gaps.some((g) => g.severity === 'high')) return 'at-risk';
  if (gaps.length) return 'warning';
  return 'complete';
}

function countBy(list, fn) {
  const out = { critical: 0, high: 0, medium: 0 };
  for (const x of list) out[fn(x)] = (out[fn(x)] || 0) + 1;
  return out;
}

/** Trace for a single Jira issue: the requirement(s) above it and the tests below it. */
export function traceForIssue(trace, issueKey) {
  const rows = trace.rows.filter((r) => r.stories.some((c) => c.story.key === issueKey));
  const gaps = trace.gaps.filter((g) => g.refs.includes(issueKey));
  const orphan = trace.orphanStories.some((s) => s.key === issueKey);
  return { rows, gaps, orphan };
}
