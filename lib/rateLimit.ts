// In-memory store. This resets on every serverless cold start, so it is a
// soft limit, not a hard guarantee — acceptable because this path is
// disabled by default (see ENABLE_SHARED_API_KEY in Global Constraints).
interface RateLimitEntry {
  count: number;
  date: string;
}

const store = new Map<string, RateLimitEntry>();
const DAILY_LIMIT = 3;

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function isRateLimited(ip: string): boolean {
  const entry = store.get(ip);
  if (!entry || entry.date !== todayKey()) return false;
  return entry.count >= DAILY_LIMIT;
}

export function recordRequest(ip: string): void {
  const today = todayKey();
  const entry = store.get(ip);
  if (!entry || entry.date !== today) {
    store.set(ip, { count: 1, date: today });
    return;
  }
  entry.count += 1;
}

export function resetRateLimitStore(): void {
  store.clear();
}
