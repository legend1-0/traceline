/** Demo dataset: a small insulin-pump project, used by the tests and the offline preview. */
export const demo = {
  requirements: [
    { id: 'REQ-001', title: 'Dose calculation must round down to 0.05 U', url: '#REQ-001', approved: true, lastModified: '2026-11-01T10:00:00Z' },
    { id: 'REQ-002', title: 'Alarm when reservoir below 10 U', url: '#REQ-002', approved: true, lastModified: '2026-12-05T09:00:00Z' },
    { id: 'REQ-003', title: 'Audit log of every bolus', url: '#REQ-003', approved: false, lastModified: '2026-11-10T10:00:00Z' },
    { id: 'REQ-004', title: 'Lock screen after 60 s idle', url: '#REQ-004', approved: true, lastModified: '2026-10-01T10:00:00Z' },
  ],
  stories: [
    { key: 'PUMP-11', summary: 'Implement dose rounding', url: '#PUMP-11', status: 'Done', done: true, reqIds: ['REQ-001'], hasCode: true, fixVersions: [{ name: '2.1', released: true }], testKeys: ['PUMP-21'] },
    { key: 'PUMP-12', summary: 'Low reservoir alarm', url: '#PUMP-12', status: 'Done', done: true, reqIds: ['REQ-002'], hasCode: true, fixVersions: [{ name: '2.2', released: false }], testKeys: ['PUMP-22'] },
    { key: 'PUMP-13', summary: 'Bolus audit log', url: '#PUMP-13', status: 'Done', done: true, reqIds: ['REQ-003'], hasCode: false, fixVersions: [{ name: '2.1', released: true }], testKeys: [] },
    { key: 'PUMP-14', summary: 'Hotfix: tweak bolus UI colours', url: '#PUMP-14', status: 'Done', done: true, reqIds: [], hasCode: true, fixVersions: [], testKeys: [] },
  ],
  tests: [
    { key: 'PUMP-21', summary: 'Verify rounding', url: '#PUMP-21', result: 'passed', lastRun: '2026-11-20T10:00:00Z' },
    { key: 'PUMP-22', summary: 'Verify low reservoir alarm', url: '#PUMP-22', result: 'passed', lastRun: '2026-11-25T10:00:00Z' },
  ],
};
