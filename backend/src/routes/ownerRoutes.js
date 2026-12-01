import { Router } from "express";
import {
  clearErrorLogs,
  errorLogs,
  eventLogs,
  eventTypes,
  requestLogs,
} from "../controllers/ownerLogsController.js";
import {
  deleteCollection,
  listContent,
  overview,
  system,
} from "../controllers/ownerStatsController.js";
import {
  getUser,
  listUsers,
  setRole,
  setStatus,
} from "../controllers/ownerUsersController.js";
import { requireAuth, requireOwner } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth, requireOwner); // everything here is owner-only

router.get("/overview", overview);
router.get("/system", system);

router.get("/content", listContent);
router.delete("/content/:id", deleteCollection);

router.get("/users", listUsers);
router.get("/users/:id", getUser);
router.patch("/users/:id/role", setRole);
router.patch("/users/:id/status", setStatus);

router.get("/logs/requests", requestLogs);
router.get("/logs/errors", errorLogs);
router.delete("/logs/errors", clearErrorLogs);
router.get("/logs/events", eventLogs);
router.get("/logs/event-types", eventTypes);

export default router;
