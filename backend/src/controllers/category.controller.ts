import type { Request, Response } from "express";

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
      };
    }
  }
}

import {
  createCategory,
  getGroupCategories,
  updateCategory,
  deleteCategory,
} from "../services/category.service.js";
import {
  createCategorySchema,
  updateCategorySchema,
} from "../validators/category.validator.js";

const getRouteParam = (
  value: string | string[] | undefined
): string | undefined => (Array.isArray(value) ? value[0] : value);

export const createCategoryController = async (
  req: Request,
  res: Response
) => {
  try {
    const groupId = getRouteParam(req.params.groupId);
    const userId = req.user?.id;

    if (!groupId || !userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const parsed = createCategorySchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid category data.",
        errors: parsed.error.flatten(),
      });
    }

    const category = await createCategory(
      groupId,
      userId,
      parsed.data
    );

    return res.status(201).json({
      success: true,
      message: "Category created successfully.",
      data: category,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "";

    if (message === "CATEGORY_ALREADY_EXISTS") {
      return res.status(409).json({
        success: false,
        message: "A category with this name already exists.",
      });
    }

    console.error("Create category error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create category.",
    });
  }
};

export const getGroupCategoriesController = async (
  req: Request,
  res: Response
) => {
  try {
    const groupId = getRouteParam(req.params.groupId);

    if (!groupId) {
      return res.status(400).json({
        success: false,
        message: "Group ID is required.",
      });
    }

    const categories = await getGroupCategories(groupId);

    return res.status(200).json({
      success: true,
      data: categories,
    });
  } catch (error) {
    console.error("Get categories error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve categories.",
    });
  }
};

export const updateCategoryController = async (
  req: Request,
  res: Response
) => {
  try {
    const groupId = getRouteParam(req.params.groupId);
    const categoryId = getRouteParam(req.params.categoryId);
    const userId = req.user?.id;

    if (!groupId || !categoryId || !userId) {
      return res.status(400).json({
        success: false,
        message: "Required information is missing.",
      });
    }

    const parsed = updateCategorySchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid category data.",
        errors: parsed.error.flatten(),
      });
    }

    const category = await updateCategory(
      groupId,
      categoryId,
      userId,
      parsed.data
    );

    return res.status(200).json({
      success: true,
      message: "Category updated successfully.",
      data: category,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "";

    if (message === "CATEGORY_NOT_FOUND") {
      return res.status(404).json({
        success: false,
        message: "Category not found.",
      });
    }

    if (message === "CATEGORY_ALREADY_EXISTS") {
      return res.status(409).json({
        success: false,
        message: "A category with this name already exists.",
      });
    }

    console.error("Update category error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update category.",
    });
  }
};

export const deleteCategoryController = async (
  req: Request,
  res: Response
) => {
  try {
    const groupId = getRouteParam(req.params.groupId);
    const categoryId = getRouteParam(req.params.categoryId);
    const userId = req.user?.id;

    if (!groupId || !categoryId || !userId) {
      return res.status(400).json({
        success: false,
        message: "Required information is missing.",
      });
    }

    await deleteCategory(groupId, categoryId, userId);

    return res.status(200).json({
      success: true,
      message: "Category deleted successfully.",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "";

    if (message === "CATEGORY_NOT_FOUND") {
      return res.status(404).json({
        success: false,
        message: "Category not found.",
      });
    }

    if (message === "CATEGORY_IN_USE") {
      return res.status(409).json({
        success: false,
        message: "This category is being used by expenses or budgets.",
      });
    }

    console.error("Delete category error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete category.",
    });
  }
};