import { describe, expect, it } from 'vitest';
import { AppError, createLogger, toError, type LogRecord } from './index.js';

describe('structured logging', () => {
  it('filters noisy events and redacts credential fields without changing input', () => {
    const records: LogRecord[] = [];
    const log = createLogger('test', 'info', (record) => records.push(record));
    const fields = {
      requestId: 'req-1',
      accessToken: 'sensitive',
      password: 'hidden',
      databaseUrl: 'postgresql://user:secret@localhost/db',
      email: 'private@example.com',
      message: 'raw error',
      payload: 'raw command',
    };
    log('debug', 'ignored');
    log('warn', 'connection.failed', fields);
    expect(records).toEqual([
      {
        level: 'warn',
        scope: 'test',
        event: 'connection.failed',
        fields: {
          requestId: 'req-1',
          accessToken: '[REDACTED]',
          password: '[REDACTED]',
          databaseUrl: '[REDACTED]',
          email: '[REDACTED]',
          message: '[REDACTED]',
          payload: '[REDACTED]',
        },
      },
    ]);
    expect(fields.accessToken).toBe('sensitive');
  });
  it('normalizes thrown values without exposing arbitrary objects', () => {
    const error = new AppError('CONFIG_INVALID', 'Invalid configuration');
    expect(toError(error)).toBe(error);
    expect(toError({ secret: 'hidden' }).message).toBe('Unknown error');
  });
});
