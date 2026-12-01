import mongoose from "mongoose";
import { RETENTION_DAYS } from "../config/constants.js";

const { Schema } = mongoose;

// Server errors (HTTP 5xx), written by middleware/error.js
const errorLogSchema = new Schema(
  {
    message: String,
    stack: String,
    status: Number,
    method: String,
    route: String,
    user: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

errorLogSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: RETENTION_DAYS.errors * 86400 },
);

export default mongoose.model("ErrorLog", errorLogSchema);
