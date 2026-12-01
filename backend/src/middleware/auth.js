import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { HttpError } from "../utils/HttpError.js";

const SEEN_EVERY_MS = 5 * 60 * 1000;

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) throw new HttpError(401, "Not authenticated");

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw new HttpError(401, "Invalid or expired token");
  }

  const user = await User.findById(payload.id);
  if (!user) throw new HttpError(401, "User no longer exists");
  if (user.disabled) throw new HttpError(403, "This account has been disabled");

  // "last seen", throttled so it is not a write on every request
  if (
    !user.lastSeenAt ||
    Date.now() - user.lastSeenAt.getTime() > SEEN_EVERY_MS
  ) {
    User.updateOne({ _id: user._id }, { lastSeenAt: new Date() }).catch(
      () => {},
    );
  }

  req.user = user;
  next();
}

export function requireAdmin(req, res, next) {
  if (!["admin", "owner"].includes(req.user.role))
    throw new HttpError(403, "Admins only");
  next();
}

export function requireOwner(req, res, next) {
  if (req.user.role !== "owner") throw new HttpError(403, "Owner only");
  next();
}
