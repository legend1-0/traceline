import React, { useEffect, useState, useCallback } from 'react';
import ForgeReconciler, {
  Badge,
  Box,
  Button,
  ButtonGroup,
  DonutChart,
  DynamicTable,
  Heading,
  Inline,
  Label,
  Link,
  ProgressBar,
  SectionMessage,
  Spinner,
  Stack,
  Strong,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Text,
  Textfield,
  Select,
  useProductContext,
  xcss,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import { StatusLozenge, SeverityLozenge, MaybeLink, codeText, testText, ErrorBoundary } from './shared';

const card = xcss({
  padding: 'space.200',
  borderRadius: 'border.radius',
  borderColor: 'color.border',
  borderWidth: 'border.width',
  borderStyle: 'solid',
});

// ---------- Setup ----------

const Setup = ({ projectKey, initial, onSaved, onDemo }) => {
  const [form, setForm] = useState({
    spaceKey: initial?.spaceKey || '',
    requirementLabel: initial?.requirementLabel || 'requirement',
    approvedLabel: initial?.approvedLabel || 'approved',
    testIssueType: initial?.testIssueType || 'Test',
    failedStatuses: (initial?.failedStatuses || ['Failed']).join(', '),
  });
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await invoke('saveConfig', { ...form, projectKey, failedStatuses: form.failedStatuses.split(',') });
      onSaved();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Stack space="space.200">
      <Heading as="h2">{`Set up TraceLine for ${projectKey}`}</Heading>
      <Text>
        TraceLine links each requirement in Confluence to the Jira work that built it, the code, the tests and the release.
        Tell it where your requirements live.
      </Text>
      {error && <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>}
      <Box xcss={card}>
        <Stack space="space.150">
          <Label labelFor="spaceKey">Confluence space key with your requirement pages</Label>
          <Textfield id="spaceKey" value={form.spaceKey} onChange={set('spaceKey')} placeholder="e.g. PUMP" />
          <Label labelFor="reqLabel">Requirement page label (titles must start with REQ-123)</Label>
          <Textfield id="reqLabel" value={form.requirementLabel} onChange={set('requirementLabel')} />
          <Label labelFor="approvedLabel">Label that marks a requirement as approved</Label>
          <Textfield id="approvedLabel" value={form.approvedLabel} onChange={set('approvedLabel')} />
          <Label labelFor="testType">Jira work type used for verification tests</Label>
          <Textfield id="testType" value={form.testIssueType} onChange={set('testIssueType')} />
          <Label labelFor="failed">Test statuses that mean "failed" (comma separated)</Label>
          <Textfield id="failed" value={form.failedStatuses} onChange={set('failedStatuses')} />
          <ButtonGroup>
            <Button appearance="primary" onClick={save} isDisabled={saving || !form.spaceKey}>
              {saving ? 'Saving…' : 'Save and build trace'}
            </Button>
            <Button onClick={onDemo}>Preview with sample data</Button>
          </ButtonGroup>
        </Stack>
      </Box>
    </Stack>
  );
};

// ---------- Summary ----------

const Summary = ({ summary }) => {
  const donut = [
    { label: 'Critical', value: summary.gapCounts.critical, colour: 'Critical' },
    { label: 'High', value: summary.gapCounts.high, colour: 'High' },
    { label: 'Medium', value: summary.gapCounts.medium, colour: 'Medium' },
  ].filter((d) => d.value > 0);

  return (
    <Inline space="space.200" alignBlock="stretch" shouldWrap>
      <Box xcss={card}>
        <Stack space="space.100">
          <Text>Audit readiness</Text>
          {summary.auditReady ? (
            <SectionMessage appearance="success" title="Audit ready"><Text>Every requirement has a complete chain of evidence.</Text></SectionMessage>
          ) : (
            <SectionMessage appearance="warning" title="Not audit ready">
              <Text>
                <Strong>{summary.gapCounts.critical}</Strong> critical and <Strong>{summary.gapCounts.high}</Strong> high gaps to close.
              </Text>
            </SectionMessage>
          )}
          <Text>
            <Strong>{summary.complete}</Strong> of {summary.requirements} requirements fully traced ({summary.coverage}%)
          </Text>
          <ProgressBar value={summary.coverage / 100} appearance={summary.auditReady ? 'success' : 'default'} />
          <Inline space="space.100" alignBlock="center">
            <Text>Untraced finished work:</Text>
            <Badge appearance={summary.orphanStories ? 'important' : 'default'}>{summary.orphanStories}</Badge>
          </Inline>
        </Stack>
      </Box>
      {donut.length > 0 && (
        <Box xcss={card}>
          <ErrorBoundary title="Chart unavailable">
          <DonutChart
            title="Open gaps by severity"
            data={donut}
            labelAccessor="label"
            valueAccessor="value"
            colorAccessor="colour"
            width={320}
            height={220}
          />
          </ErrorBoundary>
        </Box>
      )}
    </Inline>
  );
};

// ---------- Matrix ----------

const Matrix = ({ rows }) => {
  const head = {
    cells: ['Requirement', 'Approved', 'Work items', 'Code', 'Tests', 'Release', 'Status'].map((c) => ({ key: c, content: c })),
  };
  const tableRows = rows.map((r) => {
    const s = r.stories;
    const releases = [...new Set(s.flatMap((c) => (c.story.fixVersions || []).map((v) => v.name + (v.released ? ' ✓' : ''))))];
    return {
      key: r.requirement.id,
      cells: [
        { key: 'req', content: <MaybeLink href={r.requirement.url}>{`${r.requirement.id}: ${r.requirement.title}`}</MaybeLink> },
        { key: 'appr', content: <Text>{r.requirement.approved ? '✓' : '✗ pending'}</Text> },
        {
          key: 'work',
          content: s.length ? (
            <Stack>{s.map((c) => <MaybeLink key={c.story.key} href={c.story.url}>{`${c.story.key} · ${c.story.status}`}</MaybeLink>)}</Stack>
          ) : (
            <Text>—</Text>
          ),
        },
        { key: 'code', content: <Stack>{s.length ? s.map((c) => <Text key={c.story.key}>{codeText(c.story.hasCode)}</Text>) : <Text>—</Text>}</Stack> },
        {
          key: 'tests',
          content: (
            <Stack>
              {s.flatMap((c) => c.tests).length ? s.flatMap((c) => c.tests).map((t) => <MaybeLink key={t.key} href={t.url}>{testText(t)}</MaybeLink>) : <Text>—</Text>}
            </Stack>
          ),
        },
        { key: 'rel', content: <Text>{releases.join(', ') || '—'}</Text> },
        { key: 'status', content: <StatusLozenge status={r.status} /> },
      ],
    };
  });
  return <DynamicTable head={head} rows={tableRows} rowsPerPage={20} emptyView="No requirement pages found. Check the space key and label in Settings." />;
};

// ---------- Gaps ----------

const Gaps = ({ gaps, demo, projectKey }) => {
  const [created, setCreated] = useState({});
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);

  const createTask = async (g, i) => {
    setBusy(i);
    setError(null);
    try {
      const r = await invoke('createGapTask', { ...g, projectKey });
      setCreated({ ...created, [i]: r.key });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  if (!gaps.length) return <SectionMessage appearance="success"><Text>No gaps. 🎉</Text></SectionMessage>;
  const head = { cells: ['Severity', 'Gap', 'Trace', 'Detail', ''].map((c) => ({ key: c || 'action', content: c })) };
  const rows = gaps.map((g, i) => ({
    key: `gap-${i}`,
    cells: [
      { key: 's', content: <SeverityLozenge severity={g.severity} /> },
      { key: 'l', content: <Text>{g.label}</Text> },
      { key: 't', content: <Text>{g.refs.join(' → ')}</Text> },
      { key: 'd', content: <Text>{g.detail}</Text> },
      {
        key: 'a',
        content: created[i] ? (
          <Text>Tracked in {created[i]}</Text>
        ) : (
          <Button spacing="compact" isDisabled={demo || busy !== null} onClick={() => createTask(g, i)}>
            {busy === i ? 'Creating…' : 'Create fix task'}
          </Button>
        ),
      },
    ],
  }));
  return (
    <Stack space="space.100">
      {error && <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>}
      <DynamicTable head={head} rows={rows} rowsPerPage={25} />
    </Stack>
  );
};

// ---------- Project picker (global Apps page has no project context) ----------

const ProjectPicker = ({ onPick, onDemo }) => {
  const [projects, setProjects] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    invoke('listProjects').then(setProjects).catch((e) => setError(e.message));
  }, []);
  return (
    <Stack space="space.200">
      <Heading as="h2">TraceLine · Audit-ready traceability</Heading>
      <Text>Pick the Jira space (project) to check, or preview TraceLine with a sample insulin-pump project.</Text>
      {error && <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>}
      <Box xcss={card}>
        <Stack space="space.150">
          <Label labelFor="project">Jira space</Label>
          {projects ? (
            <Select
              inputId="project"
              placeholder="Choose a space"
              options={projects.map((p) => ({ label: `${p.name} (${p.key})`, value: p.key }))}
              onChange={(opt) => opt && onPick(opt.value)}
            />
          ) : (
            !error && <Spinner label="Loading spaces" />
          )}
          <Inline>
            <Button onClick={onDemo}>Preview with sample data</Button>
          </Inline>
        </Stack>
      </Box>
    </Stack>
  );
};

// ---------- App ----------

const App = () => {
  const context = useProductContext();
  const contextProject = context?.extension?.project?.key;
  const [picked, setPicked] = useState(null);
  const projectKey = contextProject || picked;
  const [state, setState] = useState({ loading: true });
  const [demo, setDemo] = useState(false);
  const [showSetup, setShowSetup] = useState(false);
  const [report, setReport] = useState(null);

  const load = useCallback(async (demoMode = demo, key = projectKey) => {
    if (!demoMode && !key) {
      setState({ loading: false, needsProject: true });
      return;
    }
    setState({ loading: true });
    try {
      const data = await invoke('getTrace', { demo: demoMode, projectKey: key });
      setState({ loading: false, ...data });
    } catch (e) {
      setState({ loading: false, error: e.message });
    }
  }, [demo, projectKey]);

  // Wait for the product context, then load (project page) or show the picker (Apps page).
  useEffect(() => {
    if (context) load(false, contextProject);
  }, [context]);

  const startDemo = () => {
    setDemo(true);
    setShowSetup(false);
    load(true);
  };

  const publish = async () => {
    setReport({ busy: true });
    try {
      const r = await invoke('publishReport', { projectKey });
      setReport({ url: r.url });
    } catch (e) {
      setReport({ error: e.message });
    }
  };

  if (!context || state.loading) return <Spinner label="Building traceability matrix" />;
  if (state.needsProject && !demo) {
    return (
      <ProjectPicker
        onPick={(key) => {
          setPicked(key);
          load(false, key);
        }}
        onDemo={startDemo}
      />
    );
  }
  if (state.error) {
    return (
      <SectionMessage appearance="error" title="Could not build the trace">
        <Text>{state.error}</Text>
        <Button onClick={() => load()}>Retry</Button>
      </SectionMessage>
    );
  }
  if (state.needsSetup || showSetup) {
    return (
      <Setup
        projectKey={projectKey}
        initial={state.config}
        onSaved={() => {
          setShowSetup(false);
          setDemo(false);
          load(false);
        }}
        onDemo={startDemo}
      />
    );
  }

  const { trace } = state;
  return (
    <Stack space="space.300">
      <Inline spread="space-between" alignBlock="center">
        <Heading as="h2">{`TraceLine · Audit readiness${demo ? ' (sample)' : ` · ${projectKey}`}`}</Heading>
        <ButtonGroup>
          <Button onClick={() => load()}>Refresh</Button>
          {demo ? (
            <Button onClick={() => { setDemo(false); load(false); }}>Exit sample data</Button>
          ) : (
            <Button onClick={() => setShowSetup(true)}>Settings</Button>
          )}
          {!contextProject && !demo && (
            <Button onClick={() => { setPicked(null); setState({ loading: false, needsProject: true }); }}>Change space</Button>
          )}
          <Button appearance="primary" onClick={publish} isDisabled={demo || report?.busy}>
            {report?.busy ? 'Publishing…' : 'Publish audit report'}
          </Button>
        </ButtonGroup>
      </Inline>
      {demo && <SectionMessage appearance="information"><Text>Showing a sample insulin-pump project. Nothing on your site is read or changed.</Text></SectionMessage>}
      {report?.url && (
        <SectionMessage appearance="success" title="Audit report published">
          <Link href={report.url} openNewTab>Open the report in Confluence</Link>
        </SectionMessage>
      )}
      {report?.error && <SectionMessage appearance="error"><Text>{report.error}</Text></SectionMessage>}
      <Summary summary={trace.summary} />
      <Tabs id="traceline-tabs">
        <TabList>
          <Tab>Traceability matrix</Tab>
          <Tab>{`Gaps (${trace.gaps.length})`}</Tab>
        </TabList>
        <TabPanel>
          <Box padding="space.200"><ErrorBoundary><Matrix rows={trace.rows} /></ErrorBoundary></Box>
        </TabPanel>
        <TabPanel>
          <Box padding="space.200"><ErrorBoundary><Gaps gaps={trace.gaps} demo={demo} projectKey={projectKey} /></ErrorBoundary></Box>
        </TabPanel>
      </Tabs>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
