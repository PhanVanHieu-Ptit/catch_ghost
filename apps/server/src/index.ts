import 'dotenv/config';
import { PostgresEconomy } from './persistence/PostgresEconomy.js';
import { createLogger, toError } from '@da-hanh/shared';
import { parseServerEnv } from './config/env.js';
import { createGameServer, listen } from './server.js';

const bootstrapLog = createLogger('server', 'info', (record) => {
  console.log(JSON.stringify({ time: new Date().toISOString(), ...record }));
});

try {
  const env = parseServerEnv(process.env);
  const log = createLogger('server', env.LOG_LEVEL, (record) => {
    console.log(JSON.stringify({ time: new Date().toISOString(), ...record }));
  });
  const persistence = env.DATABASE_URL ? new PostgresEconomy(env.DATABASE_URL) : undefined;
  if (persistence) {
    try {
      await persistence.migrate();
    } catch (error) {
      await persistence.close();
      throw error;
    }
    await persistence.recoverPending().catch(() => log('error', 'persistence.retry_failed'));
    await persistence.purgeRetention().catch(() => log('error', 'persistence.retention_failed'));
  }
  const worker = persistence
    ? setInterval(() => {
        void persistence.recoverPending().catch(() => log('error', 'persistence.retry_failed'));
      }, 5000)
    : undefined;
  const retentionWorker = persistence
    ? setInterval(() => {
        void persistence.purgeRetention().catch(() => log('error', 'persistence.retention_failed'));
      }, 3600000)
    : undefined;
  const server = createGameServer(
    env.NODE_ENV !== 'production',
    persistence,
    undefined,
    env.ALLOWED_ORIGINS,
  );
  let stopping = false;
  const shutdown = async (reason: string, failed = false) => {
    if (stopping) return;
    stopping = true;
    log(failed ? 'error' : 'info', 'server.stopping', { reason });
    const deadline = setTimeout(() => process.exit(1), 10_000);
    deadline.unref();
    if (worker) clearInterval(worker);
    if (retentionWorker) clearInterval(retentionWorker);
    await server.gracefullyShutdown(false);
    await persistence?.close();
    clearTimeout(deadline);
    process.exitCode = failed ? 1 : 0;
  };
  process.once('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.once('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
  process.once('uncaughtException', (error) => {
    log('error', 'server.uncaught_exception', { name: error.name });
    void shutdown('uncaughtException', true);
  });
  process.once('unhandledRejection', (error: unknown) => {
    log('error', 'server.unhandled_rejection', { name: toError(error).name });
    void shutdown('unhandledRejection', true);
  });
  try {
    await listen(server, env.PORT, env.HOST);
    log('info', 'server.started', {
      host: env.HOST,
      port: env.PORT,
      diagnostics: env.NODE_ENV !== 'production',
    });
  } catch (error) {
    log('error', 'server.listen_failed', { name: toError(error).name });
    await shutdown('listenFailed', true);
  }
} catch (error) {
  bootstrapLog('error', 'server.bootstrap_failed', { name: toError(error).name });
  process.exitCode = 1;
}
