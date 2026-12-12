import React from 'react';
import { Lozenge, Link, Text, SectionMessage } from '@forge/react';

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

/** Shows render errors on screen instead of a blank page. */
export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    console.error('TraceLine render error', error, info?.componentStack);
  }
  render() {
    if (this.state.error) {
      return (
        <SectionMessage appearance="error" title={this.props.title || 'Something went wrong while drawing this view'}>
          <Text>{String(this.state.error?.message || this.state.error)}</Text>
        </SectionMessage>
      );
    }
    return this.props.children;
  }
}
