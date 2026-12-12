// Offline preview: runs the TraceLine engine on the sample project and prints the result.
// Usage: npm run preview
import { buildTrace } from '../src/engine/trace.js';
import { demo } from '../src/engine/fixtures.js';

const t = buildTrace(demo);
const s = t.summary;
console.log(`\nTraceLine – sample project\nAudit ready: ${s.auditReady ? 'YES' : 'NO'} · ${s.complete}/${s.requirements} requirements fully traced (${s.coverage}%)`);
console.log(`Gaps: ${s.gapCounts.critical} critical, ${s.gapCounts.high} high, ${s.gapCounts.medium} medium\n`);
console.table(
  t.rows.map((r) => ({
    requirement: r.requirement.id,
    approved: r.requirement.approved,
    work: r.stories.map((c) => c.story.key).join(' ') || '—',
    tests: r.stories.flatMap((c) => c.tests.map((x) => `${x.key}:${x.result}`)).join(' ') || '—',
    status: r.status,
  }))
);
for (const g of t.gaps) console.log(`[${g.severity.toUpperCase()}] ${g.label}: ${g.detail}`);
