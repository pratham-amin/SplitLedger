
import { Router } from "express";

import {
  createExpenseController,
  getGroupExpensesController,
  getExpenseByIdController,
  updateExpenseController,
  deleteExpenseController,
} from "../controllers/expense.controller.js";

import { authenticate } from "../middleware/auth.middleware.js";
import { requireGroupRole } from "../middleware/group.middleware.js";

const router = Router();

router.use(authenticate);

// Owners and members can create expenses.
// Viewers have read-only access.
router.post(
  "/:groupId",
  requireGroupRole("owner", "member"),
  createExpenseController
);

// List expenses with pagination and optional filters.
router.get(
  "/:groupId",
  requireGroupRole("owner", "member", "viewer"),
  getGroupExpensesController
);

// Retrieve one expense with its participant splits.
router.get(
  "/:groupId/:expenseId",
  requireGroupRole("owner", "member", "viewer"),
  getExpenseByIdController
);

router.patch(
  "/:groupId/:expenseId",
  requireGroupRole("owner", "member"),
  updateExpenseController
);

router.delete(
  "/:groupId/:expenseId",
  requireGroupRole("owner", "member"),
  deleteExpenseController
);

export default router;
