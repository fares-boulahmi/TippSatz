import ErrorLog from "../models/ErrorLog.js";
import { routePattern } from "../utils/routePattern.js";

export function notFound(req, res) {
  res
    .status(404)
    .json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err.name === "ValidationError") {
    return res.status(400).json({
      message: Object.values(err.errors)
        .map((e) => e.message)
        .join(", "),
    });
  }
  if (err.name === "CastError")
    return res.status(400).json({ message: "Invalid id" });

  const status = err.status || 500;
  if (status >= 500) {
    console.error(err);
    ErrorLog.create({
      message: err.message,
      stack: String(err.stack || "").slice(0, 4000),
      status,
      method: req.method,
      route: req.route ? routePattern(req) : req.originalUrl.split("?")[0],
      user: req.user?._id ?? null,
    }).catch(() => {});
  }
  res.status(status).json({
    message: status >= 500 ? "Server error" : err.message,
    ...err.extra,
  });
}
