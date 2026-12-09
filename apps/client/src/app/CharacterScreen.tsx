import { useId, useState, type CSSProperties } from 'react';
import { useStore } from 'zustand';
import { characterCatalog as catalog, inventoryCatalog } from '@da-hanh/content';
import {
  availableSkillPoints,
  characterLevel,
  characterMastery,
  characterReduction,
  meetsCharacterRequirement,
  researchRank,
  respecQuote,
  skillUpgradeError,
} from '@da-hanh/game-core';
import type {
  CharacterAction,
  CharacterError,
  CharacterProfile,
  CharacterRequirement,
  CharacterRoleId,
  Locale,
} from '@da-hanh/shared';
import { ConfirmDialog, GameTabs } from '@da-hanh/ui';
import { localCharacters } from '@/runtime/CharacterProgression';
import { characterTranslate, type CharacterCopyKey } from '@/i18n/characters';
import { useUiStore } from '@/ui/store';
import './characters.css';

type CharacterTab = 'selection' | 'detail' | 'tree' | 'progression';
export function characterErrorCopy(error: CharacterError): CharacterCopyKey {
  return (
    {
      locked: 'lockedError',
      prerequisite: 'prerequisite',
      funds: 'funds',
      points: 'pointsError',
      max: 'maxError',
      invalid: 'invalid',
      phase: 'phase',
    } as const
  )[error];
}
function Meter({
  label,
  value,
  thresholds,
  maxLabel,
}: {
  label: string;
  value: number;
  thresholds: readonly number[];
  maxLabel: string;
}) {
  const current = thresholds.reduce((index, n, i) => (value >= n ? i : index), 0),
    start = thresholds[Math.max(0, current)]!,
    end = thresholds[current + 1];
  return (
    <div className="character-meter">
      <div>
        <span>{label}</span>
        <strong>{end === undefined ? maxLabel : `${value} / ${end} XP`}</strong>
      </div>
      <progress
        aria-label={label}
        value={end === undefined ? 1 : value - start}
        max={end === undefined ? 1 : end - start}
      />
    </div>
  );
}
export function CharacterPanel({
  profile: p,
  locale,
  onAction,
  editable = true,
  initialTab = 'selection',
}: {
  profile: CharacterProfile;
  locale: Locale;
  onAction(a: CharacterAction): void;
  editable?: boolean;
  initialTab?: CharacterTab;
}) {
  const [tab, setTab] = useState<CharacterTab>(initialTab),
    [preview, setPreview] = useState<CharacterRoleId>(p.selectedRole),
    [confirm, setConfirm] = useState(false);
  const panelId = useId();
  const t = (k: CharacterCopyKey) =>
      characterTranslate(locale, k).replace('{cap}', String(catalog.powerCap * 100)),
    text = (k: string) => catalog.strings[locale][k] ?? k;
  const percent = (value: number) =>
    (value * 100).toLocaleString(locale, { maximumFractionDigits: 2 });
  const role = catalog.roles.find((r) => r.id === preview)!;
  const selected = preview === p.selectedRole;
  const quote = respecQuote(catalog, p, role.id),
    points = availableSkillPoints(catalog, p);
  const req = (u: CharacterRequirement) =>
    `${t('level')} ${u.level} · ${t('rank')} ${u.researchRank} · ${t('mastery')} ${u.mastery}${u.achievement ? ` · ${text(catalog.achievements.find((a) => a.id === u.achievement)!.name)}` : ''}`;
  const select = (roleId: CharacterRoleId) => {
    setPreview(roleId);
    onAction({ type: 'selectRole', roleId });
  };
  return (
    <div className="character-system">
      <div className="character-summary" aria-label={t('progression')}>
        <div>
          <span>{t('level')}</span>
          <strong>{characterLevel(catalog, p).toString().padStart(2, '0')}</strong>
        </div>
        <div>
          <span>{t('rank')}</span>
          <strong>{text(catalog.researchRanks[researchRank(catalog, p)]!.name)}</strong>
        </div>
        <div>
          <span>{t('credits')}</span>
          <strong>{p.credits}</strong>
        </div>
        <div>
          <span>{t('points')}</span>
          <strong>{points}</strong>
        </div>
      </div>
      <GameTabs<CharacterTab>
        label={t('title')}
        tabs={(['selection', 'detail', 'tree', 'progression'] as const).map((id) => ({
          id,
          label: t(id),
        }))}
        value={tab}
        onChange={setTab}
        panelId={panelId}
      />
      {!editable && <p className="character-notice">{t('inMission')}</p>}
      <div role="tabpanel" id={panelId} aria-label={t(tab)} tabIndex={0}>
        {tab === 'selection' && (
          <>
            <p className="character-intro">{t('intro')}</p>
            <div className="character-roster">
              {catalog.roles.map((r, i) => (
                <article
                  key={r.id}
                  className={`character-file ${p.selectedRole === r.id ? 'is-selected' : ''}`}
                >
                  <div className="character-file-top">
                    <span>13 / 0{i + 1}</span>
                    <span>{p.selectedRole === r.id ? t('selected') : t('available')}</span>
                  </div>
                  <div
                    className="character-emblem"
                    style={
                      {
                        '--character-accent': r.cosmetics.find((c) => c.id === p.cosmetics[r.id])!
                          .color,
                      } as CSSProperties
                    }
                    aria-hidden="true"
                  >
                    <span>{['↗', 'ϟ', '◎', '▱'][i]}</span>
                    <small>DH — {r.id.toUpperCase()}</small>
                  </div>
                  <h3>{text(r.name)}</h3>
                  <p>{text(r.description)}</p>
                  <small>
                    {t('mastery')} {characterMastery(catalog, p, r.id)} · {p.mastery[r.id]} XP
                  </small>
                  <button
                    aria-label={`${t('select')} · ${text(r.name)}`}
                    aria-pressed={p.selectedRole === r.id}
                    disabled={!editable}
                    onClick={() => select(r.id)}
                  >
                    {p.selectedRole === r.id ? '✓ ' : '+ '}
                    {text(r.name)}
                  </button>
                  <button
                    onClick={() => {
                      setPreview(r.id);
                      setTab('detail');
                    }}
                  >
                    {t('view')}
                  </button>
                </article>
              ))}
            </div>
          </>
        )}
        {(tab === 'detail' || tab === 'tree') && (
          <>
            <div className="character-role-bar">
              <label>
                {t('detail')}
                <select
                  value={preview}
                  onChange={(e) => setPreview(e.target.value as CharacterRoleId)}
                >
                  {catalog.roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {text(r.name)}
                    </option>
                  ))}
                </select>
              </label>
              {!selected && (
                <button disabled={!editable} onClick={() => select(preview)}>
                  {t('select')}
                </button>
              )}
            </div>
            <h2>{text(role.name)}</h2>
            <p>{text(role.description)}</p>
          </>
        )}
        {tab === 'detail' && (
          <div className="character-detail-grid">
            <section className="character-card">
              <h3>{t('stats')}</h3>
              <dl>
                {(
                  [
                    ['battery', role.stats.batteryCapacity],
                    ['travel', role.stats.travelMultiplier],
                    ['researchTime', role.stats.researchMultiplier],
                    ['deposit', role.stats.depositMultiplier],
                  ] as const
                ).map(([key, value]) => (
                  <div key={key}>
                    <dt>{t(key)}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <h3>{t('unlock')}</h3>
              <p>{t('baseline')}</p>
            </section>
            <section className="character-card">
              <span className="character-kicker">{t('passive')}</span>
              <h3>{text(role.passive.name)}</h3>
              <p>{text(role.passive.description)}</p>
              <p>
                {percent(role.passive.reduction)}% · {t('current')}:{' '}
                {percent(characterReduction(catalog, p, role.passive.effect, role.id))}%
              </p>
              <span className="character-kicker">{t('active')}</span>
              <h3>{text(role.active.name)}</h3>
              <p>{text(role.active.description)}</p>
              <p>
                {t('cooldown')}:{' '}
                {(
                  role.active.cooldownSeconds *
                  (1 - characterReduction(catalog, p, 'cooldown', role.id))
                ).toFixed(1)}{' '}
                s · {t('duration')}: {role.active.durationSeconds} s
              </p>
            </section>
            <section className="character-card">
              <h3>{t('preferences')}</h3>
              <ul>
                {role.equipment.map((id) => (
                  <li key={id}>{inventoryCatalog.items.find((i) => i.id === id)!.name[locale]}</li>
                ))}
              </ul>
              <p className="character-muted">{t('preferencesNote')}</p>
            </section>
            <section className="character-card">
              <h3>{t('cosmetics')}</h3>
              <p className="character-muted">{t('cosmeticNote')}</p>
              {role.cosmetics.map((skin) => {
                const unlocked = meetsCharacterRequirement(catalog, p, role.id, skin.unlock);
                return (
                  <div className="character-cosmetic" key={skin.id}>
                    <span
                      className="character-swatch"
                      style={{ backgroundColor: skin.color }}
                      aria-hidden="true"
                    />
                    <div>
                      <strong>{text(skin.name)}</strong>
                      <small>{unlocked ? t('available') : req(skin.unlock)}</small>
                    </div>
                    <button
                      disabled={
                        !editable || !selected || !unlocked || p.cosmetics[role.id] === skin.id
                      }
                      onClick={() => onAction({ type: 'equipCosmetic', cosmeticId: skin.id })}
                    >
                      {p.cosmetics[role.id] === skin.id ? t('equipped') : t('equip')}
                    </button>
                  </div>
                );
              })}
            </section>
          </div>
        )}
        {tab === 'tree' && (
          <>
            <p>
              {t('cap')}: {catalog.powerCap * 100}% · {t('points')}: {points}
            </p>
            <div className="character-skill-tree">
              {role.skills.map((s) => {
                const rank = p.skills[s.id] ?? 0,
                  cost = s.costs[rank],
                  max = rank >= s.values.length;
                const error = skillUpgradeError(catalog, { ...p, selectedRole: role.id }, s.id);
                return (
                  <article
                    key={s.id}
                    className={`character-skill ${s.requires ? 'has-parent' : ''}`}
                  >
                    <small>
                      {s.requires
                        ? `${t('requires')}: ${text(role.skills.find((v) => v.id === s.requires)!.name)}`
                        : `01 / ${t('available')}`}
                    </small>
                    <h3>
                      {text(s.name)}{' '}
                      <span>
                        {rank}/{s.values.length}
                      </span>
                    </h3>
                    <p>{text(s.description)}</p>
                    <p>
                      {t('current')}: {percent(s.values[rank - 1] ?? 0)}%
                      {!max && ` → ${percent(s.values[rank]!)}%`}
                    </p>
                    <small>{req(s.unlock)}</small>
                    {cost && (
                      <p>
                        {t('cost')}: {cost.credits} {t('credits')} + {cost.points} {t('points')}
                      </p>
                    )}
                    <button
                      disabled={!editable || !selected || !!error}
                      onClick={() => onAction({ type: 'upgradeSkill', skillId: s.id })}
                    >
                      {max ? t('max') : t('upgrade')} · {text(s.name)}
                    </button>
                    {error && <small>{t(characterErrorCopy(error))}</small>}
                  </article>
                );
              })}
            </div>
            <div className="character-respec">
              <p>
                {quote.points
                  ? `${t('refund')}: ${quote.refund} · ${t('fee')}: ${quote.fee} · +${quote.points} ${t('points')}`
                  : t('empty')}
              </p>
              <button
                disabled={
                  !editable || !selected || !quote.points || p.credits + quote.refund < quote.fee
                }
                onClick={() => setConfirm(true)}
              >
                {t('respec')}
              </button>
            </div>
          </>
        )}
        {tab === 'progression' && (
          <>
            <div className="character-card">
              <h2>{t('xp')}</h2>
              <Meter
                label={t('nextLevel')}
                value={p.xp}
                thresholds={catalog.levelXp}
                maxLabel={t('maxLevel')}
              />
              <p>
                {t('research')}: {p.research} · {t('rank')}: {researchRank(catalog, p)}
              </p>
              <div className="character-mastery-grid">
                {catalog.roles.map((r) => (
                  <div key={r.id}>
                    <h3>
                      {text(r.name)} · {characterMastery(catalog, p, r.id)}
                    </h3>
                    <Meter
                      label={`${t('mastery')} · ${text(r.name)}`}
                      value={p.mastery[r.id]}
                      thresholds={catalog.masteryXp}
                      maxLabel={t('maxMastery')}
                    />
                  </div>
                ))}
              </div>
            </div>
            <section className="character-card">
              <h2>{t('achievements')}</h2>
              <div className="character-achievements">
                {catalog.achievements.map((a) => {
                  const earned = p.achievements.includes(a.id),
                    count =
                      a.metric === 'roleDiversity' ? p.counters.roles.length : p.counters[a.metric];
                  return (
                    <article key={a.id}>
                      <span>
                        {earned ? '✓' : '○'}{' '}
                        {earned ? t('earned') : `${Math.min(count, a.target)} / ${a.target}`}
                      </span>
                      <h3>{text(a.name)}</h3>
                      <p>{text(a.description)}</p>
                    </article>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </div>
      <p className="character-fairness">{t('fairness')}</p>
      <ConfirmDialog
        open={confirm}
        title={t('respec')}
        description={`${t('refund')}: ${quote.refund} · ${t('fee')}: ${quote.fee} · +${quote.points} ${t('points')}`}
        confirmLabel={t('confirmRespec')}
        cancelLabel={t('cancel')}
        onClose={() => setConfirm(false)}
        onConfirm={() => {
          onAction({ type: 'respec', roleId: role.id });
          setConfirm(false);
        }}
      />
    </div>
  );
}
export default function CharacterScreen({
  onExit,
  onMission,
  embedded = false,
}: {
  onExit(): void;
  onMission?(): void;
  embedded?: boolean;
}) {
  const locale = useUiStore((s) => s.locale),
    setLocale = useUiStore((s) => s.setLocale),
    v = useStore(localCharacters.store);
  const [save, setSave] = useState(''),
    [notice, setNotice] = useState<CharacterCopyKey | null>(null),
    [reset, setReset] = useState(false);
  const t = (k: CharacterCopyKey) => characterTranslate(locale, k);
  const exportSave = () => {
    const raw = localCharacters.export();
    setSave(raw);
    const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'da-hanh-solo-character.json';
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className={`character-page ${embedded ? 'is-embedded' : ''}`}>
      {!embedded && (
        <header>
          <div>
            <p className="character-kicker">{t('subtitle')}</p>
            <h1>{t('title')}</h1>
          </div>
          <label>
            {t('language')}
            <select
              value={locale}
              onChange={(e) => setLocale(e.target.value === 'en' ? 'en' : 'vi')}
            >
              <option value="vi">VI</option>
              <option value="en">EN</option>
            </select>
          </label>
          <button onClick={onExit}>{t('back')}</button>
        </header>
      )}
      <p className="character-muted">{t('soloScope')}</p>
      {v.corrupt && <p role="alert">{t('corrupt')}</p>}
      {v.unsaved && <p role="alert">{t('unsaved')}</p>}
      {v.error && <p role="status">{t(characterErrorCopy(v.error))}</p>}
      <CharacterPanel
        profile={v.profile}
        locale={locale}
        editable={!v.locked && !v.corrupt}
        onAction={(a) => localCharacters.command(a)}
      />
      {onMission && (
        <button className="character-deploy" disabled={v.corrupt || v.locked} onClick={onMission}>
          {t('mission')} →
        </button>
      )}
      <details className="character-card">
        <summary>{t('saveTools')}</summary>
        <label>
          {t('saveData')}
          <textarea
            value={save}
            onChange={(e) => setSave(e.target.value)}
            rows={6}
            spellCheck={false}
          />
        </label>
        <div className="character-save-actions">
          <button onClick={exportSave} disabled={v.corrupt}>
            {t('export')}
          </button>
          <button
            disabled={v.locked || !save.trim()}
            onClick={() => setNotice(localCharacters.import(save) ? 'imported' : 'importFailed')}
          >
            {t('import')}
          </button>
          <button disabled={v.locked} onClick={() => setReset(true)}>
            {t('reset')}
          </button>
        </div>
        {notice && <p role="status">{t(notice)}</p>}
      </details>
      <ConfirmDialog
        open={reset}
        title={t('reset')}
        description={t('confirmReset')}
        confirmLabel={t('confirmReset')}
        cancelLabel={t('cancel')}
        onClose={() => setReset(false)}
        onConfirm={() => {
          localCharacters.reset();
          setReset(false);
        }}
      />
    </div>
  );
}
