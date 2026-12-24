import { AudioRoot } from '@/app/AudioRoot';
import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { createLogger, toError } from '@da-hanh/shared';
import { VisualPreferences } from '@/app/VisualPreferences';
import { ErrorBoundary } from '@/app/ErrorBoundary';
import { parseClientEnv } from '@/config/env';
import { translate } from '@/i18n';
import '@/ui/tokens.css';
import '@/app/experience.css';

const App =
  import.meta.env.MODE === 'lite'
    ? lazy(() => import('./app/LiteApp'))
    : lazy(() => import('./app/App').then(({ App }) => ({ default: App })));

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Missing application root');
try {
  const env = parseClientEnv(import.meta.env);
  const log = createLogger('client', env.VITE_LOG_LEVEL, (record) => {
    console[record.level](JSON.stringify({ time: new Date().toISOString(), ...record }));
  });
  const onError = () => log('error', 'client.uncaught_error');
  const onRejection = () => log('error', 'client.unhandled_rejection');
  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);
  const root = createRoot(rootElement);
  root.render(
    <StrictMode>
      <ErrorBoundary log={log} solo={import.meta.env.MODE === 'lite'}>
        <Suspense fallback={<p role="status">{translate('vi', 'loading')}</p>}>
          <VisualPreferences>
            <AudioRoot>
              <App serverUrl={env.VITE_SERVER_URL} log={log} />
            </AudioRoot>
          </VisualPreferences>
        </Suspense>
      </ErrorBoundary>
    </StrictMode>,
  );
  if (import.meta.hot)
    import.meta.hot.dispose(() => {
      root.unmount();
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    });
} catch (error) {
  console.error(JSON.stringify({ event: 'client.bootstrap_failed', name: toError(error).name }));
  rootElement.setAttribute('role', 'alert');
  rootElement.textContent = translate('vi', 'error');
}
