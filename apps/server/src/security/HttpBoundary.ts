import { Server, type IncomingMessage, type ServerResponse } from 'node:http';
import type { Duplex } from 'node:stream';
import { RateLimiter } from './RateLimiter.js';

export const developmentOrigins = ['http://localhost:5173', 'http://127.0.0.1:5173'];

/** Runs before Colyseus' body pre-reader. Does not trust forwarded IP headers. */
export class HttpBoundary extends Server {
  private readonly requests = new RateLimiter(120, 2);
  private readonly writes = new RateLimiter(60, 1);
  private readonly upgrades = new RateLimiter(30, 0.5);
  constructor(private readonly origins: readonly string[]) {
    super({ maxHeaderSize: 8192, requestTimeout: 10000, headersTimeout: 10000 });
    let maintenance: ReturnType<typeof setInterval> | undefined;
    this.on('listening', () => {
      maintenance = setInterval(() => {
        for (const limiter of [this.requests, this.writes, this.upgrades]) limiter.prune();
      }, 60000);
      maintenance.unref();
    });
    this.on('close', () => {
      if (maintenance) clearInterval(maintenance);
      for (const limiter of [this.requests, this.writes, this.upgrades]) limiter.clear();
    });
  }
  override emit(event: string, ...args: unknown[]): boolean {
    if (event !== 'request' && event !== 'upgrade') return super.emit(event, ...args);
    const req = args[0] as IncomingMessage;
    const origin = req.headers.origin;
    const peer = req.socket.remoteAddress ?? 'unknown';
    const status =
      origin !== undefined && !this.origins.includes(origin)
        ? 403
        : !(event === 'upgrade' ? this.upgrades : this.requests).accept(peer)
          ? 429
          : event === 'request' && req.method === 'POST' && !this.writes.accept(peer)
            ? 429
            : event === 'request' && Number(req.headers['content-length'] ?? 0) > 4096
              ? 413
              : 0;
    if (status) {
      if (event === 'request') {
        const res = args[1] as ServerResponse;
        res.writeHead(status, { connection: 'close', 'cache-control': 'no-store' });
        res.end('Request rejected');
      } else {
        const socket = args[1] as Duplex;
        socket.end(`HTTP/1.1 ${status} Rejected\r\nConnection: close\r\n\r\n`);
      }
      return true;
    }
    if (event === 'request') {
      const res = args[1] as ServerResponse;
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      let bytes = 0;
      req.on('data', (chunk: Buffer | string) => {
        bytes += typeof chunk === 'string' ? Buffer.byteLength(chunk) : chunk.length;
        if (bytes > 4096) {
          if (!res.headersSent) res.writeHead(413, { connection: 'close' });
          res.end('Request rejected');
          req.destroy();
        }
      });
    }
    return super.emit(event, ...args);
  }
}
