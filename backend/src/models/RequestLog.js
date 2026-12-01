import mongoose from "mongoose";
import { RETENTION_DAYS } from "../config/constants.js";

const { Schema } = mongoose;

// One row per API request (written by middleware/requestLogger.js)
const requestLogSchema = new Schema(
  {
    method: String,
    route: String, // the route pattern, e.g. /api/collections/:id  (never the real ids)
    status: Number,
    durationMs: Number,
    user: { type: Schema.Types.ObjectId, ref: "User", default: null },
    ip: String, // salted hash, never the raw address
    userAgent: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

requestLogSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: RETENTION_DAYS.requests * 86400 },
);
requestLogSchema.index({ status: 1, createdAt: -1 });
requestLogSchema.index({ route: 1, createdAt: -1 });

export default mongoose.model("RequestLog", requestLogSchema);
