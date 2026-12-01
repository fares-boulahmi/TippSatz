import crypto from "node:crypto";
import RequestLog from "../models/RequestLog.js";
import { routePattern } from "../utils/routePattern.js";

const hashIp = (ip) =>
  crypto
    .createHash("sha256")
    .update(`${ip}${process.env.JWT_SECRET}`)
    .digest("hex")
    .slice(0, 16);

/** Logs one RequestLog row per finished API request. The owner console's own calls are skipped. */
export function requestLogger(req, res, next) {
  const start = process.hrtime.bigint();

  res.on("finish", () => {
    const url = req.originalUrl;
    if (
      !url.startsWith("/api") ||
      url.startsWith("/api/health") ||
      url.startsWith("/api/owner")
    )
      return;

    RequestLog.create({
      method: req.method,
      route: routePattern(req),
      status: res.statusCode,
      durationMs: Math.round(Number(process.hrtime.bigint() - start) / 1e6),
      user: req.user?._id ?? null,
      ip: hashIp(req.ip),
      userAgent: (req.get("user-agent") || "").slice(0, 200),
    }).catch(() => {});
  });

  next();
}
