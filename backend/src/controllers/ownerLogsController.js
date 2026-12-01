import mongoose from "mongoose";
import ErrorLog from "../models/ErrorLog.js";
import Event from "../models/Event.js";
import RequestLog from "../models/RequestLog.js";
import {
  clampInt,
  escapeRegex,
  pageParams,
  pageResult,
} from "../utils/query.js";

// 'all' | '2xx' | '4xx' | '404' ...  ->  Mongo condition for the status field
function statusCondition(s) {
  if (/^[1-5]xx$/.test(s)) {
    const n = Number(s[0]) * 100;
    return { $gte: n, $lt: n + 100 };
  }
  return /^\d{3}$/.test(s) ? Number(s) : null;
}

async function list(Model, filter, req, populate = "name email") {
  const paging = pageParams(req, 50);
  const [items, total] = await Promise.all([
    Model.find(filter)
      .sort({ createdAt: -1 })
      .skip(paging.skip)
      .limit(paging.limit)
      .populate("user", populate)
      .lean(),
    Model.countDocuments(filter),
  ]);
  return pageResult(items, total, paging);
}

const userFilter = (req, filter) => {
  if (req.query.user && mongoose.isValidObjectId(req.query.user))
    filter.user = req.query.user;
};

// GET /api/owner/logs/requests?status=5xx&method=GET&route=collections&slow=500&user=<id>
export async function requestLogs(req, res) {
  const filter = {};
  const status = statusCondition(String(req.query.status || ""));
  if (status) filter.status = status;
  if (req.query.method) filter.method = String(req.query.method).toUpperCase();
  if (req.query.route)
    filter.route = new RegExp(escapeRegex(req.query.route), "i");
  if (req.query.slow)
    filter.durationMs = { $gte: clampInt(req.query.slow, 1, 60000, 500) };
  userFilter(req, filter);
  res.json(await list(RequestLog, filter, req));
}

// GET /api/owner/logs/errors
export async function errorLogs(req, res) {
  const filter = {};
  if (req.query.route)
    filter.route = new RegExp(escapeRegex(req.query.route), "i");
  userFilter(req, filter);
  res.json(await list(ErrorLog, filter, req));
}

// DELETE /api/owner/logs/errors  -> "mark all as seen"
export async function clearErrorLogs(req, res) {
  const { deletedCount } = await ErrorLog.deleteMany({});
  res.json({ ok: true, deleted: deletedCount });
}

// GET /api/owner/logs/events?type=session_completed&user=<id>
export async function eventLogs(req, res) {
  const filter = {};
  if (req.query.type) filter.type = String(req.query.type);
  userFilter(req, filter);
  res.json(await list(Event, filter, req));
}

// GET /api/owner/logs/event-types  -> for the filter dropdown
export async function eventTypes(req, res) {
  res.json(await Event.distinct("type"));
}
