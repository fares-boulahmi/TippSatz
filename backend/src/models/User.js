import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    googleId: { type: String, required: true, unique: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    name: { type: String, default: "" },
    picture: { type: String, default: "" },
    // Proof of concept: everybody is an admin. Flip the default to 'user' later.
    // owner = the website owner (set from OWNER_EMAILS at login, never from the UI)
    // admin = can create collections/sets (everybody by default in this proof of concept)
    // user  = practice only
    role: { type: String, enum: ["owner", "admin", "user"], default: "user" },
    disabled: { type: Boolean, default: false }, // blocked by the owner

    loginCount: { type: Number, default: 0 },
    lastLoginAt: { type: Date, default: null },
    lastSeenAt: { type: Date, default: null }, // refreshed at most every 5 minutes by requireAuth
  },
  { timestamps: true },
);

userSchema.index({ createdAt: -1 });
userSchema.index({ lastSeenAt: -1 });

export default mongoose.model("User", userSchema);
