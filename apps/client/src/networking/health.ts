import { healthSchema, type HealthResponse } from '@da-hanh/protocol';
import { AppError } from '@da-hanh/shared';

/** Transport and validation stay outside React and the UI store. */
export async function checkServerHealth(
  origin: string,
  signal: AbortSignal,
): Promise<HealthResponse> {
  const response = await fetch(new URL('/health', origin), { signal });
  if (!response.ok) throw new AppError('SERVER_UNAVAILABLE', 'Server health check failed');
  const parsed = healthSchema.safeParse(await response.json());
  if (!parsed.success) throw new AppError('PROTOCOL_MISMATCH', 'Unexpected health response');
  return parsed.data;
}
