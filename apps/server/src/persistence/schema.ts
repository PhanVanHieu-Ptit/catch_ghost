/** SQL migrations are append-only. A transaction + advisory lock serializes startup across hosts. */
export const migrations = [
  `CREATE TABLE economy_accounts (
    id uuid PRIMARY KEY, token_hash text NOT NULL UNIQUE,
    save jsonb NOT NULL CHECK (save->>'schemaVersion' = '2'),
    backup jsonb, active_mission text, mission_lock_until timestamptz, updated_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE TABLE economy_transactions (
    sequence bigserial PRIMARY KEY, account_id uuid NOT NULL REFERENCES economy_accounts(id),
    transaction_id text NOT NULL, save jsonb NOT NULL,
    UNIQUE(account_id, transaction_id)
  );
  CREATE TABLE economy_quarantine (
    id bigserial PRIMARY KEY, account_id uuid NOT NULL REFERENCES economy_accounts(id),
    data jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE TABLE economy_mission_jobs (
    mission_id text PRIMARY KEY, manifest jsonb NOT NULL, recipients jsonb NOT NULL,
    completed boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now()
  );`,
];
