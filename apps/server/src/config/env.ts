import { AppError } from '@da-hanh/shared';
import { z } from 'zod';

const schema = z
  .object({
    DATABASE_URL: z
      .url()
      .refine((value) => {
        try {
          return ['postgres:', 'postgresql:'].includes(new URL(value).protocol);
        } catch {
          return false;
        }
      })
      .optional(),
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    HOST: z.string().min(1).default('127.0.0.1'),
    PORT: z.coerce.number().int().min(1).max(65535).default(2567),
    LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
    ALLOWED_ORIGINS: z
      .string()
      .optional()
      .transform((value) => value?.split(',').map((v) => v.trim()))
      .pipe(
        z
          .array(
            z.url().refine((value) => {
              try {
                const url = new URL(value);
                return ['http:', 'https:'].includes(url.protocol) && url.origin === value;
              } catch {
                return false;
              }
            }),
          )
          .min(1)
          .optional(),
      ),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production' && !env.DATABASE_URL)
      ctx.addIssue({
        code: 'custom',
        path: ['DATABASE_URL'],
        message: 'Production requires durable persistence',
      });
    if (
      env.NODE_ENV === 'production' &&
      (!env.ALLOWED_ORIGINS || env.ALLOWED_ORIGINS.some((v) => !v.startsWith('https://')))
    )
      ctx.addIssue({
        code: 'custom',
        path: ['ALLOWED_ORIGINS'],
        message: 'Production requires HTTPS origins',
      });
  });

export function parseServerEnv(values: Record<string, string | undefined>) {
  const result = schema.safeParse(values);
  if (!result.success) {
    throw new AppError(
      'CONFIG_INVALID',
      `Invalid server configuration: ${result.error.issues.map((issue) => issue.path.join('.')).join(', ')}`,
    );
  }
  return result.data;
}
