import mongoose from "mongoose";
import os from "node:os";
import Activity from "../models/Activity.js";
import Collection from "../models/Collection.js";
import ErrorLog from "../models/ErrorLog.js";
import Event from "../models/Event.js";
import Progress from "../models/Progress.js";
import RequestLog from "../models/RequestLog.js";
import TypingSet from "../models/TypingSet.js";
import User from "../models/User.js";
import { DAY_MS, dayRange, sinceDays } from "../utils/dates.js";
import { HttpError } from "../utils/HttpError.js";
import { clampInt } from "../utils/query.js";
import { track } from "../utils/track.js";

const DAY = { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }; // UTC day bucket
const WPM_BOUNDS = [0, 20, 40, 60, 80, 100, 1000];

// GET /api/owner/overview?days=30
export async function overview(req, res) {
  const days = clampInt(req.query.days, 1, 365, 30);
  const since = sinceDays(days);
  const now = Date.now();
  const sessions = { type: "session_completed", createdAt: { $gte: since } };

  const [
    totalUsers,
    totalCollections,
    totalSets,
    totalSessions,
    newUsers,
    disabledUsers,
    visitors1,
    visitors7,
    visitors30,
    periodRows,
    sessionDays,
    signupDays,
    requestDays,
    topCollections,
    modes,
    wpmRows,
  ] = await Promise.all([
    User.estimatedDocumentCount(),
    Collection.estimatedDocumentCount(),
    TypingSet.estimatedDocumentCount(),
    Event.countDocuments({ type: "session_completed" }),
    User.countDocuments({ createdAt: { $gte: since } }),
    User.countDocuments({ disabled: true }),
    User.countDocuments({ lastSeenAt: { $gte: new Date(now - DAY_MS) } }),
    User.countDocuments({ lastSeenAt: { $gte: new Date(now - 7 * DAY_MS) } }),
    User.countDocuments({ lastSeenAt: { $gte: new Date(now - 30 * DAY_MS) } }),

    Event.aggregate([
      { $match: sessions },
      {
        $group: {
          _id: null,
          sessions: { $sum: 1 },
          users: { $addToSet: "$user" },
          avgWpm: { $avg: "$meta.wpm" },
          avgAccuracy: { $avg: "$meta.accuracy" },
          words: { $sum: "$meta.wordCount" },
          bestWpm: { $max: "$meta.wpm" },
        },
      },
    ]),
    Event.aggregate([
      { $match: sessions },
      {
        $group: {
          _id: DAY,
          sessions: { $sum: 1 },
          users: { $addToSet: "$user" },
          wpm: { $avg: "$meta.wpm" },
        },
      },
      {
        $project: {
          sessions: 1,
          activeUsers: { $size: "$users" },
          avgWpm: { $round: [{ $ifNull: ["$wpm", 0] }, 0] },
        },
      },
    ]),
    User.aggregate([
      { $match: { createdAt: { $gte: since } } },
      { $group: { _id: DAY, signups: { $sum: 1 } } },
    ]),
    RequestLog.aggregate([
      { $match: { createdAt: { $gte: since } } },
      {
        $group: {
          _id: DAY,
          requests: { $sum: 1 },
          errors: { $sum: { $cond: [{ $gte: ["$status", 500] }, 1, 0] } },
          clientErrors: {
            $sum: {
              $cond: [
                {
                  $and: [{ $gte: ["$status", 400] }, { $lt: ["$status", 500] }],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),
    Event.aggregate([
      { $match: { ...sessions, "meta.collectionId": { $exists: true } } },
      {
        $group: {
          _id: "$meta.collectionId",
          sessions: { $sum: 1 },
          users: { $addToSet: "$user" },
          avgWpm: { $avg: "$meta.wpm" },
        },
      },
      { $sort: { sessions: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: "collections",
          localField: "_id",
          foreignField: "_id",
          as: "c",
        },
      },
      {
        $project: {
          sessions: 1,
          learners: { $size: "$users" },
          avgWpm: { $round: [{ $ifNull: ["$avgWpm", 0] }, 0] },
          title: { $ifNull: [{ $first: "$c.title" }, "(deleted)"] },
        },
      },
    ]),
    Event.aggregate([
      { $match: sessions },
      { $group: { _id: "$meta.mode", count: { $sum: 1 } } },
    ]),
    Event.aggregate([
      { $match: sessions },
      {
        $bucket: {
          groupBy: "$meta.wpm",
          boundaries: WPM_BOUNDS,
          default: "other",
          output: { count: { $sum: 1 } },
        },
      },
    ]),
  ]);

  // one row per day, zero-filled
  const byDay = Object.fromEntries(
    dayRange(since).map((date) => [
      date,
      {
        date,
        sessions: 0,
        activeUsers: 0,
        avgWpm: 0,
        signups: 0,
        requests: 0,
        errors: 0,
        clientErrors: 0,
      },
    ]),
  );
  const merge = (rows) =>
    rows.forEach(({ _id, ...r }) => byDay[_id] && Object.assign(byDay[_id], r));
  [sessionDays, signupDays, requestDays].forEach(merge);

  const p = periodRows[0] || {};
  res.json({
    range: { days, since },
    totals: {
      users: totalUsers,
      collections: totalCollections,
      sets: totalSets,
      sessions: totalSessions,
      disabledUsers,
    },
    visitors: { dau: visitors1, wau: visitors7, mau: visitors30 },
    period: {
      newUsers,
      sessions: p.sessions || 0,
      practiceUsers: p.users?.length || 0,
      words: p.words || 0,
      avgWpm: Math.round(p.avgWpm || 0),
      avgAccuracy: Math.round(p.avgAccuracy || 0),
      bestWpm: p.bestWpm || 0,
    },
    series: Object.values(byDay),
    topCollections,
    modes: Object.fromEntries(modes.map((m) => [m._id || "unknown", m.count])),
    wpmBuckets: wpmRows
      .filter((b) => b._id !== "other")
      .map((b) => ({
        label:
          `${b._id}–${WPM_BOUNDS[WPM_BOUNDS.indexOf(b._id) + 1] - 1}`.replace(
            "–999",
            "+",
          ),
        count: b.count,
      })),
  });
}

// GET /api/owner/content
export async function listContent(req, res) {
  const [collections, learners, sessions] = await Promise.all([
    Collection.find()
      .sort({ createdAt: -1 })
      .populate("createdBy", "name email")
      .lean(),
    Progress.aggregate([
      {
        $group: {
          _id: "$collectionId",
          learners: { $sum: 1 },
          completed: { $sum: { $cond: ["$completed", 1, 0] } },
        },
      },
    ]),
    Event.aggregate([
      { $match: { type: "session_completed" } },
      { $group: { _id: "$meta.collectionId", sessions: { $sum: 1 } } },
    ]),
  ]);
  const l = new Map(learners.map((x) => [String(x._id), x]));
  const s = new Map(sessions.map((x) => [String(x._id), x.sessions]));

  res.json(
    collections.map((c) => ({
      _id: c._id,
      title: c.title,
      setsCount: c.setsCount,
      createdAt: c.createdAt,
      createdBy: c.createdBy,
      learners: l.get(String(c._id))?.learners ?? 0,
      completed: l.get(String(c._id))?.completed ?? 0,
      sessions: s.get(String(c._id)) ?? 0,
    })),
  );
}

// DELETE /api/owner/content/:id  -> removes the collection, its sets and every user's progress in it
export async function deleteCollection(req, res) {
  const collection = await Collection.findById(req.params.id);
  if (!collection) throw new HttpError(404, "Collection not found");

  const [sets, progress] = await Promise.all([
    TypingSet.deleteMany({ collectionId: collection._id }),
    Progress.deleteMany({ collectionId: collection._id }),
  ]);
  await collection.deleteOne();

  track("collection_deleted", req.user._id, {
    collectionId: collection._id,
    title: collection.title,
    sets: sets.deletedCount,
    progress: progress.deletedCount,
  });
  res.json({
    ok: true,
    sets: sets.deletedCount,
    progress: progress.deletedCount,
  });
}

// GET /api/owner/system  -> health of the server, the database and the last hour of traffic
export async function system(req, res) {
  const hourAgo = new Date(Date.now() - 3600e3);
  const dayAgo = new Date(Date.now() - DAY_MS);
  const lastHour = { createdAt: { $gte: hourAgo } };

  const [summaryRows, topRoutes, slowRoutes, errors24h, dbStats, counts] =
    await Promise.all([
      RequestLog.aggregate([
        { $match: lastHour },
        {
          $group: {
            _id: null,
            requests: { $sum: 1 },
            avgMs: { $avg: "$durationMs" },
            maxMs: { $max: "$durationMs" },
            serverErrors: {
              $sum: { $cond: [{ $gte: ["$status", 500] }, 1, 0] },
            },
            clientErrors: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $gte: ["$status", 400] },
                      { $lt: ["$status", 500] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            visitors: { $addToSet: "$ip" },
          },
        },
      ]),
      RequestLog.aggregate([
        { $match: lastHour },
        {
          $group: {
            _id: { method: "$method", route: "$route" },
            count: { $sum: 1 },
            avgMs: { $avg: "$durationMs" },
            errors: { $sum: { $cond: [{ $gte: ["$status", 500] }, 1, 0] } },
          },
        },
        { $sort: { count: -1 } },
        { $limit: 10 },
        {
          $project: {
            _id: 0,
            method: "$_id.method",
            route: "$_id.route",
            count: 1,
            errors: 1,
            avgMs: { $round: ["$avgMs", 0] },
          },
        },
      ]),
      RequestLog.aggregate([
        { $match: lastHour },
        {
          $group: {
            _id: { method: "$method", route: "$route" },
            count: { $sum: 1 },
            avgMs: { $avg: "$durationMs" },
          },
        },
        { $match: { count: { $gte: 3 } } },
        { $sort: { avgMs: -1 } },
        { $limit: 5 },
        {
          $project: {
            _id: 0,
            method: "$_id.method",
            route: "$_id.route",
            count: 1,
            avgMs: { $round: ["$avgMs", 0] },
          },
        },
      ]),
      ErrorLog.countDocuments({ createdAt: { $gte: dayAgo } }),
      mongoose.connection.db.command({ dbStats: 1 }),
      Promise.all(
        [
          User,
          Collection,
          TypingSet,
          Progress,
          Activity,
          Event,
          RequestLog,
          ErrorLog,
        ].map(async (M) => [M.modelName, await M.estimatedDocumentCount()]),
      ),
    ]);

  const sum = summaryRows[0] || {
    requests: 0,
    avgMs: 0,
    maxMs: 0,
    serverErrors: 0,
    clientErrors: 0,
    visitors: [],
  };
  let p50 = 0;
  let p95 = 0;
  if (sum.requests) {
    const at = async (q) =>
      (
        await RequestLog.find(lastHour)
          .sort({ durationMs: 1 })
          .skip(Math.min(Math.floor(sum.requests * q), sum.requests - 1))
          .limit(1)
          .select("durationMs")
          .lean()
      )[0]?.durationMs ?? 0;
    [p50, p95] = await Promise.all([at(0.5), at(0.95)]);
  }

  const mb = (n) => Math.round((n / 1024 / 1024) * 10) / 10;
  const mem = process.memoryUsage();
  const states = ["disconnected", "connected", "connecting", "disconnecting"];

  res.json({
    traffic: {
      requests: sum.requests,
      perMinute: Math.round((sum.requests / 60) * 10) / 10,
      avgMs: Math.round(sum.avgMs || 0),
      p50Ms: p50,
      p95Ms: p95,
      maxMs: sum.maxMs || 0,
      serverErrors: sum.serverErrors,
      clientErrors: sum.clientErrors,
      uniqueVisitors: sum.visitors.length,
      errors24h,
    },
    topRoutes,
    slowRoutes,
    process: {
      uptimeSec: Math.round(process.uptime()),
      node: process.version,
      env: process.env.NODE_ENV || "development",
      rssMb: mb(mem.rss),
      heapUsedMb: mb(mem.heapUsed),
      heapTotalMb: mb(mem.heapTotal),
      loadAvg: os.loadavg().map((n) => Math.round(n * 100) / 100),
      cpus: os.cpus().length,
      systemMemFreeMb: mb(os.freemem()),
      systemMemTotalMb: mb(os.totalmem()),
    },
    database: {
      state: states[mongoose.connection.readyState] || "unknown",
      name: mongoose.connection.name,
      collections: dbStats.collections,
      documents: dbStats.objects,
      dataMb: mb(dbStats.dataSize),
      storageMb: mb(dbStats.storageSize),
      indexMb: mb(dbStats.indexSize),
      counts: Object.fromEntries(counts),
    },
  });
}
