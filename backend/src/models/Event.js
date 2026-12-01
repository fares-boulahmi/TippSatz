import mongoose from "mongoose";
import { RETENTION_DAYS } from "../config/constants.js";

const { Schema } = mongoose;

// Business events: signup, login, collection_created, set_created, session_completed, ...
// Always written through utils/track.js
const eventSchema = new Schema(
  {
    type: { type: String, required: true },
    user: { type: Schema.Types.ObjectId, ref: "User", default: null },
    meta: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

eventSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: RETENTION_DAYS.events * 86400 },
);
eventSchema.index({ type: 1, createdAt: -1 });
eventSchema.index({ user: 1, createdAt: -1 });

export default mongoose.model("Event", eventSchema);
