export const clampInt = (v, min, max, fallback) => {
  const n = parseInt(v, 10);
  return Number.isNaN(n) ? fallback : Math.min(Math.max(n, min), max);
};

export const escapeRegex = (s) =>
  String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** ?page=2&limit=50 -> { page, limit, skip } */
export function pageParams(req, defaultLimit = 25, maxLimit = 100) {
  const page = clampInt(req.query.page, 1, 100000, 1);
  const limit = clampInt(req.query.limit, 1, maxLimit, defaultLimit);
  return { page, limit, skip: (page - 1) * limit };
}

export const pageResult = (items, total, { page, limit }) => ({
  items,
  total,
  page,
  pages: Math.max(1, Math.ceil(total / limit)),
});
