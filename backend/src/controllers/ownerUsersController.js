import Activity from "../models/Activity.js";
import Event from "../models/Event.js";
import Progress from "../models/Progress.js";
import User from "../models/User.js";
import { HttpError } from "../utils/HttpError.js";
import { escapeRegex, pageParams, pageResult } from "../utils/query.js";
import { track } from "../utils/track.js";

const SORTS = {
  created: "-createdAt",
  seen: "-lastSeenAt",
  logins: "-loginCount",
  name: "name",
};

// GET /api/owner/users?q=&role=&status=&sort=&page=&limit=
export async function listUsers(req, res) {
  const paging = pageParams(req, 20);
  const filter = {};
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(req.query.q), "i");
    filter.$or = [{ name: rx }, { email: rx }];
  }
  if (["owner", "admin", "user"].includes(req.query.role))
    filter.role = req.query.role;
  if (req.query.status === "disabled") filter.disabled = true;
  if (req.query.status === "active") filter.disabled = false;

  const [users, total] = await Promise.all([
    User.find(filter)
      .sort(SORTS[req.query.sort] || SORTS.created)
      .skip(paging.skip)
      .limit(paging.limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  // practice totals for just the users on this page
  const stats = await Activity.aggregate([
    { $match: { user: { $in: users.map((u) => u._id) } } },
    {
      $group: {
        _id: "$user",
        sessions: { $sum: "$sessions" },
        words: { $sum: "$words" },
        activeDays: { $sum: 1 },
        bestWpm: { $max: "$bestWpm" },
        lastPractice: { $max: "$date" },
      },
    },
  ]);
  const byUser = new Map(stats.map(({ _id, ...s }) => [String(_id), s]));

  res.json(
    pageResult(
      users.map((u) => ({
        ...u,
        stats: byUser.get(String(u._id)) || {
          sessions: 0,
          words: 0,
          activeDays: 0,
          bestWpm: 0,
          lastPractice: null,
        },
      })),
      total,
      paging,
    ),
  );
}

// GET /api/owner/users/:id
export async function getUser(req, res) {
  const user = await User.findById(req.params.id).lean();
  if (!user) throw new HttpError(404, "User not found");

  const [activity, progress, events, totals] = await Promise.all([
    Activity.find({ user: user._id })
      .sort({ date: -1 })
      .limit(370)
      .select("date sessions words chars bestWpm -_id")
      .lean(),
    Progress.find({ user: user._id })
      .populate("collectionId", "title setsCount")
      .populate("currentSet", "position title")
      .sort({ updatedAt: -1 })
      .lean(),
    Event.find({ user: user._id }).sort({ createdAt: -1 }).limit(25).lean(),
    Event.aggregate([
      { $match: { user: user._id, type: "session_completed" } },
      {
        $group: {
          _id: null,
          sessions: { $sum: 1 },
          avgWpm: { $avg: "$meta.wpm" },
          avgAccuracy: { $avg: "$meta.accuracy" },
          bestWpm: { $max: "$meta.wpm" },
        },
      },
    ]),
  ]);

  const t = totals[0] || {};
  res.json({
    user,
    activity,
    progress,
    events,
    totals: {
      sessions: t.sessions || 0,
      avgWpm: Math.round(t.avgWpm || 0),
      avgAccuracy: Math.round(t.avgAccuracy || 0),
      bestWpm: t.bestWpm || 0,
    },
  });
}

// The owner can never change another owner or himself (owners come from OWNER_EMAILS)
async function findManageable(req) {
  const target = await User.findById(req.params.id);
  if (!target) throw new HttpError(404, "User not found");
  if (target.role === "owner")
    throw new HttpError(403, "Owners are managed through OWNER_EMAILS");
  if (target._id.equals(req.user._id))
    throw new HttpError(403, "You cannot change your own account");
  return target;
}

// PATCH /api/owner/users/:id/role  { role: 'admin' | 'user' }
export async function setRole(req, res) {
  const target = await findManageable(req);
  const { role } = req.body;
  if (!["admin", "user"].includes(role))
    throw new HttpError(400, "role must be 'admin' or 'user'");

  target.role = role;
  await target.save();
  track("role_changed", req.user._id, { target: target._id, role });
  res.json(target);
}

// PATCH /api/owner/users/:id/status  { disabled: boolean }
export async function setStatus(req, res) {
  const target = await findManageable(req);
  if (typeof req.body.disabled !== "boolean")
    throw new HttpError(400, "disabled must be true or false");

  target.disabled = req.body.disabled;
  await target.save();
  track(target.disabled ? "user_disabled" : "user_enabled", req.user._id, {
    target: target._id,
    email: target.email,
  });
  res.json(target);
}
