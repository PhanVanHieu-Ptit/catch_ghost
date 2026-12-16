import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { economyCatalog, missionCatalog } from '@da-hanh/content';
import type { EconomyCommand, MissionManifest, SaveGame } from '@da-hanh/shared';
import { Client } from '@colyseus/sdk';
import { ECONOMY_ROOM, MISSION_ROOM } from '@da-hanh/protocol';
import type { MissionAction, MissionReceipt, MissionSnapshot } from '@da-hanh/shared';
import { createGameServer, listen } from '../server.js';
import { PostgresEconomy } from './PostgresEconomy.js';

// Opt-in integration tests use their own isolated schema, never truncate a user's tables.
const databaseUrl = process.env.ECONOMY_TEST_DATABASE_URL;
describe.skipIf(!databaseUrl)('PostgreSQL economy integration', () => {
  const schema = `economy_test_${randomUUID().replaceAll('-', '')}`;
  let admin: Pool, repo: PostgresEconomy, url: string;
  beforeAll(async () => {
    admin = new Pool({ connectionString: databaseUrl! });
    await admin.query(`CREATE SCHEMA ${schema}`);
    const connection = new URL(databaseUrl!);
    connection.searchParams.set('options', `-csearch_path=${schema}`);
    url = connection.toString();
    repo = new PostgresEconomy(url);
    await repo.migrate();
    await repo.migrate();
  });
  afterAll(async () => {
    await repo?.close();
    if (admin) {
      await admin.query(`DROP SCHEMA ${schema} CASCADE`);
      await admin.end();
    }
  });
  const cmd = (s: SaveGame, id = 'buy', quantity = 1): EconomyCommand => ({
    id,
    expectedRevision: s.revision,
    action: { type: 'buy', id: 'field-cell', quantity },
  });
  function manifest(players: string[], id = randomUUID()): MissionManifest {
    return {
      missionId: id,
      definitionId: 'collection',
      contentVersion: missionCatalog.version,
      outcome: 'Success',
      reason: 'launch',
      at: 10,
      training: false,
      difficulty: 1,
      rules: missionCatalog.rules,
      cargo: [],
      objectives: [],
      players: players.map((id) => ({ id, status: 'Extracted', discoveries: ['survey/archive'] })),
      returned: players.length,
    };
  }
  it('issues secret guest capabilities and rejects spoofed or unknown tokens', async () => {
    const a = await repo.authenticate(undefined);
    expect(await repo.authenticate(a.token)).toEqual(a);
    await expect(repo.authenticate('0'.repeat(64))).rejects.toThrow('Invalid account');
    await expect(repo.authenticate({ id: a.id })).rejects.toThrow('Invalid account');
  });
  it('serializes racing purchases, replays the same transaction once and prevents underflow', async () => {
    const a = await repo.authenticate(undefined),
      initial = await repo.load(a.id),
      c = cmd(initial, 'one', 2);
    const results = await Promise.all([repo.command(a.id, c), repo.command(a.id, c)]);
    expect(results[0]).toEqual(results[1]);
    const saved = await repo.load(a.id);
    expect(saved.economy.wallet.credits).toBe(20);
    expect(saved.economy.stock['field-cell']).toBe(2);
    const race = await Promise.allSettled([
      repo.command(a.id, cmd(saved, 'two')),
      repo.command(a.id, cmd(saved, 'three')),
    ]);
    expect(race.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const empty = await repo.load(a.id);
    expect(empty.economy.wallet.credits).toBe(0);
    await expect(repo.command(a.id, cmd(empty, 'four'))).rejects.toThrow('funds');
    expect(await repo.load(a.id)).toEqual(empty);
  });
  it('rolls back wallet, stock and receipt when SQL rejects a transaction record', async () => {
    const a = await repo.authenticate(undefined),
      s = await repo.load(a.id);
    await repo.pool.query(
      "ALTER TABLE economy_transactions ADD CONSTRAINT injected_failure CHECK (transaction_id <> 'rollback')",
    );
    try {
      await expect(repo.command(a.id, cmd(s, 'rollback'))).rejects.toThrow();
      expect(await repo.load(a.id)).toEqual(s);
    } finally {
      await repo.pool.query('ALTER TABLE economy_transactions DROP CONSTRAINT injected_failure');
    }
    const result = await repo.command(a.id, cmd(s, 'rollback'));
    expect(result.economy.stock['field-cell']).toBe(1);
  });
  it('settles the entire roster atomically, retains failed jobs, and retries without duplicate rewards after restart', async () => {
    const a = await repo.authenticate(undefined),
      b = await repo.authenticate(undefined);
    const beforeA = await repo.load(a.id),
      beforeB = await repo.load(b.id);
    const full = structuredClone(beforeB);
    full.economy.wallet.credits = economyCatalog.maxBalance;
    full.economy.ledger[0]!.delta.credits = economyCatalog.maxBalance;
    await repo.pool.query('UPDATE economy_accounts SET save=$2 WHERE id=$1', [
      b.id,
      JSON.stringify(full),
    ]);
    const m = manifest(['a', 'b']);
    await repo.enterMission(a.id, m.missionId);
    await repo.enterMission(b.id, m.missionId);
    await expect(repo.settle(m, { a: a.id, b: b.id })).rejects.toThrow('capacity');
    await repo.pool.query(
      "UPDATE economy_accounts SET mission_lock_until=now()-interval '1 second' WHERE id=$1",
      [a.id],
    );
    await expect(repo.deleteAccount(a.id)).rejects.toThrow('locked');
    await expect(repo.enterMission(a.id, 'different-mission')).rejects.toThrow('locked');
    expect(await repo.load(a.id)).toEqual(beforeA);
    expect(
      (
        await repo.pool.query<{ completed: boolean }>(
          'SELECT completed FROM economy_mission_jobs WHERE mission_id=$1',
          [m.missionId],
        )
      ).rows[0]!.completed,
    ).toBe(false);
    await repo.pool.query('UPDATE economy_accounts SET save=$2 WHERE id=$1', [
      b.id,
      JSON.stringify(beforeB),
    ]);
    await repo.recoverPending();
    const paid = await repo.load(a.id);
    expect(paid.economy.wallet.research).toBe(m.rules.discoveryResearch);
    const restarted = new PostgresEconomy(url);
    try {
      await restarted.migrate();
      const rewards = await restarted.settle(m, { a: a.id, b: b.id });
      expect(rewards).toHaveLength(2);
      expect(await restarted.load(a.id)).toEqual(paid);
      const later = manifest(['a']);
      await restarted.enterMission(a.id, later.missionId);
      await restarted.settle(later, { a: a.id });
      expect((await restarted.load(a.id)).economy.wallet.research).toBe(
        paid.economy.wallet.research,
      );
    } finally {
      await restarted.close();
    }
  });
  it('recovers a corrupt wallet from the latest committed journal snapshot rather than rolling back a purchase', async () => {
    const a = await repo.authenticate(undefined),
      initial = await repo.load(a.id);
    const saved = await repo.command(a.id, cmd(initial));
    await repo.pool.query(
      "UPDATE economy_accounts SET save=jsonb_set(save,'{economy,wallet,credits}','-1') WHERE id=$1",
      [a.id],
    );
    expect(await repo.load(a.id)).toEqual(saved);
    const count = await repo.pool.query<{ count: string }>(
      'SELECT count(*) FROM economy_quarantine WHERE account_id=$1',
      [a.id],
    );
    expect(count.rows[0]!.count).toBe('1');
    expect(await repo.command(a.id, cmd(initial))).toEqual(saved);
  });
  it('locks purchases during missions, rejects a second active mission, and expires abandoned leases', async () => {
    const a = await repo.authenticate(undefined),
      s = await repo.load(a.id);
    await repo.enterMission(a.id, 'mission-a');
    await expect(repo.command(a.id, cmd(s))).rejects.toThrow('locked');
    await expect(repo.enterMission(a.id, 'mission-b')).rejects.toThrow('locked');
    await repo.pool.query(
      "UPDATE economy_accounts SET mission_lock_until=now()-interval '1 second' WHERE id=$1",
      [a.id],
    );
    await repo.enterMission(a.id, 'mission-b');
    await repo.leaveMission(a.id, 'mission-b');
    expect((await repo.command(a.id, cmd(s))).economy.stock['field-cell']).toBe(1);
  });
  it('preserves unsupported content versions instead of overwriting them with an older journal snapshot', async () => {
    for (const patch of [
      { contentVersion: 'economy-future' },
      { contentVersion: 'economy-unknown' },
    ]) {
      const account = await repo.authenticate(undefined);
      const initial = await repo.load(account.id);
      const future = { ...initial, ...patch };
      await repo.pool.query('UPDATE economy_accounts SET save=$2 WHERE id=$1', [
        account.id,
        JSON.stringify(future),
      ]);
      await expect(repo.load(account.id)).rejects.toThrow('Unsupported save version');
      await expect(repo.command(account.id, cmd(initial))).rejects.toThrow(
        'Unsupported save version',
      );
      const row = await repo.pool.query<{ save: unknown }>(
        'SELECT save FROM economy_accounts WHERE id=$1',
        [account.id],
      );
      expect(row.rows[0]!.save).toEqual(future);
      const quarantine = await repo.pool.query<{ count: string }>(
        'SELECT count(*) FROM economy_quarantine WHERE account_id=$1',
        [account.id],
      );
      expect(quarantine.rows[0]!.count).toBe('0');
    }
  });
  it('rejects settlement for unregistered accounts and changed manifests sharing a mission ID', async () => {
    const a = await repo.authenticate(undefined),
      b = await repo.authenticate(undefined);
    const m = manifest(['actor']);
    const initial = await repo.load(a.id);
    await expect(repo.settle(m, { actor: a.id })).rejects.toThrow('invalid');
    expect(await repo.load(a.id)).toEqual(initial);
    await repo.enterMission(a.id, m.missionId);
    await repo.settle(m, { actor: a.id });
    const paid = await repo.load(a.id);
    await expect(repo.settle({ ...m, returned: 0 }, { actor: a.id })).rejects.toThrow('duplicate');
    await expect(repo.settle(m, { actor: b.id })).rejects.toThrow('duplicate');
    expect(await repo.load(a.id)).toEqual(paid);
  });
  it('deletes guest credentials and all owned persistence copies atomically, refusing active or pending settlement', async () => {
    const a = await repo.authenticate(undefined);
    const m = manifest(['actor']);
    await repo.enterMission(a.id, m.missionId);
    await expect(repo.deleteAccount(a.id)).rejects.toThrow('locked');
    await repo.settle(m, { actor: a.id });
    await repo.pool.query('INSERT INTO economy_quarantine(account_id,data) VALUES ($1,$2)', [
      a.id,
      '{}',
    ]);
    await repo.deleteAccount(a.id);
    await expect(repo.authenticate(a.token)).rejects.toThrow('Invalid account');
    await expect(repo.load(a.id)).rejects.toThrow('invalid');
    for (const table of ['economy_transactions', 'economy_quarantine']) {
      const result = await repo.pool.query(`SELECT count(*) FROM ${table} WHERE account_id=$1`, [
        a.id,
      ]);
      expect(result.rows[0].count).toBe('0');
    }
    const jobs = await repo.pool.query(
      'SELECT count(*) FROM economy_mission_jobs WHERE mission_id=$1',
      [m.missionId],
    );
    expect(jobs.rows[0].count).toBe('0');
    await expect(repo.settle(m, { actor: a.id })).rejects.toThrow('invalid');
  });
  it('purges inactive guest accounts and old quarantine while retaining active accounts', async () => {
    const expired = await repo.authenticate(undefined),
      active = await repo.authenticate(undefined);
    await repo.pool.query(
      "UPDATE economy_accounts SET updated_at=now()-interval '181 days' WHERE id=$1",
      [expired.id],
    );
    await repo.pool.query(
      "INSERT INTO economy_quarantine(account_id,data,created_at) VALUES ($1,'{}',now()-interval '8 days')",
      [active.id],
    );
    await repo.purgeRetention();
    await expect(repo.authenticate(expired.token)).rejects.toThrow('Invalid account');
    expect(await repo.authenticate(active.token)).toEqual(active);
    const rows = await repo.pool.query(
      'SELECT count(*) FROM economy_quarantine WHERE account_id=$1',
      [active.id],
    );
    expect(rows.rows[0].count).toBe('0');
  });
  it('uses real WebSockets for an authenticated wallet and commits mission rewards before publishing Settlement', async () => {
    const server = createGameServer(true, repo);
    await listen(server, 0, '127.0.0.1');
    const address = server.transport.server?.address();
    if (!address || typeof address === 'string') throw new Error('Missing listener');
    const client = new Client(`http://127.0.0.1:${address.port}`);
    const account = await repo.authenticate(undefined);
    const wallet = await client.joinOrCreate(ECONOMY_ROOM, { token: account.token });
    let walletSave: SaveGame | null = null;
    const errors: string[] = [];
    wallet.onMessage('account-token', () => undefined);
    wallet.onMessage<SaveGame>('economy-save', (s) => {
      walletSave = s;
    });
    wallet.onMessage<string>('economy-error', (e) => errors.push(e));
    const mission = await client.create(MISSION_ROOM, { accountToken: account.token });
    let snapshot: MissionSnapshot | null = null,
      sequence = 0;
    const receipts: MissionReceipt[] = [];
    mission.onMessage('account-token', () => undefined);
    mission.onMessage<MissionSnapshot>('mission-snapshot', (s) => {
      snapshot = s;
    });
    mission.onMessage<MissionReceipt>('mission-receipt', (r) => receipts.push(r));
    try {
      await vi.waitFor(() => expect(snapshot).not.toBeNull());
      wallet.send('economy-command', {
        id: 'forged',
        expectedRevision: 1,
        accountId: 'other',
        action: { type: 'buy', id: 'field-cell', quantity: 1 },
      });
      await vi.waitFor(() => expect(errors).toContain('invalid'));
      wallet.send('economy-command', {
        id: 'locked-purchase',
        expectedRevision: 1,
        action: { type: 'buy', id: 'field-cell', quantity: 1 },
      });
      await vi.waitFor(() => expect(errors).toContain('locked'));
      const send = async (action: MissionAction) => {
        const s = snapshot!;
        mission.send('mission-command', {
          missionId: s.id,
          sequence: ++sequence,
          expectedRevision: s.revision,
          action,
        });
        await vi.waitFor(() => expect(receipts.some((r) => r.sequence === sequence)).toBe(true));
        expect(receipts.find((r) => r.sequence === sequence)?.error).toBeNull();
      };
      await send({ type: 'prepare' });
      await send({ type: 'ready' });
      await send({ type: 'deploy' });
      await send({ type: 'loaded' });
      await send({ type: 'launch', confirmedRevision: snapshot!.revision });
      await vi.waitFor(() => expect(snapshot!.phase).toBe('Settlement'), {
        timeout: 12000,
        interval: 50,
      });
      const durable = await repo.load(account.id);
      const reward = snapshot!.rewards.find((r) => r.playerId === mission.sessionId)!;
      expect(durable.economy.wallet.credits).toBe(60 + reward.credits);
      expect(reward.credits).toBeGreaterThan(0);
      await send({ type: 'settle' });
      expect(await repo.load(account.id)).toEqual(durable);
      wallet.send('economy-refresh');
      await vi.waitFor(() => expect(walletSave?.revision).toBe(durable.revision));
    } finally {
      await mission.leave();
      await wallet.leave();
      await server.gracefullyShutdown(false);
    }
  }, 20000);
});
