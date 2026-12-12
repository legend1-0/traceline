import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Box, Heading, Inline, SectionMessage, Spinner, Stack, Strong, Text, Button } from '@forge/react';
import { invoke } from '@forge/bridge';
import { StatusLozenge, SeverityLozenge, MaybeLink, testText, ErrorBoundary } from './shared';

const Panel = () => {
  const [state, setState] = useState({ loading: true });

  const load = async () => {
    setState({ loading: true });
    try {
      setState({ loading: false, ...(await invoke('traceIssue')) });
    } catch (e) {
      setState({ loading: false, error: e.message });
    }
  };
  useEffect(() => {
    load();
  }, []);

  if (state.loading) return <Spinner label="Tracing this work item" />;
  if (state.error) return <SectionMessage appearance="error"><Text>{state.error}</Text></SectionMessage>;
  if (state.needsSetup) {
    return (
      <SectionMessage appearance="information" title="TraceLine is not set up">
        <Text>Open the TraceLine page in this project's sidebar to connect your Confluence requirements.</Text>
      </SectionMessage>
    );
  }

  const { rows, gaps, orphan, evidence, issueKey } = state;
  const cell = rows.flatMap((r) => r.stories).find((c) => c.story.key === issueKey);

  return (
    <Stack space="space.200">
      {!rows.length && (
        <SectionMessage appearance={orphan ? 'warning' : 'information'} title="Not traced to a requirement">
          <Text>Add a label such as REQ-123 so auditors can see which requirement this work fulfils.</Text>
        </SectionMessage>
      )}

      {rows.map((r) => (
        <Inline key={r.requirement.id} space="space.100" alignBlock="center">
          <Text>Fulfils</Text>
          <MaybeLink href={r.requirement.url}>{`${r.requirement.id}: ${r.requirement.title}`}</MaybeLink>
          <StatusLozenge status={r.status} />
        </Inline>
      ))}

      {cell && (
        <Stack space="space.050">
          <Text><Strong>Verified by: </Strong>{cell.tests.length ? cell.tests.map(testText).join(', ') : 'no linked tests'}</Text>
          <Text><Strong>Released in: </Strong>{(cell.story.fixVersions || []).map((v) => v.name + (v.released ? ' ✓' : '')).join(', ') || '—'}</Text>
        </Stack>
      )}

      {evidence?.available && (
        <Box>
          <Heading as="h5">Teamwork Graph evidence</Heading>
          <Text>
            {evidence.pullRequests ?? '?'} pull request(s) · {evidence.deployments ?? '?'} deployment(s)
            {evidence.contributors?.length ? ` · requirement authored by ${evidence.contributors.join(', ')}` : ''}
          </Text>
        </Box>
      )}

      {gaps.length > 0 ? (
        <Stack space="space.100">
          <Heading as="h5">{`Gaps (${gaps.length})`}</Heading>
          {gaps.map((g, i) => (
            <Inline key={i} space="space.100" alignBlock="center">
              <SeverityLozenge severity={g.severity} />
              <Text>{g.detail}</Text>
            </Inline>
          ))}
        </Stack>
      ) : (
        rows.length > 0 && <SectionMessage appearance="success"><Text>Fully traced. Ready for audit.</Text></SectionMessage>
      )}
      <Button spacing="compact" onClick={load}>Refresh</Button>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <ErrorBoundary>
      <Panel />
    </ErrorBoundary>
  </React.StrictMode>
);
