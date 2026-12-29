import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireGroupRole } from "../middleware/group.middleware.js";
import {
  createCategoryController,
  getGroupCategoriesController,
  updateCategoryController,
  deleteCategoryController,
} from "../controllers/category.controller.js";

const router = Router();

router.use(authenticate);

// All active group members can view categories.
router.get(
  "/:groupId",
  requireGroupRole("owner", "member", "viewer"),
  getGroupCategoriesController
);

// Only owners can manage categories.
router.post(
  "/:groupId",
  requireGroupRole("owner"),
  createCategoryController
);

router.patch(
  "/:groupId/:categoryId",
  requireGroupRole("owner"),
  updateCategoryController
);

router.delete(
  "/:groupId/:categoryId",
  requireGroupRole("owner"),
  deleteCategoryController
);

export default router;