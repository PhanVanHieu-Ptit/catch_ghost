export const PROTOCOL_VERSION = 1;
export * from './multiplayer.js';
export * from './network.js';
export * from './map.js';
export type Locale = 'vi' | 'en';

export interface Vector3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface SimulationConfig {
  readonly fixedStepHz: number;
  readonly maxCatchupSteps: number;
}

export interface Disposable {
  dispose(): void;
}

export class AppError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'AppError';
  }
}

export function toError(value: unknown): Error {
  return value instanceof Error ? value : new AppError('UNKNOWN_ERROR', 'Unknown error');
}

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';
export type LogFields = Readonly<Record<string, string | number | boolean | null>>;
export interface LogRecord {
  readonly level: LogLevel;
  readonly scope: string;
  readonly event: string;
  readonly fields: LogFields;
}
export type Logger = (level: LogLevel, event: string, fields?: LogFields) => void;

const priorities: Record<LogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3 };

/** The platform owns timestamps, output and storage. Never pass raw payloads or secrets. */
export function createLogger(
  scope: string,
  minimumLevel: LogLevel,
  sink: (record: LogRecord) => void,
): Logger {
  return (level, event, fields = {}) => {
    if (priorities[level] < priorities[minimumLevel]) return;
    const safeFields = Object.fromEntries(
      Object.entries(fields).map(([key, value]) => [
        key,
        /password|secret|token|authorization|cookie|database|dsn|payload|message|email|session|ipaddress/i.test(
          key,
        )
          ? '[REDACTED]'
          : value,
      ]),
    );
    sink({ level, scope, event, fields: safeFields });
  };
}
export * from './artifacts.js';
export * from './ghosts.js';
export * from './capture.js';
export * from './anomaly.js';
export * from './inventory.js';
export * from './missions.js';
export * from './characters.js';
export * from './base.js';
export * from './economy.js';

export * from './cooperation.js';

export * from './content-packs.js';

export * from './story.js';
export * from './lite.js';
export * from './mini2d.js';
export * from './mini2d-story.js';
