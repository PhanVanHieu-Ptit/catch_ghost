import { createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { sessionRequestSchema, sessionResponseSchema, type PlayerSession } from '@da-hanh/protocol';
import { SafetyService } from '../security/SafetyService.js';

/** Process-local guest authentication. No client-selected identity or authority fields. */
export class SessionManager {
  private readonly secret = randomBytes(32);
  private readonly bindings = new Map<string, { roomId: string; playerId: string }>();
  constructor(
    private readonly ttlSeconds: number,
    readonly safety = new SafetyService(),
  ) {}
  issue(input: unknown): PlayerSession {
    const request = sessionRequestSchema.parse(input);
    if (request.token) {
      const session = this.authenticate(request.token);
      return session;
    }
    const claims = {
      id: randomUUID(),
      name: request.name,
      expiresAt: Date.now() + this.ttlSeconds * 1000,
    };
    const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
    this.safety.register(claims.id, claims.expiresAt);
    return { ...claims, token: `${payload}.${this.sign(payload)}` };
  }
  private sign(payload: string): string {
    return createHmac('sha256', this.secret).update(payload).digest('base64url');
  }
  authenticate(token: unknown): PlayerSession {
    if (typeof token !== 'string' || token.length > 512) throw new Error('Invalid session');
    const [payload, signature, extra] = token.split('.');
    if (!payload || !signature || extra) throw new Error('Invalid session');
    const expected = Buffer.from(this.sign(payload)),
      actual = Buffer.from(signature);
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual))
      throw new Error('Invalid session');
    const session = sessionResponseSchema.parse({
      ...JSON.parse(Buffer.from(payload, 'base64url').toString()),
      token,
    });
    if (session.expiresAt <= Date.now()) throw new Error('Session expired');
    this.safety.register(session.id, session.expiresAt);
    return session;
  }
  bind(id: string, roomId: string, playerId: string): void {
    if (this.bindings.has(id)) throw new Error('Session already in a room');
    this.bindings.set(id, { roomId, playerId });
  }
  release(id: string, roomId: string, playerId: string): void {
    const binding = this.bindings.get(id);
    if (binding?.roomId === roomId && binding.playerId === playerId) this.bindings.delete(id);
  }
}
