import { useState } from 'react';
import { ConfirmDialog, GameButton, GameModal } from '@da-hanh/ui';
import { SettingsScreen } from '@/ui/SettingsScreen';
import { useUiStore } from '@/ui/store';
import { translate } from '@/i18n';
import { checkServerHealth } from '@/networking/health';
import { useMenuInput } from '@/ui/useMenuInput';
/** Preferences never pause or recreate the mission authority. Focus stays inside the dialog. */
export function SessionSettings({ serverUrl }: { serverUrl?: string }) {
  const [open, setOpen] = useState(false);
  const [reset, setReset] = useState(false);
  const state = useUiStore();
  const t = (k: Parameters<typeof translate>[1]) => translate(state.locale, k);
  useMenuInput(() => {
    setOpen(false);
    setReset(false);
  }, open || reset);
  const check = async () => {
    if (!serverUrl) {
      state.setConnection('offline');
      return;
    }
    state.setConnection('checking');
    try {
      await checkServerHealth(serverUrl, AbortSignal.timeout(5000));
      state.setConnection('online');
    } catch {
      state.setConnection('offline');
    }
  };
  return (
    <>
      <GameButton onClick={() => setOpen(true)}>{t('settings')}</GameButton>
      <GameModal
        open={open && !reset}
        title={t('settings')}
        closeLabel={t('close')}
        onClose={() => setOpen(false)}
      >
        <SettingsScreen
          showDiagnostics={!!serverUrl}
          onReset={() => setReset(true)}
          onCheck={() => {
            void check();
          }}
        />
      </GameModal>
      <ConfirmDialog
        open={reset}
        title={t('reset')}
        description={t('resetDesc')}
        confirmLabel={t('reset')}
        cancelLabel={t('cancel')}
        onConfirm={() => {
          state.resetPreferences();
          setReset(false);
        }}
        onClose={() => setReset(false)}
      />
    </>
  );
}
