import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTrace, extractReqIds, traceForIssue } from './trace.js';
import { buildReport } from './report.js';
import { demo } from './fixtures.js';

const types = (gaps) => gaps.map((g) => g.type).sort();

test('extractReqIds finds IDs in labels and text, case-insensitive, de-duplicated', () => {
  assert.deepEqual(extractReqIds(['req-7', 'other'], 'Implements REQ-7 and REQ-12'), ['REQ-7', 'REQ-12']);
  assert.deepEqual(extractReqIds(null, undefined, ''), []);
});

test('fully traced requirement is complete', () => {
  const t = buildTrace(demo);
  const r1 = t.rows.find((r) => r.requirement.id === 'REQ-001');
  assert.equal(r1.status, 'complete');
  assert.equal(r1.gaps.length, 0);
});

test('requirement edited after its test passed needs re-verification', () => {
  const t = buildTrace(demo);
  const r2 = t.rows.find((r) => r.requirement.id === 'REQ-002');
  assert.deepEqual(types(r2.gaps), ['REQ_CHANGED_AFTER_TEST']);
  assert.equal(r2.status, 'at-risk');
});

test('released story with no code and no test is broken', () => {
  const t = buildTrace(demo);
  const r3 = t.rows.find((r) => r.requirement.id === 'REQ-003');
  assert.deepEqual(types(r3.gaps), ['RELEASED_WITH_GAPS', 'REQ_NOT_APPROVED', 'STORY_NO_CODE', 'STORY_NO_TEST']);
  assert.equal(r3.status, 'broken');
});

test('unimplemented requirement and orphan work are flagged', () => {
  const t = buildTrace(demo);
  assert.deepEqual(types(t.rows.find((r) => r.requirement.id === 'REQ-004').gaps), ['REQ_NO_STORY']);
  assert.ok(t.gaps.some((g) => g.type === 'ORPHAN_STORY' && g.refs.includes('PUMP-14')));
});

test('failed and not-run tests are caught', () => {
  const t = buildTrace({
    requirements: [{ id: 'REQ-9', title: 'x', approved: true, lastModified: '2026-01-01' }],
    stories: [{ key: 'A-1', summary: 's', done: true, reqIds: ['REQ-9'], hasCode: true, testKeys: ['A-2', 'A-3'] }],
    tests: [
      { key: 'A-2', result: 'failed' },
      { key: 'A-3', result: 'not-run' },
    ],
  });
  assert.deepEqual(types(t.gaps), ['TEST_FAILED', 'TEST_NOT_RUN']);
});

test('summary: coverage, severity counts, audit readiness; gaps sorted critical first', () => {
  const t = buildTrace(demo);
  assert.equal(t.summary.requirements, 4);
  assert.equal(t.summary.complete, 1);
  assert.equal(t.summary.coverage, 25);
  assert.equal(t.summary.auditReady, false);
  assert.equal(t.gaps[0].severity, 'critical');
  assert.ok(t.summary.gapCounts.critical >= 2);

  const clean = buildTrace({ requirements: [demo.requirements[0]], stories: [demo.stories[0]], tests: [demo.tests[0]] });
  assert.equal(clean.summary.auditReady, true);
  assert.equal(clean.summary.coverage, 100);
});

test('unknown code status is not a gap; unfinished untraced work is not an orphan', () => {
  const t = buildTrace({
    requirements: [{ id: 'REQ-1', title: 'x', approved: true, lastModified: '2026-01-01' }],
    stories: [
      { key: 'A-1', done: true, reqIds: ['REQ-1'], hasCode: null, testKeys: ['A-2'] },
      { key: 'A-3', done: false, reqIds: [] },
    ],
    tests: [{ key: 'A-2', result: 'passed', lastRun: '2026-02-01' }],
  });
  assert.equal(t.gaps.length, 0);
  assert.equal(t.summary.auditReady, true);
});

test('empty project is not audit ready', () => {
  assert.equal(buildTrace({}).summary.auditReady, false);
});

test('traceForIssue scopes to one work item', () => {
  const t = buildTrace(demo);
  const one = traceForIssue(t, 'PUMP-13');
  assert.equal(one.rows.length, 1);
  assert.ok(one.gaps.every((g) => g.refs.includes('PUMP-13')));
  assert.equal(traceForIssue(t, 'PUMP-14').orphan, true);
});

test('report escapes HTML and includes verdict + matrix', () => {
  const t = buildTrace({
    requirements: [{ id: 'REQ-1', title: '<script>x</script>', approved: true, lastModified: '2026-01-01' }],
  });
  const html = buildReport(t, { projectKey: 'P', date: new Date('2026-12-12T00:00:00Z') });
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('Not audit ready'));
  assert.ok(html.includes('Traceability matrix'));
});
