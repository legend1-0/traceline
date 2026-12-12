import React from 'react';
import { Lozenge, Link, Text } from '@forge/react';

export const STATUS_LOZENGE = {
  complete: { appearance: 'success', text: 'Complete' },
  warning: { appearance: 'moved', text: 'Warning' },
  'at-risk': { appearance: 'moved', text: 'At risk' },
  broken: { appearance: 'removed', text: 'Broken' },
};

export const SEVERITY_LOZENGE = {
  critical: 'removed',
  high: 'moved',
  medium: 'default',
};

export const StatusLozenge = ({ status }) => {
  const s = STATUS_LOZENGE[status] || { appearance: 'default', text: status };
  return <Lozenge appearance={s.appearance} isBold>{s.text}</Lozenge>;
};

export const SeverityLozenge = ({ severity }) => (
  <Lozenge appearance={SEVERITY_LOZENGE[severity] || 'default'}>{severity}</Lozenge>
);

export const MaybeLink = ({ href, children }) =>
  href && href !== '#' && !href.startsWith('#') ? <Link href={href} openNewTab>{children}</Link> : <Text>{children}</Text>;

export const codeText = (hasCode) => (hasCode === true ? '✓ linked' : hasCode === false ? '✗ none' : '? unknown');

export const testText = (t) => `${t.key} ${t.result === 'passed' ? '✓' : t.result === 'failed' ? '✗' : '…'}`;
