/**
 * Counts tries in a rolling window. The tries of the window before still count, less
 * and less as time passes. A count that simply starts again every minute would let
 * someone send double by trying just before and just after that moment.
 */
export class RollingLimit {
  private counts = new Map<string, { start: number; now: number; before: number; length: number }>();

  allow(key: string, limit: number, length: number, time = Date.now()): boolean {
    if (this.counts.size > 20_000) for (const [k, c] of this.counts) if (time - c.start > 2 * c.length) this.counts.delete(k);
    if (this.counts.size > 50_000) this.counts.clear();
    let c = this.counts.get(key);
    if (!c || time - c.start >= 2 * length) this.counts.set(key, c = { start: time, now: 0, before: 0, length });
    else if (time - c.start >= length) Object.assign(c, { start: c.start + length, before: c.now, now: 0 });
    const used = c.now + c.before * (1 - (time - c.start) / length);
    if (used + 1 > limit) return false;
    c.now++;
    return true;
  }
}
