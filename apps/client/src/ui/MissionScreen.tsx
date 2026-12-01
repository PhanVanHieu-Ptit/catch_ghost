import { useState } from 'react';
import { GameButton, GamePanel, Icon, ItemCard, StatusIndicator } from '@da-hanh/ui';
import { translate } from '@/i18n';
import { useUiStore } from './store';
import { StationScene } from './StationScene';
export function MissionScreen({ onSelect }: { onSelect(): void }) {
  const { locale, mission, selectMission, navigate } = useUiStore();
  const [selected, setSelected] = useState(mission);
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  return (
    <div className="mission-layout">
      <div className="stack">
        <ItemCard
          title={t('missionName')}
          description={t('missionDesc')}
          meta={t('missionCode')}
          icon="mission"
          selected={selected === 'recovery'}
          onSelect={() => setSelected('recovery')}
        />
        <ItemCard
          title={t('tutorial')}
          description={t('tutorialDesc')}
          icon="eye"
          selected={selected === 'orientation'}
          onSelect={() => setSelected('orientation')}
        />
        <GamePanel title={t('archive')}>
          <StatusIndicator tone="violet">{t('future')}</StatusIndicator>
          <p className="muted future-copy">{t('archiveDesc')}</p>
        </GamePanel>
      </div>
      <GamePanel className="mission-brief">
        <div className="mission-image">
          <StationScene variant="field" />
          <span className="scene-label">{t('missionCode')}</span>
        </div>
        <p className="dh-eyebrow">{t('briefing')}</p>
        <h2>{selected === 'recovery' ? t('missionName') : t('tutorial')}</h2>
        <p className="muted">{selected === 'recovery' ? t('missionDesc') : t('tutorialDesc')}</p>
        <div className="mission-divider" />
        <h3>{t('objectives')}</h3>
        <ul className="objective-list">
          <li>{t('objective1')}</li>
          <li>{t('objective2')}</li>
          <li>{t('objective3')}</li>
        </ul>
        <div className="dh-actions">
          <GameButton
            variant="primary"
            onClick={() => {
              selectMission(selected);
              onSelect();
              navigate('lobby');
            }}
          >
            {t('selectMission')}
            <Icon name="arrow" />
          </GameButton>
        </div>
      </GamePanel>
    </div>
  );
}
