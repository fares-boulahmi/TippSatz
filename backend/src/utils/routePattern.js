/**
 * The matched route as a pattern, e.g. "/api/collections/:id" (never the real ids).
 * `req.mountPath` is stamped by mount() in app.js: Express resets req.baseUrl once a request
 * leaves a router (which is exactly when errors are handled), so it cannot be trusted here.
 */
export function routePattern(req) {
  if (!req.route) return "unmatched";
  const pattern = `${req.mountPath || ""}${req.route.path}`;
  return pattern.length > 1 ? pattern.replace(/\/$/, "") : pattern;
}
