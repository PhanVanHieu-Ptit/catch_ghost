import { useEffect, useState } from 'react';
import { useStore } from 'zustand';
import { economyCatalog } from '@da-hanh/content';
import type { EconomyAction, EconomyOffer, ResourceAmounts } from '@da-hanh/shared';
import { resourceIds } from '@da-hanh/shared';
import { localEconomy, OnlineEconomyController } from '../runtime/EconomyController';
import { useUiStore } from '../ui/store';
import { economyTranslate, type EconomyCopyKey } from '../i18n/economy';
import './economy.css';
import { safetyTranslate } from '@/i18n/safety';

export default function EconomyScreen({
  onExit,
  serverUrl,
}: {
  onExit(): void;
  serverUrl: string;
}) {
  const locale = useUiStore((s) => s.locale),
    setLocale = useUiStore((s) => s.setLocale);
  const t = (k: EconomyCopyKey) => economyTranslate(locale, k);
  const text = (k: string) => economyCatalog.strings[locale][k] ?? k;
  const local = useStore(localEconomy.store);
  const [online] = useState(() => new OnlineEconomyController());
  const remote = useStore(online.store);
  const [mode, setMode] = useState<'solo' | 'online'>('solo');
  const [tab, setTab] = useState<'shop' | 'crafting' | 'collection'>('shop');
  const [quantity, setQuantity] = useState(1),
    [raw, setRaw] = useState('');
  const [busy, setBusy] = useState(false);
  const [deletion, setDeletion] = useState('');
  const safety = (key: Parameters<typeof safetyTranslate>[1]) => safetyTranslate(locale, key);
  useEffect(() => {
    online.activate();
    void localEconomy.load();
    return () => online.dispose();
  }, [online]);
  const save = mode === 'solo' ? (local.error === 'corrupt' ? null : local.save) : remote.save;
  const error = mode === 'solo' ? local.error : remote.error;
  const disabled =
    busy ||
    (mode === 'solo'
      ? local.status === 'loading' || local.error === 'corrupt' || local.locked
      : !remote.connected || remote.pending);
  const send = async (a: EconomyAction) => {
    if (mode === 'online') {
      online.command(a);
      return;
    }
    setBusy(true);
    await localEconomy.command(a);
    setBusy(false);
  };
  const costLabel = (cost: ResourceAmounts, n = 1) =>
    resourceIds
      .filter((k) => cost[k])
      .map((k) => `${t(k)} ${cost[k] * n}`)
      .join(' · ');
  const canAfford = (cost: ResourceAmounts, n = 1) =>
    !!save && resourceIds.every((k) => save.economy.wallet[k] >= cost[k] * n);
  const itemName = (id: string) =>
    id === 'field-cell' ? t('cell') : id === 'archive-plaque' ? t('plaque') : id;
  const offer = (o: EconomyOffer, type: 'buy' | 'craft') => {
    const enough =
      canAfford(o.cost, quantity) &&
      Object.entries(o.ingredients).every(
        ([id, n]) => (save?.economy.stock[id] ?? 0) >= n * quantity,
      );
    return (
      <article className="economy-card" key={o.id}>
        <h3>{text(o.name)}</h3>
        <p className="economy-price">{costLabel(o.cost, quantity)}</p>
        {Object.keys(o.ingredients).length > 0 && (
          <p>
            {t('ingredients')}:{' '}
            {Object.entries(o.ingredients)
              .map(([id, n]) => `${itemName(id)} × ${n * quantity}`)
              .join(' · ')}
          </p>
        )}
        <p>
          → {o.output === 'materials' ? t('materials') : itemName(o.output)} ×{' '}
          {o.quantity * quantity}
        </p>
        <button
          disabled={
            disabled || !enough || !Number.isInteger(quantity) || quantity < 1 || quantity > 99
          }
          onClick={() => void send({ type, id: o.id, quantity })}
        >
          {t(type === 'buy' ? 'buy' : 'craft')}
        </button>
        {!enough && <small>{t('funds')}</small>}
      </article>
    );
  };
  return (
    <main className="economy-screen">
      <header>
        <div>
          <p className="dh-eyebrow">TRẠM 13 / SUPPLY</p>
          <h1>{t('title')}</h1>
        </div>
        <div className="economy-actions">
          <select
            aria-label="Language"
            value={locale}
            onChange={(e) => setLocale(e.target.value as 'vi' | 'en')}
          >
            <option value="vi">Tiếng Việt</option>
            <option value="en">English</option>
          </select>
          <button onClick={onExit}>{t('back')}</button>
        </div>
      </header>
      <p>{t('policy')}</p>
      <p className="muted">{t('scope')}</p>
      <div className="economy-actions" aria-label={t('title')}>
        <button aria-pressed={mode === 'solo'} onClick={() => setMode('solo')}>
          {t('solo')}
        </button>
        <button aria-pressed={mode === 'online'} onClick={() => setMode('online')}>
          {t('online')}
        </button>
      </div>
      {mode === 'online' && (
        <section>
          <p>{t('onlineInfo')}</p>
          <button
            disabled={remote.pending}
            onClick={() => (remote.connected ? online.refresh() : void online.connect(serverUrl))}
          >
            {t(remote.connected ? 'refresh' : 'connect')}
          </button>
        </section>
      )}
      <p role="status" aria-live="polite">
        {busy || (remote.pending && mode === 'online')
          ? t('pending')
          : mode === 'solo'
            ? t(local.status === 'error' ? 'storage' : local.status)
            : remote.connected
              ? t('connected')
              : ''}
      </p>
      {error && (
        <p role="alert">
          {t(error)}{' '}
          <button onClick={() => (mode === 'solo' ? void localEconomy.load() : online.retry())}>
            {t('retry')}
          </button>
        </p>
      )}
      {save && (
        <>
          <dl className="economy-wallet">
            {resourceIds.map((id) => (
              <div key={id}>
                <dt>{t(id)}</dt>
                <dd data-testid={`balance-${id}`}>
                  {save.economy.wallet[id].toLocaleString(locale)}
                </dd>
              </div>
            ))}
          </dl>
          <nav className="economy-actions" aria-label={t('title')}>
            {(['shop', 'crafting', 'collection'] as const).map((id) => (
              <button
                key={id}
                aria-current={tab === id ? 'page' : undefined}
                onClick={() => setTab(id)}
              >
                {t(id)}
              </button>
            ))}
          </nav>
          {tab !== 'collection' && (
            <label className="economy-quantity">
              {t('quantity')}
              <input
                type="number"
                min="1"
                max="99"
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
              />
            </label>
          )}
          {tab === 'shop' && (
            <section aria-label={t('shop')} className="economy-grid">
              {economyCatalog.shop.map((o) => offer(o, 'buy'))}
            </section>
          )}
          {tab === 'crafting' && (
            <section aria-label={t('crafting')} className="economy-grid">
              {economyCatalog.recipes.map((o) => offer(o, 'craft'))}
            </section>
          )}
          {tab === 'collection' && (
            <section aria-label={t('collection')}>
              <div
                className={`economy-cabinet light-${save.economy.upgrades['archive-light'] ?? 0}`}
              >
                <span aria-hidden="true">
                  {save.economy.display ? (
                    <svg
                      viewBox="0 0 100 100"
                      width="100"
                      height="100"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      {save.economy.display === 'bell' ? (
                        <>
                          <path d="M30 67V43a20 20 0 0 1 40 0v24l9 9H21z" />
                          <path d="M43 83h14M46 17h8M50 17v6" />
                          <circle cx="50" cy="54" r="5" />
                        </>
                      ) : (
                        <>
                          <path d="m20 35 30-17 30 17v36L50 88 20 71zM20 35l30 18 30-18M50 53v35" />
                          <path d="m35 27 30 18v15" />
                        </>
                      )}
                    </svg>
                  ) : (
                    '—'
                  )}
                </span>
                <h2>
                  {text(
                    economyCatalog.collections.find((c) => c.id === save.economy.display)?.name ??
                      '',
                  ) || t('empty')}
                </h2>
                {!!save.economy.stock['archive-plaque'] && (
                  <p className="dh-eyebrow">{t('plaque')} / 13</p>
                )}
              </div>
              <p>
                {t('count')}: {save.economy.collections.length}/{economyCatalog.collections.length}
              </p>
              <div className="economy-grid">
                {economyCatalog.collections.map((c) => (
                  <article className="economy-card" key={c.id}>
                    <h3>{text(c.name)}</h3>
                    <p>{t(save.economy.collections.includes(c.id) ? 'owned' : 'missing')}</p>
                    <button
                      disabled={disabled || !save.economy.collections.includes(c.id)}
                      onClick={() =>
                        void send({
                          type: 'display',
                          id: save.economy.display === c.id ? null : c.id,
                        })
                      }
                    >
                      {t(save.economy.display === c.id ? 'remove' : 'display')}
                    </button>
                  </article>
                ))}
              </div>
              <h2>{t('upgrades')}</h2>
              <div className="economy-grid">
                {economyCatalog.upgrades.map((u) => {
                  const level = save.economy.upgrades[u.id] ?? 0,
                    cost = u.costs[level];
                  return (
                    <article className="economy-card" key={u.id}>
                      <h3>{text(u.name)}</h3>
                      <p>
                        {t('level')} {level}/{u.costs.length}
                      </p>
                      <p>{cost ? costLabel(cost) : t('max')}</p>
                      <button
                        disabled={disabled || !cost || !canAfford(cost)}
                        onClick={() => void send({ type: 'upgrade', id: u.id })}
                      >
                        {t('upgrade')}
                      </button>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
          <section className="economy-card" aria-label={t('stock')}>
            <h2>{t('stock')}</h2>
            {Object.entries(save.economy.stock)
              .filter(([, n]) => n > 0)
              .map(([id, n]) => (
                <p key={id}>
                  {itemName(id)} × <span data-testid={`stock-${id}`}>{n}</span>
                </p>
              ))}
            {!Object.values(save.economy.stock).some((n) => n > 0) && <p>{t('emptyStock')}</p>}
            <small>
              {t('transactions')}: {save.economy.ledger.length}
            </small>
          </section>
        </>
      )}
      {mode === 'online' && (
        <section className="economy-card" aria-label={safety('deleteAccount')}>
          <h2>{safety('deleteAccount')}</h2>
          <p>{safety('accountRetention')}</p>
          <p>{safety('deleteHint')}</p>
          <label>
            {safety('confirmation')}
            <input
              autoComplete="off"
              value={deletion}
              onChange={(e) => setDeletion(e.target.value)}
            />
          </label>
          <button
            disabled={!remote.connected || remote.pending || deletion !== 'DELETE'}
            onClick={() => online.deleteAccount(deletion)}
          >
            {safety('deleteAccount')}
          </button>
          {remote.deleted && <p role="status">{safety('deleted')}</p>}
        </section>
      )}
      {mode === 'solo' && (
        <details className="economy-card">
          <summary>{t('backup')}</summary>
          <label>
            {t('json')}
            <textarea rows={10} value={raw} onChange={(e) => setRaw(e.target.value)} />
          </label>
          <button onClick={() => void localEconomy.exportSaves().then(setRaw)}>
            {t('export')}
          </button>
          <p>{t('restore')}</p>
          <button
            disabled={busy || local.locked || local.status === 'loading'}
            onClick={() => void localEconomy.restore(raw)}
          >
            {t('import')}
          </button>
        </details>
      )}
    </main>
  );
}
