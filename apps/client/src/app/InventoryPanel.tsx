import { useEffect, useRef, useState, type PointerEvent, type DragEvent } from 'react';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import {
  equipmentSlots,
  type InventoryDestination,
  type InventoryItem,
  type InventoryAction,
} from '@da-hanh/shared';
import { inventoryCapacity, inventoryWeight } from '@da-hanh/game-core';
import { inventoryCatalog } from '@da-hanh/content';
import { InventoryController } from '@/runtime/InventoryController';
import { inventoryTranslate, type InventoryKey } from '@/i18n/inventory';
import { useUiStore } from '@/ui/store';
import { AudioManager } from '@/rendering/AudioManager';
import './inventory.css';

type DropTarget = InventoryDestination | { kind: 'quick'; index: number };
const owns = (item: InventoryItem, id: string) =>
  item.location.kind !== 'world' && item.location.actorId === id;
const definition = (item: InventoryItem) =>
  inventoryCatalog.items.find((d) => d.id === item.definitionId)!;
const symbols = {
  light: '◉',
  scan: '⌁',
  image: '▣',
  bearing: '◇',
  sound: '≋',
  anchor: '⊥',
  drone: '✣',
  bag: '▤',
  cell: '▥',
};

function InventorySession({ controller }: { controller: InventoryController }) {
  const view = useStore(controller.store);
  const locale = useUiStore((s) => s.locale);
  const [volume, setVolume] = useState(0.25);
  const t = (key: InventoryKey) => inventoryTranslate(locale, key);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [targetId, setTargetId] = useState('');
  const [recipient, setRecipient] = useState('');
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ id: string; x: number; y: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const container = useRef<HTMLDivElement>(null);
  const audio = useRef<AudioManager | null>(null);
  const lastSound = useRef(0);
  useEffect(() => {
    const manager = new AudioManager();
    audio.current = manager;
    return () => {
      manager.dispose();
      audio.current = null;
    };
  }, []);
  useEffect(() => {
    audio.current?.setVolume(volume);
  }, [volume]);
  useEffect(() => {
    const effects = view.snapshot?.effects ?? [];
    for (const e of effects)
      if (e.sequence > lastSound.current) {
        if (e.kind === 'sound') audio.current?.cue('use');
        lastSound.current = e.sequence;
      }
  }, [view.snapshot]);
  const snapshot = view.snapshot;
  if (!snapshot) return <p role="status">{t(view.status === 'error' ? 'error' : 'connecting')}</p>;
  const actor = snapshot.actors.find((a) => a.id === view.actorId);
  const selected = snapshot.items.find((i) => i.id === selectedId);
  const d = selected ? definition(selected) : null;
  const recipients = snapshot.actors.filter((a) => a.id !== view.actorId);
  const recipientId = recipients.some((a) => a.id === recipient) ? recipient : recipients[0]?.id;
  const canAct = view.status === 'active' && !view.pending;
  const select = (item: InventoryItem) => {
    setSelectedId(item.id);
    setQuantity(item.quantity);
    if (owns(item, view.actorId)) controller.send({ type: 'select', itemId: item.id });
  };
  const send = (action: InventoryAction) => {
    void audio.current?.unlock();
    controller.send(action);
  };
  const move = (id: string, to: DropTarget) => {
    const item = snapshot.items.find((i) => i.id === id);
    if (!item) return;
    if (to.kind === 'quick') send({ type: 'bind', itemId: id, index: to.index });
    else
      send({
        type: 'move',
        itemId: id,
        quantity: selectedId === id ? quantity : item.quantity,
        to,
      });
  };
  const firstFree = (actorId: string): InventoryDestination => {
    const capacity = inventoryCapacity(snapshot, actorId, inventoryCatalog);
    const index = Array.from({ length: capacity }, (_, i) => i).find(
      (index) =>
        !snapshot.items.some(
          (i) =>
            i.location.kind === 'backpack' &&
            i.location.actorId === actorId &&
            i.location.index === index,
        ),
    );
    // Domain rejects capacity if all slots are occupied; no item is silently displaced.
    return { kind: 'backpack', actorId, index: index ?? capacity };
  };
  const pointerDown = (event: PointerEvent<HTMLElement>, item: InventoryItem) => {
    if (!canAct) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: item.id, x: event.clientX, y: event.clientY, moved: false };
  };
  const pointerMove = (event: PointerEvent<HTMLElement>) => {
    if (!drag.current) return;
    if (Math.hypot(event.clientX - drag.current.x, event.clientY - drag.current.y) > 8) {
      drag.current.moved = true;
      setDragging(true);
    }
  };
  const pointerUp = (event: PointerEvent<HTMLElement>) => {
    const current = drag.current;
    drag.current = null;
    setDragging(false);
    if (!current?.moved) return;
    suppressClick.current = true;
    const target = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>('[data-inventory-destination]');
    if (target?.dataset.inventoryDestination)
      move(current.id, JSON.parse(target.dataset.inventoryDestination) as DropTarget);
  };
  const drop = (event: DragEvent, to: DropTarget) => {
    event.preventDefault();
    setDragging(false);
    const id = event.dataTransfer.getData('application/x-da-hanh-item');
    if (id) move(id, to);
  };
  const itemButton = (
    item: InventoryItem | undefined,
    label: string,
    to?: DropTarget,
    quick = false,
  ) => {
    const desc = item ? definition(item) : null;
    return (
      <button
        type="button"
        className={`inventory-slot ${item ? 'filled' : ''} ${selectedId === item?.id ? 'chosen' : ''}`}
        data-inventory-destination={to ? JSON.stringify(to) : undefined}
        data-item-definition={item?.definitionId}
        aria-label={`${label}: ${desc ? desc.name[locale] : t('empty')}`}
        aria-pressed={item ? selectedId === item.id : undefined}
        disabled={!canAct}
        draggable={Boolean(item && !quick)}
        onDragStart={(e) => {
          if (item) {
            e.dataTransfer.setData('application/x-da-hanh-item', item.id);
            e.dataTransfer.effectAllowed = 'move';
            setDragging(true);
          }
        }}
        onDragEnd={() => setDragging(false)}
        onDragOver={(e) => {
          if (to) e.preventDefault();
        }}
        onDrop={(e) => {
          if (to) drop(e, to);
        }}
        onClick={() => {
          if (suppressClick.current) {
            suppressClick.current = false;
            return;
          }
          if (selected && to && (!item || selected.id !== item.id) && !quick) {
            move(selected.id, to);
            return;
          }
          if (quick && selected && to) {
            move(selected.id, to);
            return;
          }
          if (item) select(item);
        }}
      >
        <span className="inventory-slot-label">{label}</span>
        {item && desc ? (
          <>
            <span className="inventory-item-symbol" aria-hidden="true">
              {symbols[desc.effect]}
            </span>
            <strong>{desc.name[locale]}</strong>
            <small>
              ×{item.quantity} · {((desc.weightGrams * item.quantity) / 1000).toFixed(1)} kg
            </small>
            {item.active && <small>{t('activeLabel')}</small>}
            {item.deployed && <small>{t('deployedLabel')}</small>}
            {!quick && (
              <span
                className="inventory-handle"
                aria-hidden="true"
                onPointerDown={(e) => pointerDown(e, item)}
                onPointerMove={pointerMove}
                onPointerUp={pointerUp}
                onPointerCancel={() => {
                  drag.current = null;
                  setDragging(false);
                }}
                title={t('help')}
              >
                ⠿
              </span>
            )}
          </>
        ) : (
          <span className="inventory-empty">＋ {t('empty')}</span>
        )}
      </button>
    );
  };
  const backpack = (actorId: string) => (
    <div className="inventory-grid" aria-label={`${t('backpack')} ${actorId}`}>
      {Array.from(
        { length: inventoryCapacity(snapshot, actorId, inventoryCatalog) },
        (_, index) => (
          <div key={index}>
            {itemButton(
              snapshot.items.find(
                (i) =>
                  i.location.kind === 'backpack' &&
                  i.location.actorId === actorId &&
                  i.location.index === index,
              ),
              `${index + 1}`,
              { kind: 'backpack', actorId, index },
            )}
          </div>
        ),
      )}
    </div>
  );
  const activateSelected = () => {
    if (selected)
      send({ type: 'use', itemId: selected.id, ...(targetId ? { targetItemId: targetId } : {}) });
  };
  return (
    <div
      className={`inventory-session ${dragging ? 'is-dragging' : ''}`}
      ref={container}
      tabIndex={0}
      aria-describedby="inventory-help"
      onKeyDown={(event) => {
        if (event.target instanceof HTMLElement && event.target.matches('input,select,textarea'))
          return;
        if (event.key === 'Escape' && selectedId) {
          event.preventDefault();
          event.stopPropagation();
          setSelectedId(null);
        }
        if (event.key.toLowerCase() === 'u') {
          event.preventDefault();
          activateSelected();
        }
        const quickIndex = Number(event.key) - 1;
        if (quickIndex >= 0 && quickIndex < inventoryCatalog.quickSlots && !event.repeat) {
          const item = snapshot.items.find((i) => i.id === actor?.quickSlots[quickIndex]);
          if (item) {
            event.preventDefault();
            select(item);
          }
        }
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
          const target = event.target as HTMLElement;
          const grid = target.closest('.inventory-grid');
          if (!grid) return;
          const buttons = [...grid.querySelectorAll<HTMLButtonElement>('button')];
          const delta =
            event.key === 'ArrowLeft'
              ? -1
              : event.key === 'ArrowRight'
                ? 1
                : event.key === 'ArrowUp'
                  ? -2
                  : 2;
          const next =
            buttons[
              (buttons.indexOf(target.closest('button')!) + delta + buttons.length) % buttons.length
            ];
          next?.focus();
          event.preventDefault();
        }
      }}
    >
      <p className="inventory-help" id="inventory-help">
        {t('help')}
      </p>
      <div className="inventory-toolbar">
        <label>
          {t('actor')}
          <select
            aria-label={t('actor')}
            value={view.actorId}
            disabled={view.roomId !== null || !canAct}
            onChange={(e) => {
              controller.selectActor(e.target.value);
              setSelectedId(null);
            }}
          >
            {snapshot.actors.map((a) => (
              <option key={a.id} value={a.id}>
                {a.id}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('volume')}
          <input
            aria-label={t('volume')}
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
          />
        </label>
        <span>
          {t('weightLabel')}:{' '}
          <strong>
            {(inventoryWeight(snapshot, view.actorId, inventoryCatalog) / 1000).toFixed(1)} /{' '}
            {inventoryCatalog.maxWeightGrams / 1000} kg
          </strong>
        </span>
        <span>
          {t('capacityLabel')}:{' '}
          {
            snapshot.items.filter(
              (i) => i.location.kind === 'backpack' && i.location.actorId === view.actorId,
            ).length
          }{' '}
          / {inventoryCapacity(snapshot, view.actorId, inventoryCatalog)}
        </span>
      </div>
      <p className="inventory-feedback" role="status" aria-live="polite">
        {view.status === 'disconnected' || view.status === 'error'
          ? t(view.status)
          : view.pending
            ? t('pending')
            : view.error
              ? t(view.error === 'equipment' ? 'equipmentError' : view.error)
              : view.receipt?.ok
                ? t('committed')
                : '\u00a0'}
      </p>
      <div className="inventory-columns">
        <div>
          <section aria-label={t('backpack')}>
            <h2>{t('backpack')}</h2>
            {backpack(view.actorId)}
          </section>
          <section aria-label={t('equipment')}>
            <h2>{t('equipment')}</h2>
            <div className="inventory-grid inventory-equipment">
              {equipmentSlots.map((slot) => (
                <div key={slot}>
                  {itemButton(
                    snapshot.items.find(
                      (i) =>
                        i.location.kind === 'equipment' &&
                        i.location.actorId === view.actorId &&
                        i.location.slot === slot,
                    ),
                    t(slot),
                    { kind: 'equipment', actorId: view.actorId, slot },
                  )}
                </div>
              ))}
            </div>
          </section>
          <section aria-label={t('quick')}>
            <h2>{t('quick')}</h2>
            <div className="inventory-grid">
              {actor?.quickSlots.map((id, index) => (
                <div key={index}>
                  {itemButton(
                    snapshot.items.find((i) => i.id === id),
                    `${index + 1}`,
                    { kind: 'quick', index },
                    true,
                  )}
                  {id && (
                    <button
                      type="button"
                      disabled={!canAct}
                      className="inventory-clear"
                      aria-label={`${t('clear')} ${t('quick')} ${index + 1}`}
                      onClick={() => send({ type: 'bind', itemId: null, index })}
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
        <aside className="inventory-details" aria-label={t('detail')}>
          <h2>{t('detail')}</h2>
          {selected && d ? (
            <>
              <p className="inventory-detail-symbol" aria-hidden="true">
                {symbols[d.effect]}
              </p>
              <h3>{d.name[locale]}</h3>
              <p>{d.description[locale]}</p>
              <dl>
                <dt>{t('origin')}</dt>
                <dd>{selected.originAccountId}</dd>
                <dt>{t('custody')}</dt>
                <dd>
                  {selected.location.kind === 'world' ? t('world') : selected.location.actorId}
                </dd>
                <dt>{t('weightLabel')}</dt>
                <dd>{((d.weightGrams * selected.quantity) / 1000).toFixed(1)} kg</dd>
                <dt>{t('durability')}</dt>
                <dd>
                  {selected.durability.toFixed(1)} / {d.durabilityMax}
                </dd>
                <dt>{t('batteryLabel')}</dt>
                <dd>
                  {selected.battery.toFixed(1)} / {d.batteryMax}
                </dd>
                <dt>{t('energyLabel')}</dt>
                <dd>
                  {selected.energy.toFixed(1)} / {d.energyMax}
                </dd>
                <dt>{t('cooldownLabel')}</dt>
                <dd>{Math.max(0, selected.readyAt - snapshot.time).toFixed(1)} s</dd>
              </dl>
              <label>
                {t('quantity')}
                <input
                  aria-label={t('quantity')}
                  type="number"
                  min="1"
                  max={selected.quantity}
                  step="1"
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                />
              </label>
              {d.effect === 'cell' && (
                <label>
                  {t('cellTarget')}
                  <select
                    aria-label={t('cellTarget')}
                    value={targetId}
                    onChange={(e) => setTargetId(e.target.value)}
                  >
                    <option value="">{t('selected')}</option>
                    {snapshot.items
                      .filter((i) => owns(i, view.actorId) && definition(i).batteryMax > 0)
                      .map((i) => (
                        <option key={i.id} value={i.id}>
                          {definition(i).name[locale]}
                        </option>
                      ))}
                  </select>
                </label>
              )}
              <div className="inventory-actions">
                {owns(selected, view.actorId) ? (
                  <>
                    <button disabled={!canAct} onClick={activateSelected}>
                      {t('use')}
                    </button>
                    {d.slot && selected.location.kind !== 'equipment' && (
                      <button
                        disabled={!canAct}
                        onClick={() =>
                          move(selected.id, {
                            kind: 'equipment',
                            actorId: view.actorId,
                            slot: d.slot!,
                          })
                        }
                      >
                        {t('equip')}
                      </button>
                    )}
                    {selected.location.kind === 'equipment' && (
                      <button
                        disabled={!canAct}
                        onClick={() => move(selected.id, firstFree(view.actorId))}
                      >
                        {t('unequip')}
                      </button>
                    )}
                    <button
                      disabled={!canAct}
                      onClick={() => send({ type: 'stop', itemId: selected.id })}
                    >
                      {t('stop')}
                    </button>
                    {d.batteryMax > 0 && (
                      <button
                        disabled={!canAct}
                        onClick={() => send({ type: 'recharge', itemId: selected.id })}
                      >
                        {t('recharge')}
                      </button>
                    )}
                    <button
                      disabled={!canAct}
                      data-inventory-destination={JSON.stringify({ kind: 'world' })}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => drop(e, { kind: 'world' })}
                      onClick={() => move(selected.id, { kind: 'world' })}
                    >
                      {t('drop')}
                    </button>
                  </>
                ) : (
                  selected.location.kind === 'world' && (
                    <button
                      disabled={!canAct}
                      onClick={() => move(selected.id, firstFree(view.actorId))}
                    >
                      {t('pickup')}
                    </button>
                  )
                )}
                <button
                  onClick={() => {
                    setSelectedId(null);
                    container.current?.focus();
                  }}
                >
                  {t('clear')}
                </button>
              </div>
            </>
          ) : (
            <p>{t('help')}</p>
          )}
          <h3>{t('effects')}</h3>
          <div aria-live="polite" className="inventory-effects">
            {snapshot.effects.length ? (
              snapshot.effects.slice(-3).map((e) => (
                <p key={e.sequence}>
                  {t(e.kind === 'bag' ? 'bag' : e.kind)}
                  {e.targets.length > 0
                    ? ` · ${t('signal')}`
                    : ['scan', 'image', 'bearing', 'drone'].includes(e.kind)
                      ? ` · ${t('noSignal')}`
                      : ''}
                </p>
              ))
            ) : (
              <p>{t('noEffects')}</p>
            )}
          </div>
        </aside>
      </div>
      {recipientId && (
        <section aria-label={t('recipient')}>
          <h2>{t('recipient')}</h2>
          <select
            aria-label={t('recipient')}
            value={recipientId}
            onChange={(e) => setRecipient(e.target.value)}
          >
            {recipients.map((a) => (
              <option key={a.id}>{a.id}</option>
            ))}
          </select>
          {backpack(recipientId)}
        </section>
      )}
      <section aria-label={t('world')}>
        <h2>{t('world')}</h2>
        <div className="inventory-grid">
          {snapshot.items
            .filter((i) => i.location.kind === 'world')
            .map((i) => (
              <div key={i.id}>{itemButton(i, t('world'))}</div>
            ))}
        </div>
      </section>
    </div>
  );
}

export default function InventoryPanel({ serverUrl }: { serverUrl: string }) {
  const locale = useUiStore((s) => s.locale);
  const t = (key: InventoryKey) => inventoryTranslate(locale, key);
  const [roomCode, setRoomCode] = useState('');
  const [session, setSession] = useState<{
    mode: 'solo' | 'create' | 'join';
    roomId: string;
    key: number;
  }>({ mode: 'solo', roomId: '', key: 0 });
  const [connection] = useState(() =>
    createStore<{ controller: InventoryController | null }>(() => ({ controller: null })),
  );
  const controller = useStore(connection, (s) => s.controller);
  useEffect(() => {
    const current = new InventoryController();
    connection.setState({ controller: current });
    if (session.mode === 'solo') current.startSolo();
    else void current.startOnline(serverUrl, session.mode === 'join' ? session.roomId : undefined);
    return () => current.dispose();
  }, [serverUrl, session, connection]);
  const view = useStore(controller?.store ?? emptyController.store);
  return (
    <div className="inventory-workbench">
      <p className="inventory-scope">{t('scope')}</p>
      <div className="inventory-toolbar">
        <button onClick={() => setSession((s) => ({ mode: 'solo', roomId: '', key: s.key + 1 }))}>
          {t('solo')}
        </button>
        <button onClick={() => setSession((s) => ({ mode: 'create', roomId: '', key: s.key + 1 }))}>
          {t('online')}
        </button>
        <label>
          {t('room')}
          <input
            aria-label={t('room')}
            value={roomCode}
            onChange={(e) => setRoomCode(e.target.value)}
            maxLength={100}
          />
        </label>
        <button
          disabled={!roomCode.trim()}
          onClick={() =>
            setSession((s) => ({ mode: 'join', roomId: roomCode.trim(), key: s.key + 1 }))
          }
        >
          {t('join')}
        </button>
        {view.roomId && <output aria-label={t('room')}>{view.roomId}</output>}
      </div>
      {controller && <InventorySession key={session.key} controller={controller} />}
    </div>
  );
}
const emptyController = new InventoryController();
