import { AppError } from '@da-hanh/shared';
import { z } from 'zod';

const schema = z.object({
  VITE_SERVER_URL: z
    .url()
    .refine((value) => {
      const url = new URL(value);
      return (
        ['http:', 'https:'].includes(url.protocol) &&
        !url.username &&
        !url.password &&
        url.pathname === '/' &&
        !url.search &&
        !url.hash
      );
    })
    .default('http://localhost:2567'),
  VITE_LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
});

export function parseClientEnv(values: Record<string, unknown>) {
  const parsed = schema.safeParse(values);
  if (!parsed.success) {
    throw new AppError(
      'CONFIG_INVALID',
      `Invalid client configuration: ${parsed.error.issues.map((issue) => issue.path.join('.')).join(', ')}`,
    );
  }
  return parsed.data;
}
