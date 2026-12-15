import { Component, type ErrorInfo, type PropsWithChildren } from 'react';
import type { Logger } from '@da-hanh/shared';
import { translate } from '@/i18n';
import { useUiStore } from '@/ui/store';

export class ErrorBoundary extends Component<
  PropsWithChildren<{ log: Logger }>,
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: Error, _info: ErrorInfo): void {
    this.props.log('error', 'client.render_failed', { name: error.name });
  }
  override render() {
    return this.state.failed ? (
      <main role="alert">
        <p>{translate(useUiStore.getState().locale, 'error')}</p>
        <button onClick={() => window.location.reload()}>
          {translate(useUiStore.getState().locale, 'reload')}
        </button>
        <button
          onClick={() => {
            location.hash = '';
            location.reload();
          }}
        >
          {translate(useUiStore.getState().locale, 'returnStation')}
        </button>
      </main>
    ) : (
      this.props.children
    );
  }
}
