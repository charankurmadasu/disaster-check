const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 30;

const ipHits = new Map<string, number[]>();

export function checkRateLimit(ip: string): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const hits = (ipHits.get(ip) ?? []).filter((ts) => now - ts < WINDOW_MS);
  if (hits.length >= MAX_REQUESTS_PER_WINDOW) {
    ipHits.set(ip, hits);
    return { allowed: false, remaining: 0 };
  }
  hits.push(now);
  ipHits.set(ip, hits);
  return { allowed: true, remaining: MAX_REQUESTS_PER_WINDOW - hits.length };
}

export function getClientIp(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return request.headers.get('x-real-ip') ?? 'local';
}
