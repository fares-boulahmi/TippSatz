import { OAuth2Client } from "google-auth-library";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { HttpError } from "../utils/HttpError.js";
import { track } from "../utils/track.js";

const googleClient = new OAuth2Client();

const signToken = (user) =>
  jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });

const ownerEmails = () =>
  (process.env.OWNER_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

// POST /api/auth/google  { credential }  <- the Google ID token from the frontend button
export async function googleLogin(req, res) {
  const { credential } = req.body;
  if (!credential) throw new HttpError(400, "Missing Google credential");

  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    payload = ticket.getPayload();
  } catch {
    throw new HttpError(401, "Google sign-in could not be verified");
  }

  const email = (payload.email || "").toLowerCase();
  const isOwner =
    payload.email_verified === true && ownerEmails().includes(email);

  const existing = await User.findOne({ googleId: payload.sub });
  if (existing?.disabled)
    throw new HttpError(403, "This account has been disabled");

  const now = new Date();
  const set = {
    email,
    name: payload.name || "",
    picture: payload.picture || "",
    lastLoginAt: now,
    lastSeenAt: now,
  };
  if (isOwner) set.role = "owner";

  // First login creates the user (role defaults to 'admin'), later logins refresh the profile.
  const user = await User.findOneAndUpdate(
    { googleId: payload.sub },
    { $set: set, $inc: { loginCount: 1 } },
    { upsert: true, new: true },
  );

  // Removed from OWNER_EMAILS -> no longer an owner
  if (!isOwner && user.role === "owner") {
    user.role = "admin";
    await user.save();
  }

  if (!existing) track("signup", user._id, { email });
  track("login", user._id);

  res.json({ token: signToken(user), user });
}

// GET /api/auth/me
export function me(req, res) {
  res.json(req.user);
}
