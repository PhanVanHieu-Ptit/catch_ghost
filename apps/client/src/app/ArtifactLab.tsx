import { useState } from 'react';
import { ArtifactRandom, LootTable } from '@da-hanh/game-core';
import { GameButton } from '@da-hanh/ui';
import { artifactRegistry, readArtifactCodex } from '../runtime/ArtifactSession';
import { useUiStore } from '../ui/store';
import { translate } from '../i18n';
import PrototypeGame from './PrototypeGame';
import './artifacts.css';

export default function ArtifactLab({ onExit }: { onExit(): void }) {
  const locale = useUiStore((s) => s.locale),
    t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  const [selected, setSelected] = useState(artifactRegistry.all()[0]!.id);
  const [playing, setPlaying] = useState(false);
  const [codex, setCodex] = useState(() => readArtifactCodex().entries());
  const [roll, setRoll] = useState(0);
  const d = artifactRegistry.require(selected);
  if (playing)
    return (
      <PrototypeGame
        artifactId={selected}
        onExit={() => {
          setPlaying(false);
          setCodex(readArtifactCodex().entries());
        }}
      />
    );
  return (
    <main className="artifact-lab">
      <header>
        <div>
          <p className="dh-eyebrow">
            {t('station')} 13 / {t('artifactCodex')}
          </p>
          <h1>{t('artifactTitle')}</h1>
          <p>{t('artifactIntro')}</p>
        </div>
        <GameButton onClick={onExit}>{t('returnStation')}</GameButton>
      </header>
      <section className="artifact-preflight">
        <label>
          {t('artifactSelect')}
          <select value={selected} onChange={(e) => setSelected(e.target.value)}>
            {artifactRegistry.all().map((a) => (
              <option key={a.id} value={a.id}>
                {artifactRegistry.text(a.name, locale)} · {t(`artifactRarity${a.rarity}`)}
              </option>
            ))}
          </select>
        </label>
        <h2>{artifactRegistry.text(d.name, locale)}</h2>
        <p>{artifactRegistry.text(d.description, locale)}</p>
        <p>
          {t('artifactValue')}: {d.value} · {t('artifactWeight')}: {d.weight} kg
        </p>
        <p>{d.behaviors.map((b) => t(`artifactBehavior${b.type}`)).join(' · ')}</p>
        <div className="dh-actions">
          <GameButton variant="primary" onClick={() => setPlaying(true)}>
            {t('artifactStart')}
          </GameButton>
          <GameButton
            onClick={() => {
              const result = new LootTable(artifactRegistry).roll(
                {
                  location: 'sandbox',
                  area: 'any',
                  anomaly: 0,
                  players: 1,
                  maxSize: [1, 1, 1],
                  maxWeight: 28,
                },
                new Map(),
                new ArtifactRandom(`lab-roll-${roll}`),
              );
              setRoll(roll + 1);
              if (result) setSelected(result.id);
            }}
          >
            {t('artifactRoll')}
          </GameButton>
        </div>
        <p>{t('artifactScope')}</p>
      </section>
      <section aria-label={t('artifactCodex')}>
        <h2>
          {t('artifactCodex')} · {codex.length} / {artifactRegistry.all().length}
        </h2>
        <p>{t('artifactSaved')}</p>
        <div className="artifact-grid">
          {artifactRegistry.all().map((a) => {
            const entry = codex.find((e) => e.definitionId === a.id);
            return (
              <article key={a.id} data-testid={`codex-${a.id}`}>
                <span>{t(`artifactRarity${a.rarity}`)}</span>
                <h3>{entry ? artifactRegistry.text(a.name, locale) : t('artifactUnknown')}</h3>
                {entry && <p>{artifactRegistry.text(a.description, locale)}</p>}
                <p>
                  {t('artifactExtracted')}: {entry?.extractedCount ?? 0}
                </p>
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
}
