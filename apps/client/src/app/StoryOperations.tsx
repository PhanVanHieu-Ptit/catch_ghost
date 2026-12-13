import { useEffect, useState } from 'react';
import { useStore } from 'zustand';
import { storyCatalog, missionCatalog } from '@da-hanh/content';
import type { CustomRoomRules, GameModeId, Locale } from '@da-hanh/shared';
import { gameModes, localStory } from '@/runtime/StoryController';
import { MissionController } from '@/runtime/MissionController';
import { storyTranslate, type StoryCopyKey } from '@/i18n/story';
import { useUiStore } from '@/ui/store';
import { MissionSessionView } from './MissionOperations';
import './missions.css';
import './story.css';
function StoryReader({ locale }: { locale: Locale }) {
  const view = useStore(localStory.store);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const t = (k: StoryCopyKey) => storyTranslate(locale, k);
  const text = (key: string) => storyCatalog.strings[locale][key] ?? key;
  const entries = localStory.progression.archive.entries(query, locale);
  const entry = localStory.progression.archive.entries().find((e) => e.id === selected);
  const current = localStory.progression.dialogue.current();
  return (
    <section className="mission-card story-archives" aria-label={t('archive')}>
      <h2>
        {t('archive')} · {view.save.unlockedEntries.length}/{storyCatalog.entries.length}
      </h2>
      <label>
        {t('search')}
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      {entries.length === 0 && <p>{t('empty')}</p>}
      <div className="story-records">
        {entries.map((e) => (
          <article key={e.id}>
            <small>
              {text(storyCatalog.chapters.find((c) => c.id === e.chapterId)!.name)} ·{' '}
              {t(e.channel === 'archive' ? 'archiveChannel' : e.channel)}
            </small>
            <h3>
              {text(e.title)}{' '}
              {!view.save.readEntries.includes(e.id) && <span>· {t('unread')}</span>}
            </h3>
            <button
              disabled={view.corrupt}
              onClick={() => {
                localStory.read(e.id);
                setSelected(e.id);
              }}
            >
              {t('read')}
            </button>
            {e.lines.length > 0 && (
              <button disabled={view.corrupt} onClick={() => localStory.openDialogue(e.id)}>
                {t('replay')}
              </button>
            )}
          </article>
        ))}
      </div>
      {entry && (
        <article className="story-reader" aria-label={text(entry.title)}>
          <h3>{text(entry.title)}</h3>
          {entry.channel !== 'dialogue' && <p>{text(entry.body)}</p>}
          {entry.lines.length > 0 && (
            <details>
              <summary>{t('transcript')}</summary>
              {entry.lines.map((l, i) => (
                <p key={i}>
                  <strong>{text(l.speaker)}:</strong> {text(l.text)}
                </p>
              ))}
            </details>
          )}
        </article>
      )}
      {current && (
        <article className="story-reader" aria-label={t('dialogue')}>
          <p aria-live="polite">
            <strong>{text(current.entry.lines[current.line]!.speaker)}:</strong>{' '}
            {text(current.entry.lines[current.line]!.text)}
          </p>
          <small>
            {current.line + 1}/{current.entry.lines.length}
          </small>
          <button onClick={() => localStory.next()}>{t('next')}</button>
          <button onClick={() => localStory.skip()}>{t('skip')}</button>
        </article>
      )}
    </section>
  );
}
function ActiveMission({ controller, locale }: { controller: MissionController; locale: Locale }) {
  const view = useStore(controller.store);
  const mode = view.snapshot?.gameMode?.definition;
  return (
    <>
      {mode && (
        <p>
          <strong>{storyCatalog.strings[locale][mode.name]}</strong> ·{' '}
          {storyCatalog.strings[locale][mode.description]}
        </p>
      )}
      {view.snapshot?.gameMode?.definition.gameplay.waveSeconds && (
        <p role="status">
          {storyTranslate(locale, 'wave')}: {view.snapshot.gameMode.waves}
        </p>
      )}
      {view.roomId && (
        <p>
          {storyTranslate(locale, 'room')}:{' '}
          <output aria-label={storyTranslate(locale, 'room')}>{view.roomId}</output>
        </p>
      )}
      <MissionSessionView
        view={view}
        locale={locale}
        send={controller.send.bind(controller)}
        catalog={controller.catalog}
      />
    </>
  );
}
export default function StoryOperations({
  serverUrl,
  onExit,
}: {
  serverUrl: string;
  onExit(): void;
}) {
  const locale = useUiStore((s) => s.locale),
    setLocale = useUiStore((s) => s.setLocale);
  const view = useStore(localStory.store);
  const t = (k: StoryCopyKey) => storyTranslate(locale, k);
  const text = (key: string) => storyCatalog.strings[locale][key] ?? key;
  const [modeId, setModeId] = useState<GameModeId>('story');
  const [storyMissionId, setStoryMissionId] = useState(
    () => localStory.progression.nextMission() ?? storyCatalog.chapters[0]!.missions[0]!.id,
  );
  const [transport, setTransport] = useState<'solo' | 'host'>('solo');
  const [room, setRoom] = useState('');
  const [custom, setCustom] = useState<CustomRoomRules>({
    missionId: 'exploration',
    deadlineSeconds: 600,
    hazards: true,
  });
  const [controller, setController] = useState<MissionController | null>(null);
  const [raw, setRaw] = useState(''),
    [invalid, setInvalid] = useState(false);
  const mode = gameModes.get(modeId);
  useEffect(() => () => controller?.dispose(), [controller]);
  const launch = (joinRoom?: string) => {
    const current = new MissionController({
      modeId,
      ...(modeId === 'story' ? { storyMissionId } : {}),
      ...(modeId === 'custom' ? { custom } : {}),
    });
    setController(current);
    if (transport === 'solo' && !joinRoom) current.startSolo();
    else void current.startOnline(serverUrl, joinRoom);
  };
  const stop = () => {
    controller?.dispose();
    setController(null);
    setStoryMissionId(
      localStory.progression.nextMission() ?? storyCatalog.chapters[0]!.missions[0]!.id,
    );
  };
  return (
    <main className="mission-operations story-operations">
      <header>
        <h1>{t('title')}</h1>
        <label>
          VI / EN
          <select
            aria-label="VI / EN"
            value={locale}
            onChange={(e) => setLocale(e.target.value === 'en' ? 'en' : 'vi')}
          >
            <option value="vi">VI</option>
            <option value="en">EN</option>
          </select>
        </label>
        <button onClick={onExit}>{t('back')}</button>
      </header>
      <p>{t('scope')}</p>
      <p>{t('resume')}</p>
      <p role="status">{t(view.corrupt ? 'corrupt' : view.unsaved ? 'unsaved' : 'saved')}</p>
      {view.unsaved && <button onClick={() => localStory.publish()}>{t('retry')}</button>}
      {!controller ? (
        <>
          <section className="mission-card">
            <h2>{t('modes')}</h2>
            <label>
              {t('modes')}
              <select
                value={modeId}
                onChange={(e) => {
                  setModeId(e.target.value as GameModeId);
                  setTransport('solo');
                }}
              >
                {gameModes.list().map((m) => (
                  <option key={m.id} value={m.id}>
                    {text(m.name)}
                  </option>
                ))}
              </select>
            </label>
            <p>{text(mode.description)}</p>
            {!mode.rewards.economy && <p>{t('noRewards')}</p>}
            {modeId !== 'story' && (
              <label>
                {t('transport')}
                <select
                  value={transport}
                  onChange={(e) => setTransport(e.target.value === 'host' ? 'host' : 'solo')}
                >
                  <option value="solo">{t('solo')}</option>
                  <option value="host">{t('host')}</option>
                </select>
              </label>
            )}
            {modeId === 'custom' && (
              <fieldset>
                <label>
                  {t('contract')}
                  <select
                    value={custom.missionId}
                    onChange={(e) =>
                      setCustom({
                        ...custom,
                        missionId: e.target.value as CustomRoomRules['missionId'],
                      })
                    }
                  >
                    {(['collection', 'research', 'exploration', 'stabilization'] as const).map(
                      (id) => (
                        <option key={id} value={id}>
                          {missionCatalog.missions.find((m) => m.id === id)!.name[locale]}
                        </option>
                      ),
                    )}
                  </select>
                </label>
                <label>
                  {t('deadline')}
                  <input
                    type="number"
                    min="120"
                    max="1800"
                    step="1"
                    value={custom.deadlineSeconds}
                    onChange={(e) =>
                      setCustom({ ...custom, deadlineSeconds: Number(e.target.value) })
                    }
                  />
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={custom.hazards}
                    onChange={(e) => setCustom({ ...custom, hazards: e.target.checked })}
                  />
                  {t('hazards')}
                </label>
              </fieldset>
            )}
            {modeId === 'story' && (
              <div>
                <h3>
                  {t('chapters')} · {view.save.completedMissions.length}/12
                </h3>
                <ol>
                  {storyCatalog.chapters.map((c) => (
                    <li key={c.id} className="story-chapter">
                      <strong>{text(c.name)}</strong> ·{' '}
                      {localStory.progression.completed(c.id)
                        ? t('complete')
                        : !localStory.progression.available(c)
                          ? t('locked')
                          : ''}
                      {localStory.progression.completed(c.id) && <p>{text(c.recap)}</p>}
                      <div>
                        {c.missions.map((m) => (
                          <button
                            key={m.id}
                            disabled={view.corrupt || !localStory.progression.canPlay(m.id)}
                            aria-pressed={m.id === storyMissionId}
                            onClick={() => setStoryMissionId(m.id)}
                          >
                            {text(m.name)} {view.save.completedMissions.includes(m.id) ? '✓' : ''}
                          </button>
                        ))}
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            )}
            <button
              disabled={
                (modeId === 'story' &&
                  (view.corrupt || !localStory.progression.canPlay(storyMissionId))) ||
                (modeId === 'custom' &&
                  (!Number.isInteger(custom.deadlineSeconds) ||
                    custom.deadlineSeconds < 120 ||
                    custom.deadlineSeconds > 1800))
              }
              onClick={() => launch()}
            >
              {t(modeId === 'story' ? 'continue' : 'launch')}
            </button>
            {modeId !== 'story' && (
              <div>
                <label>
                  {t('room')}
                  <input maxLength={100} value={room} onChange={(e) => setRoom(e.target.value)} />
                </label>
                <button disabled={!room.trim()} onClick={() => launch(room.trim())}>
                  {t('join')}
                </button>
              </div>
            )}
          </section>
          <details className="mission-card">
            <summary>{t('saveData')}</summary>
            <button onClick={() => setRaw(localStory.export())}>{t('export')}</button>
            <label>
              {t('saveData')}
              <textarea rows={6} value={raw} onChange={(e) => setRaw(e.target.value)} />
            </label>
            <button
              disabled={!raw.trim()}
              onClick={() => {
                const ok = localStory.import(raw);
                setInvalid(!ok);
                if (ok)
                  setStoryMissionId(
                    localStory.progression.nextMission() ??
                      storyCatalog.chapters[0]!.missions[0]!.id,
                  );
              }}
            >
              {t('import')}
            </button>
            {invalid && <p role="alert">{t('invalid')}</p>}
          </details>
        </>
      ) : (
        <>
          <button onClick={stop}>{t('stop')}</button>
          <ActiveMission controller={controller} locale={locale} />
        </>
      )}
      <StoryReader locale={locale} />
    </main>
  );
}
