/** One piece of the glowing line: it starts at (along, across) and moves on by (length, shift). */
export interface Curve { along: number; across: number; length: number; shift: number }

/**
 * Where the line is, at every step along its way. Each curve leaves and arrives level, with its two handles halfway:
 * along = length(1.5t(1 - t) + t^3), across = shift(3t^2 - 2t^3).
 * Asking the browser instead (getPointAtLength) froze the page for seconds.
 */
export function sampleCurves(curves: Curve[], end: number, points: number) {
  const places = new Float32Array(points + 1);
  for (let i = 0, j = 0; i <= points; i++) {
    const want = (end * i) / points;
    while (j < curves.length - 1 && curves[j].along + curves[j].length < want) j++;
    const c = curves[j], part = Math.min(1, Math.max(0, (want - c.along) / c.length));
    let low = 0, high = 1;
    for (let n = 0; n < 14; n++) { const t = (low + high) / 2; if (1.5 * t * (1 - t) + t * t * t < part) low = t; else high = t; }
    const t = (low + high) / 2;
    places[i] = c.across + c.shift * t * t * (3 - 2 * t);
  }
  return places;
}

/** The place between two steps. */
export function placeAt(places: Float32Array, end: number, at: number): number {
  const last = places.length - 1, f = Math.min(1, Math.max(0, at / end)) * last, i = Math.min(last - 1, Math.floor(f));
  return places[i] + (places[i + 1] - places[i]) * (f - i);
}
