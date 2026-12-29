import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireGroupRole } from "../middleware/group.middleware.js";
import {
  getGroupBalancesController,
  getSuggestedSettlementsController,
} from "../controllers/balance.controller.js";

const router = Router();

router.use(authenticate);

router.get(
  "/:groupId",
  requireGroupRole("owner", "member", "viewer"),
  getGroupBalancesController
);

router.get(
  "/:groupId/suggestions",
  requireGroupRole("owner", "member", "viewer"),
  getSuggestedSettlementsController
);

export default router;