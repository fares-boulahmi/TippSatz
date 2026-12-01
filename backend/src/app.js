import cors from "cors";
import express from "express";
import morgan from "morgan";
import path from "path";
import { fileURLToPath } from "url";
import { errorHandler, notFound } from "./middleware/error.js";
import { requestLogger } from "./middleware/requestLogger.js";
import authRoutes from "./routes/authRoutes.js";
import collectionRoutes from "./routes/collectionRoutes.js";
import ownerRoutes from "./routes/ownerRoutes.js";
import progressRoutes from "./routes/progressRoutes.js";
import setRoutes from "./routes/setRoutes.js";

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distPath = path.join(__dirname, "../../frontend/dist");

app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }));
app.use(express.json({ limit: "2mb" }));
app.use(morgan("dev"));
app.use(requestLogger);

app.get("/api/health", (req, res) => res.json({ ok: true }));
// Always mount routers with mount(): it records the mount path for the request/error logs.
const mount = (path, router) =>
  app.use(path, (req, res, next) => ((req.mountPath = path), next()), router);

app.use("/api/auth", authRoutes);
app.use("/api/collections", collectionRoutes);
app.use("/api/progress", progressRoutes);
app.use("/api/sets", setRoutes);
mount("/api/owner", ownerRoutes);

app.use("/api", notFound);

if (process.env.NODE_ENV !== "development") {
  app.use(express.static(distPath));
  app.get("/{*splat}", (req, res) => {
    res.sendFile(path.join(distPath, "index.html"));
  });
}

app.use(errorHandler);

export default app;
