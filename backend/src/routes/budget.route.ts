import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireGroupRole } from "../middleware/group.middleware.js";
import {
  createOrUpdateBudgetController,
  getGroupBudgetsController,
} from "../controllers/budget.controller.js";

const router = Router();

router.use(authenticate);

// Only group owners can create or update budgets.
router.put(
  "/:groupId",
  requireGroupRole("owner"),
  createOrUpdateBudgetController
);

// All active group members, including viewers, can view budgets.
router.get(
  "/:groupId",
  requireGroupRole("owner", "member", "viewer"),
  getGroupBudgetsController
);

export default router;