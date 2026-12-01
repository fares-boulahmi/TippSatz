import { Router } from "express";
import { createSet, getSet, setSet } from "../controllers/setController.js";
import { requireAdmin, requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);

router.use(requireAdmin);

router.post("/:id/sets", createSet);
router.get("/get/:setId", getSet);
router.put("/update/:setId", setSet);

export default router;
