import { useState } from 'react';
import { inputActions, rebindKeys, type InputAction } from '../config/controls';
import { experienceTranslate } from '../i18n/experience';
import { translate } from '../i18n';
import { useUiStore } from './store';

export function KeyBindings({ actions = inputActions }: { actions?: readonly InputAction[] }) {
  const state = useUiStore();
  const [bindingError, setBindingError] = useState(false);
  const t = (key: Parameters<typeof translate>[1]) => translate(state.locale, key);
  return (
    <details>
      <summary>{experienceTranslate(state.locale, 'remap')}</summary>
      <p>{experienceTranslate(state.locale, 'remapHint')}</p>
      {actions.map((action) => (
        <label className="setting-row" key={action}>
          {t(`input${action}`)}
          <input
            aria-label={t(`input${action}`)}
            readOnly
            value={state.bindings[action].join(' / ')}
            onKeyDown={(event) => {
              if (event.code === 'Tab' || event.code === 'Escape') return;
              event.preventDefault();
              event.stopPropagation();
              const bindings = rebindKeys(state.bindings, action, event.code);
              setBindingError(!bindings);
              if (bindings) state.setPreferences({ bindings });
            }}
          />
        </label>
      ))}
      <p role="status">{bindingError ? t('engineBindingError') : t('engineBindingHint')}</p>
    </details>
  );
}
