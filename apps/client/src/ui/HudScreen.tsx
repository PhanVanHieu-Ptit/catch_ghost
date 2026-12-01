import {
  EquipmentSlot,
  GameButton,
  GamePanel,
  GameProgressBar,
  Icon,
  StatusIndicator,
} from '@da-hanh/ui';
import { translate } from '@/i18n';
import { useUiStore } from './store';
import { equipment, sampleHud } from './catalog';
import { StationScene } from './StationScene';
export default function HudScreen({ onPause }: { onPause(): void }) {
  const { locale, captions, equipment: selected, selectEquipment, navigate } = useUiStore();
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  return (
    <div className="hud-screen">
      <div className="hud-scene">
        <StationScene variant="field" />
      </div>
      <div className="hud-top">
        <div>
          <p className="dh-eyebrow">{t('snapshot')}</p>
          <h1>{t('missionShort')}</h1>
        </div>
        <GameButton onClick={onPause} aria-label={t('pause')}>
          <Icon name="pause" />
          <span>{t('pause')}</span>
        </GameButton>
      </div>
      <div className="hud-center">
        <GamePanel title={t('notebook')}>
          <ul className="objective-list">
            <li>{t('hudObjective1')}</li>
            <li>{t('hudObjective2')}</li>
            <li>{t('hudObjective3')}</li>
          </ul>
        </GamePanel>
        <div className="hud-meter">
          <p className="dh-eyebrow">{t('timer')}</p>
          <strong>{sampleHud.time}</strong>
          <GameProgressBar label={t('anomaly')} value={sampleHud.anomaly} tone="violet" />
          <StatusIndicator tone="violet">{t('anomalyState')}</StatusIndicator>
        </div>
      </div>
      <div className="hud-reticle" aria-hidden="true">
        ＋
      </div>
      <div className="hud-bottom">
        {captions && (
          <p className="hud-caption">
            <Icon name="sound" />
            {t('caption')}
          </p>
        )}
        <div className="hud-vitals">
          <GameProgressBar label={t('health')} value={sampleHud.health} />
          <GameProgressBar label={t('battery')} value={sampleHud.battery} tone="amber" />
        </div>
        <div className="equipment-slots">
          {equipment.slice(0, 3).map((item, index) => (
            <EquipmentSlot
              key={item.id}
              index={index + 1}
              label={t(item.name)}
              active={selected === index}
              onSelect={() => selectEquipment(index)}
            >
              <Icon name={item.icon} size={26} />
            </EquipmentSlot>
          ))}
        </div>
        <GameButton variant="ghost" onClick={() => navigate('inventory')}>
          <Icon name="bag" />
          {t('inspect')}
        </GameButton>
      </div>
      <p className="hud-disclaimer">{t('hudNotice')}</p>
    </div>
  );
}
