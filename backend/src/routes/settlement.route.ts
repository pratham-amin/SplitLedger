import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireGroupRole } from "../middleware/group.middleware.js";
import {
  createSettlementController,
  getSettlementHistoryController,
} from "../controllers/settlement.controller.js";

const router = Router();

router.use(authenticate);

router.post(
  "/:groupId",
  requireGroupRole("owner", "member"),
  createSettlementController
);

router.get(
  "/:groupId",
  requireGroupRole("owner", "member", "viewer"),
  getSettlementHistoryController
);

export default router;