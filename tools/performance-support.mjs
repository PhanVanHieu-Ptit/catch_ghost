/** Nearest-rank percentiles. Keep raw samples alongside summaries in evidence. */
export function distribution(values) {
  if (!values.length) return null;
  if (values.some((value) => !Number.isFinite(value) || value < 0))
    throw new Error('Expected finite, nonnegative observations');
  const sorted = [...values].sort((a, b) => a - b);
  const percentile = (fraction) => sorted[Math.max(0, Math.ceil(sorted.length * fraction) - 1)];
  return {
    samples: values.length,
    mean: values.reduce((sum, value) => sum + value, 0) / values.length,
    p50: percentile(0.5),
    p75: percentile(0.75),
    p95: percentile(0.95),
    max: sorted.at(-1),
  };
}

/** CDP completed bytes include headers; pending bodies remain a lower bound. */
export class TransferLedger {
  requests = new Map();
  request(id, url) {
    this.requests.set(id, { url, encodedBytes: 0, decodedBytes: 0, finished: false });
  }
  response(id, response) {
    const item = this.requests.get(id);
    if (!item) return;
    const headers = Object.fromEntries(
      Object.entries(response.headers).map(([key, value]) => [key.toLowerCase(), value]),
    );
    Object.assign(item, {
      status: response.status,
      contentType: response.mimeType,
      encoding: headers['content-encoding'] ?? 'identity',
      fromCache: Boolean(response.fromDiskCache || response.fromServiceWorker || item.fromCache),
    });
  }
  data(id, encoded, decoded) {
    const item = this.requests.get(id);
    if (!item) return;
    item.encodedBytes += encoded;
    item.decodedBytes += decoded;
  }
  finish(id, encoded) {
    const item = this.requests.get(id);
    if (item) Object.assign(item, { encodedBytes: encoded, finished: true });
  }
  cached(id) {
    const item = this.requests.get(id);
    if (item) item.fromCache = true;
  }
  fail(id, error) {
    const item = this.requests.get(id);
    if (item) Object.assign(item, { error, finished: true });
  }
  snapshot() {
    const requests = [...this.requests.values()].map((item) => ({ ...item }));
    return {
      requestCount: requests.length,
      encodedTransferBytes: requests.reduce((sum, item) => sum + item.encodedBytes, 0),
      decodedBodyBytes: requests.reduce((sum, item) => sum + item.decodedBytes, 0),
      pendingCount: requests.filter((item) => !item.finished).length,
      compressionObserved: requests.some((item) => ['gzip', 'br'].includes(item.encoding)),
      requests,
    };
  }
}
