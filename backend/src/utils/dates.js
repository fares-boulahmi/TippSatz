export const DAY_MS = 864e5;

export const isoDay = (d) => d.toISOString().slice(0, 10);

/** 00:00 UTC of the first day of a window that ends today (inclusive). */
export function sinceDays(days) {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return new Date(d.getTime() - (days - 1) * DAY_MS);
}

/** ['2026-11-01', ..., today] */
export function dayRange(since) {
  const end = new Date();
  end.setUTCHours(0, 0, 0, 0);
  const out = [];
  for (let t = since.getTime(); t <= end.getTime(); t += DAY_MS)
    out.push(isoDay(new Date(t)));
  return out;
}
