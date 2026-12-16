import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Pool, type PoolClient } from 'pg';
import {
  economyCatalog,
  parseSaveGame,
  SaveMigration,
  UnsupportedSaveVersionError,
} from '@da-hanh/content';
import { createSaveGame, EconomyFailure, ResourceTransactions } from '@da-hanh/game-core';
import type { EconomyCommand, MissionManifest, MissionReward, SaveGame } from '@da-hanh/shared';
import { migrations } from './schema.js';

interface AccountRow {
  id: string;
  save: unknown;
  backup: unknown;
  active_mission: string | null;
  locked: boolean;
}
interface Job {
  manifest: MissionManifest;
  recipients: Record<string, string>;
}
export class PostgresEconomy {
  readonly pool: Pool;
  private recovering = false;
  private readonly transactions = new ResourceTransactions(economyCatalog);
  constructor(connectionString: string) {
    this.pool = new Pool({
      connectionString,
      max: 8,
      connectionTimeoutMillis: 3000,
      statement_timeout: 10000,
    });
  }
  async migrate(): Promise<void> {
    await this.atomic(async (db) => {
      await db.query('SELECT pg_advisory_xact_lock(13132042)');
      await db.query('CREATE TABLE IF NOT EXISTS economy_schema (version integer PRIMARY KEY)');
      const { rows } = await db.query<{ version: number }>(
        'SELECT version FROM economy_schema ORDER BY version DESC LIMIT 1',
      );
      const version = rows[0]?.version ?? 0;
      if (version > migrations.length) throw new Error('Unsupported database schema');
      for (let n = version; n < migrations.length; n++) {
        await db.query(migrations[n]!);
        await db.query('INSERT INTO economy_schema(version) VALUES ($1)', [n + 1]);
      }
    });
  }
  private async atomic<T>(work: (db: PoolClient) => Promise<T>): Promise<T> {
    const db = await this.pool.connect();
    try {
      await db.query('BEGIN');
      const result = await work(db);
      await db.query('COMMIT');
      return result;
    } catch (error) {
      await db.query('ROLLBACK');
      throw error;
    } finally {
      db.release();
    }
  }
  async authenticate(token: unknown): Promise<{ id: string; token: string }> {
    if (token !== undefined) {
      if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token))
        throw new Error('Invalid account token');
      const hash = createHash('sha256').update(token).digest('hex');
      const r = await this.pool.query<{ id: string }>(
        'UPDATE economy_accounts SET updated_at=now() WHERE token_hash=$1 RETURNING id',
        [hash],
      );
      if (!r.rows[0]) throw new Error('Invalid account token');
      return { id: r.rows[0].id, token };
    }
    const secret = randomBytes(32).toString('hex'),
      id = randomUUID();
    const save = createSaveGame(economyCatalog);
    await this.atomic(async (db) => {
      await db.query(
        'INSERT INTO economy_accounts(id, token_hash, save, backup) VALUES ($1,$2,$3,$3)',
        [id, createHash('sha256').update(secret).digest('hex'), JSON.stringify(save)],
      );
      await this.record(db, id, save);
    });
    return { id, token: secret };
  }
  private async row(db: PoolClient, id: string): Promise<AccountRow> {
    const r = await db.query<AccountRow>(
      'SELECT id, save, backup, active_mission, (mission_lock_until > now()) AS locked FROM economy_accounts WHERE id=$1 FOR UPDATE',
      [id],
    );
    if (!r.rows[0]) throw new EconomyFailure('invalid');
    return r.rows[0];
  }
  private async validSave(db: PoolClient, row: AccountRow): Promise<SaveGame> {
    try {
      return SaveMigration.migrate(row.save);
    } catch (error) {
      if (error instanceof UnsupportedSaveVersionError) throw error;
      // Recover from the latest committed transaction snapshot; a previous wallet could allow double spending.
      const r = await db.query<{ save: unknown }>(
        'SELECT save FROM economy_transactions WHERE account_id=$1 ORDER BY sequence DESC LIMIT 1',
        [row.id],
      );
      const recovered = parseSaveGame(r.rows[0]?.save);
      await db.query('INSERT INTO economy_quarantine(account_id,data) VALUES ($1,$2)', [
        row.id,
        JSON.stringify(row.save),
      ]);
      await db.query('UPDATE economy_accounts SET save=$2 WHERE id=$1', [
        row.id,
        JSON.stringify(recovered),
      ]);
      return recovered;
    }
  }
  private async record(db: PoolClient, id: string, save: SaveGame): Promise<void> {
    const entry = save.economy.ledger.at(-1)!;
    await db.query(
      'INSERT INTO economy_transactions(account_id,transaction_id,save) VALUES ($1,$2,$3)',
      [id, entry.id, JSON.stringify(save)],
    );
  }
  private async write(
    db: PoolClient,
    row: AccountRow,
    previous: SaveGame,
    next: SaveGame,
  ): Promise<void> {
    parseSaveGame(next);
    if (next.revision === previous.revision) return;
    await this.record(db, row.id, next);
    await db.query('UPDATE economy_accounts SET backup=$2,save=$3,updated_at=now() WHERE id=$1', [
      row.id,
      JSON.stringify(previous),
      JSON.stringify(next),
    ]);
  }
  async load(id: string): Promise<SaveGame> {
    return this.atomic(async (db) => this.validSave(db, await this.row(db, id)));
  }
  async command(id: string, cmd: EconomyCommand): Promise<SaveGame> {
    return this.atomic(async (db) => {
      const row = await this.row(db, id),
        save = await this.validSave(db, row);
      // A replay of an already committed command remains successful even after entering a mission.
      if (row.active_mission && row.locked && !save.economy.ledger.some((e) => e.id === cmd.id))
        throw new EconomyFailure('locked');
      const next = this.transactions.command(save, cmd);
      await this.write(db, row, save, next);
      return next;
    });
  }
  async enterMission(id: string, missionId: string): Promise<void> {
    await this.atomic(async (db) => {
      const row = await this.row(db, id);
      const pending = await db.query(
        'SELECT 1 FROM economy_mission_jobs, jsonb_each_text(recipients) r WHERE NOT completed AND r.value=$1 AND mission_id<>$2 LIMIT 1',
        [id, missionId],
      );
      if (pending.rows.length) throw new EconomyFailure('locked');
      if (row.active_mission && row.locked && row.active_mission !== missionId)
        throw new EconomyFailure('locked');
      await db.query(
        "UPDATE economy_accounts SET active_mission=$2,mission_lock_until=now()+interval '90 seconds' WHERE id=$1",
        [id, missionId],
      );
    });
  }
  async heartbeat(missionId: string): Promise<void> {
    await this.pool.query(
      "UPDATE economy_accounts SET mission_lock_until=now()+interval '90 seconds' WHERE active_mission=$1",
      [missionId],
    );
  }
  async leaveMission(id: string, missionId: string): Promise<void> {
    await this.pool.query(
      'UPDATE economy_accounts SET active_mission=NULL WHERE id=$1 AND active_mission=$2',
      [id, missionId],
    );
  }
  /** Journal the immutable authority manifest before settlement; worker/startup can retry after room/process loss. */
  async settle(
    manifest: MissionManifest,
    recipients: Record<string, string>,
  ): Promise<MissionReward[]> {
    if (
      manifest.players.length < 1 ||
      manifest.players.length > 4 ||
      new Set(manifest.players.map((p) => p.id)).size !== manifest.players.length ||
      manifest.players.some((p) => !recipients[p.id]) ||
      Object.keys(recipients).some((id) => !manifest.players.some((p) => p.id === id)) ||
      new Set(Object.values(recipients)).size !== manifest.players.length
    )
      throw new EconomyFailure('invalid');
    await this.atomic(async (db) => {
      await db.query('SELECT pg_advisory_xact_lock(13132043)');
      const existing = await db.query<{ same: boolean }>(
        'SELECT (manifest=$2::jsonb AND recipients=$3::jsonb) AS same FROM economy_mission_jobs WHERE mission_id=$1',
        [manifest.missionId, JSON.stringify(manifest), JSON.stringify(recipients)],
      );
      if (existing.rows[0]) {
        if (!existing.rows[0].same) throw new EconomyFailure('duplicate');
        return;
      }
      for (const account of Object.values(recipients).sort()) {
        const row = await this.row(db, account);
        const save = await this.validSave(db, row);
        if (
          row.active_mission !== manifest.missionId &&
          !save.economy.ledger.some((e) => e.id === `reward:${manifest.missionId}`)
        )
          throw new EconomyFailure('invalid');
      }
      await db.query(
        'INSERT INTO economy_mission_jobs(mission_id,manifest,recipients) VALUES ($1,$2,$3)',
        [manifest.missionId, JSON.stringify(manifest), JSON.stringify(recipients)],
      );
    });
    return this.processJob(manifest.missionId);
  }
  private async processJob(missionId: string): Promise<MissionReward[]> {
    return this.atomic(async (db) => {
      await db.query('SELECT pg_advisory_xact_lock(13132043)');
      const job = await db.query<Job>(
        'SELECT manifest,recipients FROM economy_mission_jobs WHERE mission_id=$1 FOR UPDATE',
        [missionId],
      );
      if (!job.rows[0]) throw new EconomyFailure('invalid');
      const { manifest, recipients } = job.rows[0],
        rewards: MissionReward[] = [];
      // Stable row lock order avoids deadlocks across overlapping rosters.
      for (const [playerId, accountId] of Object.entries(recipients).sort((a, b) =>
        a[1].localeCompare(b[1]),
      )) {
        const row = await this.row(db, accountId),
          previous = await this.validSave(db, row);
        const next = this.transactions.reward(previous, manifest, playerId);
        await this.write(db, row, previous, next);
        rewards.push(
          next.economy.ledger.find((e) => e.id === `reward:${manifest.missionId}`)!.reward!,
        );
        await db.query(
          'UPDATE economy_accounts SET active_mission=NULL WHERE id=$1 AND active_mission=$2',
          [accountId, missionId],
        );
      }
      await db.query('UPDATE economy_mission_jobs SET completed=true WHERE mission_id=$1', [
        missionId,
      ]);
      return rewards;
    });
  }
  /** Delete the guest capability, wallet, backups and all journal copies in one transaction. */
  async deleteAccount(id: string): Promise<void> {
    await this.atomic(async (db) => {
      await db.query('SELECT pg_advisory_xact_lock(13132043)');
      const row = await this.row(db, id);
      if (row.active_mission && row.locked) throw new EconomyFailure('locked');
      const pending = await db.query(
        'SELECT 1 FROM economy_mission_jobs, jsonb_each_text(recipients) r WHERE NOT completed AND r.value=$1 LIMIT 1',
        [id],
      );
      if (pending.rows.length) throw new EconomyFailure('locked');
      // Completed manifests contain room actor IDs; discard the whole completed job.
      // Other participants retain their immutable reward receipt in their own ledgers.
      await db.query(
        'DELETE FROM economy_mission_jobs WHERE completed AND EXISTS (SELECT 1 FROM jsonb_each_text(recipients) r WHERE r.value=$1)',
        [id],
      );
      await db.query('DELETE FROM economy_quarantine WHERE account_id=$1', [id]);
      await db.query('DELETE FROM economy_transactions WHERE account_id=$1', [id]);
      await db.query('DELETE FROM economy_accounts WHERE id=$1', [id]);
    });
  }
  async purgeRetention(): Promise<void> {
    await this.pool.query(
      "DELETE FROM economy_quarantine WHERE created_at < now()-interval '7 days'",
    );
    const expired = await this.pool.query<{ id: string }>(
      "SELECT id FROM economy_accounts WHERE updated_at < now()-interval '180 days' ORDER BY id LIMIT 100",
    );
    for (const { id } of expired.rows) {
      // Recheck inactivity under the same row lock used by authentication and writes.
      await this.deleteInactiveAccount(id);
    }
  }
  private async deleteInactiveAccount(id: string): Promise<void> {
    await this.atomic(async (db) => {
      await db.query('SELECT pg_advisory_xact_lock(13132043)');
      const r = await db.query(
        "SELECT id FROM economy_accounts WHERE id=$1 AND updated_at < now()-interval '180 days' AND (active_mission IS NULL OR mission_lock_until < now()) FOR UPDATE",
        [id],
      );
      if (!r.rows.length) return;
      const pending = await db.query(
        'SELECT 1 FROM economy_mission_jobs, jsonb_each_text(recipients) r WHERE NOT completed AND r.value=$1 LIMIT 1',
        [id],
      );
      if (pending.rows.length) return;
      await db.query(
        'DELETE FROM economy_mission_jobs WHERE completed AND EXISTS (SELECT 1 FROM jsonb_each_text(recipients) r WHERE r.value=$1)',
        [id],
      );
      await db.query('DELETE FROM economy_quarantine WHERE account_id=$1', [id]);
      await db.query('DELETE FROM economy_transactions WHERE account_id=$1', [id]);
      await db.query('DELETE FROM economy_accounts WHERE id=$1', [id]);
    });
  }
  async recoverPending(): Promise<void> {
    if (this.recovering) return;
    this.recovering = true;
    try {
      const jobs = await this.pool.query<{ mission_id: string }>(
        'SELECT mission_id FROM economy_mission_jobs WHERE NOT completed ORDER BY created_at LIMIT 100',
      );
      let failed = false;
      for (const j of jobs.rows) {
        try {
          await this.processJob(j.mission_id);
        } catch {
          failed = true;
        }
      }
      if (failed) throw new Error('Pending settlement requires retry');
    } finally {
      this.recovering = false;
    }
  }
  async close(): Promise<void> {
    await this.pool.end();
  }
}
