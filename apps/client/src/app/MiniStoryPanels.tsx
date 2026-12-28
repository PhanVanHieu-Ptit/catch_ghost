import { useStore } from 'zustand';
import { GameModal } from '@da-hanh/ui';
import { mini2dStory } from '@da-hanh/content';
import { miniChapterUnlocked, miniStoryCanComplete, miniStoryFinale } from '@da-hanh/game-core';
import type { MiniResult, MiniStoryChapter, MiniStoryText, MiniStoryView } from '@da-hanh/shared';
import type { MiniStoryStore } from '../runtime/MiniStoryStore';
import { miniText, type MiniCopyKey } from '../i18n/mini2d';
import { useUiStore } from '../ui/store';
export function useStoryCopy() {
  const locale = useUiStore((s) => s.locale);
  return {
    text: (value: MiniStoryText) => value[locale],
    t: (key: MiniCopyKey, values: Record<string, string | number> = {}) =>
      miniText(locale, key, values),
  };
}
export function StoryShelf({ store }: { store: MiniStoryStore }) {
  const { progress, chapterId, select, storage } = useStore(store),
    { text, t } = useStoryCopy();
  return (
    <div className="mini-story-shelf">
      <details>
        <summary>
          {t('caseFiles')} · {progress.completed.length}/6
        </summary>
        <nav aria-label={t('caseFiles')} className="mini-story-cases">
          {mini2dStory.chapters.map((ch, i) => (
            <button
              key={ch.id}
              disabled={!miniChapterUnlocked(mini2dStory, progress, ch.id)}
              aria-pressed={chapterId === ch.id}
              onClick={() => select(ch.id)}
            >
              <span>{String(i + 1).padStart(2, '0')}</span>
              <strong>{text(ch.title)}</strong>
              <small>
                {progress.completed.includes(ch.id)
                  ? t('caseComplete')
                  : miniChapterUnlocked(mini2dStory, progress, ch.id)
                    ? t('caseAvailable')
                    : t('caseLocked')}
              </small>
            </button>
          ))}
        </nav>
      </details>
      {storage === 'session' && (
        <p role="status" className="mini-story-storage">
          {t('storySessionOnly')}
        </p>
      )}
    </div>
  );
}
export function StoryBriefing({ chapter }: { chapter: MiniStoryChapter }) {
  const { text, t } = useStoryCopy();
  return (
    <div className="mini-story-briefing">
      <p className="mini-story-task">{t('evidenceTarget', { relic: t(chapter.requiredRelic) })}</p>
      <p className="mini-story-task">{text(chapter.operation.objective)}</p>
      <p>{text(chapter.operation.transmission)}</p>
      <p className="mini-operation-risk">
        {t('missionRisk', { seconds: chapter.operation.escapeSeconds })}
      </p>
      <details>
        <summary>{t('briefing')}</summary>
        {chapter.briefing.map((line, i) => (
          <p key={i}>
            <strong>{text(mini2dStory.cast.find((c) => c.id === line.speaker)!.name)}: </strong>
            {text(line.text)}
          </p>
        ))}
      </details>
    </div>
  );
}
export function StoryJournal({
  store,
  view,
  open,
  onClose,
}: {
  store: MiniStoryStore;
  view?: MiniStoryView;
  open: boolean;
  onClose(): void;
}) {
  const { progress, storage } = useStore(store),
    { text, t } = useStoryCopy();
  const finale = mini2dStory.finales.find((f) => f.id === miniStoryFinale(mini2dStory, progress));
  const knownClues = new Set([...progress.clues, ...(view?.clues ?? [])]),
    knownRadio = new Set([...progress.radio, ...(view?.radio ?? [])]);
  return (
    <GameModal open={open} title={t('journal')} closeLabel={t('closeJournal')} onClose={onClose}>
      <div className="mini-story-journal">
        <p>
          {t('journalHint')} <strong>{knownClues.size}/18</strong>
        </p>
        {storage === 'session' && <p role="status">{t('storySessionOnly')}</p>}
        {finale && (
          <article className="mini-story-finale">
            <h3>{text(finale.title)}</h3>
            <p>{text(finale.text)}</p>
          </article>
        )}
        {mini2dStory.chapters
          .filter((ch) => miniChapterUnlocked(mini2dStory, progress, ch.id))
          .map((ch) => (
            <details key={ch.id} open={view?.chapterId === ch.id || undefined}>
              <summary>
                {text(ch.title)} · {ch.clues.filter((c) => knownClues.has(c.id)).length}/3
              </summary>
              {ch.briefing.map((line, i) => (
                <p key={i}>
                  <strong>
                    {text(mini2dStory.cast.find((c) => c.id === line.speaker)!.name)}:{' '}
                  </strong>
                  {text(line.text)}
                </p>
              ))}
              {ch.clues.map((clue) => (
                <article
                  key={clue.id}
                  data-testid={knownClues.has(clue.id) ? 'story-clue' : undefined}
                >
                  <h3>
                    {knownClues.has(clue.id)
                      ? text(clue.title)
                      : t('unknownClue', { relic: t(clue.relic) })}
                  </h3>
                  <p>{knownClues.has(clue.id) ? text(clue.text) : t('findClue')}</p>
                </article>
              ))}
              {ch.radio
                .filter((l) => knownRadio.has(l.id))
                .map((l) => (
                  <blockquote key={l.id}>
                    <strong>
                      {text(mini2dStory.cast.find((c) => c.id === l.speaker)!.name)}:{' '}
                    </strong>
                    {text(l.text)}
                  </blockquote>
                ))}
              {ch.choices
                .filter((c) => progress.choices[ch.id] === c.id)
                .map((c) => (
                  <p className="mini-story-consequence" key={c.id}>
                    {text(c.consequence)}
                  </p>
                ))}
            </details>
          ))}
        <details>
          <summary>{t('teamDossier')}</summary>
          <div className="mini-story-cast">
            {mini2dStory.cast.map((c) => (
              <p key={c.id}>
                <strong>{text(c.name)}</strong>
                <span>{text(c.role)}</span>
              </p>
            ))}
          </div>
        </details>
        <button className="mini-primary" onClick={onClose}>
          {t('closeJournal')}
        </button>
      </div>
    </GameModal>
  );
}
export function StoryHud({
  chapter,
  view,
  onJournal,
}: {
  chapter: MiniStoryChapter;
  view: MiniStoryView;
  onJournal(): void;
}) {
  const { text, t } = useStoryCopy();
  const clue = chapter.clues.find((c) => c.id === view.latest),
    radio = chapter.radio.find((r) => r.id === view.latest);
  return (
    <>
      <button className="mini-story-toggle" onClick={onJournal} aria-label={t('journal')}>
        {t('journal')} · <span data-testid="mini2d-clues">{view.clues.length}/3</span>
      </button>
      {view.latest && (
        <aside className="mini-story-radio" aria-live="polite" data-testid="mini2d-story-cue">
          <strong>
            {clue
              ? `${t('clueFound')} · ${text(clue.title)}`
              : radio
                ? text(mini2dStory.cast.find((c) => c.id === radio.speaker)!.name)
                : ''}
          </strong>
          {radio && <p>{text(radio.text)}</p>}
          {clue && <p>{t('clueInJournal')}</p>}
        </aside>
      )}
    </>
  );
}
export function StoryDebrief({
  store,
  chapter,
  result,
  onNext,
}: {
  store: MiniStoryStore;
  chapter: MiniStoryChapter;
  result: MiniResult;
  onNext(id: string): void;
}) {
  const { progress, decide, storage } = useStore(store),
    { text, t } = useStoryCopy();
  const eligible = miniStoryCanComplete(chapter, result),
    chosen = chapter.choices.find((c) => c.id === progress.choices[chapter.id]);
  const index = mini2dStory.chapters.findIndex((c) => c.id === chapter.id),
    next = mini2dStory.chapters[index + 1];
  const finaleId = eligible && chosen && !next ? miniStoryFinale(mini2dStory, progress) : null,
    finale = mini2dStory.finales.find((f) => f.id === finaleId);
  return (
    <section className="mini-story-debrief" aria-label={t('caseReport')}>
      <h2>{text(chapter.title)}</h2>
      <p>{text(eligible ? chapter.debrief : chapter.setback)}</p>
      {!eligible && <p>{t('caseTask', { relic: t(chapter.requiredRelic) })}</p>}
      {eligible && (
        <>
          <p>{t('chooseResponse')}</p>
          <div className="mini-story-choices">
            {chapter.choices.map((c) => (
              <button
                key={c.id}
                aria-pressed={chosen?.id === c.id}
                onClick={() => decide(chapter.id, c.id, result)}
              >
                {text(c.label)}
              </button>
            ))}
          </div>
        </>
      )}
      {eligible && chosen && (
        <p className="mini-story-consequence" data-testid="mini2d-decision">
          {text(chosen.consequence)}
        </p>
      )}
      {finale && (
        <article className="mini-story-finale" data-testid="mini2d-finale" data-ending={finale.id}>
          <h2>{text(finale.title)}</h2>
          <p>{text(finale.text)}</p>
          {finale.id === 'waiting' && <p>{t('completeArchive')}</p>}
        </article>
      )}
      {eligible && chosen && next && (
        <button className="mini-primary" onClick={() => onNext(next.id)}>
          {t('nextCase')} · {text(next.title)}
        </button>
      )}
      {storage === 'session' && <p role="status">{t('storySessionOnly')}</p>}
    </section>
  );
}
