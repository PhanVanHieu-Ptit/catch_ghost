import { useEffect, useRef } from 'react';
import type { Logger } from '@da-hanh/shared';
import { StatusPanel } from '@da-hanh/ui';
import { checkServerHealth } from '@/networking/health';
import { translate } from '@/i18n';
import { useUiStore } from '@/ui/store';

export function App({ serverUrl, log }: { serverUrl: string; log: Logger }) {
  const locale = useUiStore((state) => state.locale);
  const connection = useUiStore((state) => state.connection);
  const pending = useRef<AbortController | null>(null);
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  useEffect(
    () => () => {
      pending.current?.abort();
      pending.current = null;
    },
    [],
  );

  const check = async () => {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    useUiStore.getState().setConnection('checking');
    const timeout = window.setTimeout(() => controller.abort(), 5000);
    try {
      await checkServerHealth(serverUrl, controller.signal);
      if (pending.current === controller) useUiStore.getState().setConnection('online');
    } catch {
      if (pending.current === controller) {
        useUiStore.getState().setConnection('offline');
        log('warn', 'client.health_check_failed');
      }
    } finally {
      window.clearTimeout(timeout);
      if (pending.current === controller) pending.current = null;
    }
  };

  return (
    <main>
      <header>
        <p>{t('subtitle')}</p>
        <h1>{t('title')}</h1>
      </header>
      <label>
        {t('language')}{' '}
        <select
          value={locale}
          onChange={(event) =>
            useUiStore.getState().setLocale(event.target.value === 'en' ? 'en' : 'vi')
          }
        >
          <option value="vi">Tiếng Việt</option>
          <option value="en">English</option>
        </select>
      </label>
      <StatusPanel title={t('foundation')}>
        <p>{t('description')}</p>
      </StatusPanel>
      <StatusPanel title={t('server')}>
        <p role="status" aria-live="polite">
          {t(connection)}
        </p>
        <button
          type="button"
          disabled={connection === 'checking'}
          onClick={() => {
            void check();
          }}
        >
          {t('check')}
        </button>
      </StatusPanel>
    </main>
  );
}
