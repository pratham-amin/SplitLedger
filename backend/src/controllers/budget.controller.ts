import type { Request, Response } from "express";
import {
  createOrUpdateBudget,
  getGroupBudgets,
} from "../services/budget.service.js";
import { createBudgetSchema } from "../validators/budget.validator.js";
import { z } from "zod";

const monthQuerySchema = z.object({
  monthStart: z.string().date().refine(
    (date) => date.endsWith("-01"),
    "Month must start on the first day."
  ),
});

export const createOrUpdateBudgetController = async (
  req: Request,
  res: Response
) => {
  try {
    const { groupId } = req.params;
    const userId = (req as Request & { user?: { id?: string } }).user?.id;

    if (typeof groupId !== "string" || !groupId || !userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const parsed = createBudgetSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid budget data.",
        errors: parsed.error.flatten(),
      });
    }

    const budget = await createOrUpdateBudget(
      groupId,
      userId,
      parsed.data
    );

    return res.status(200).json({
      success: true,
      message: "Budget saved successfully.",
      data: budget,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "";

    if (message === "CATEGORY_NOT_FOUND") {
      return res.status(404).json({
        success: false,
        message: "Category not found in this group.",
      });
    }

    console.error("Save budget error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to save budget.",
    });
  }
};

export const getGroupBudgetsController = async (
  req: Request,
  res: Response
) => {
  try {
    const { groupId } = req.params;

    if (typeof groupId !== "string" || !groupId) {
      return res.status(400).json({
        success: false,
        message: "Group ID is required.",
      });
    }

    const parsed = monthQuerySchema.safeParse(req.query);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid month. Use YYYY-MM-01.",
        errors: parsed.error.flatten(),
      });
    }

    const budgets = await getGroupBudgets(
      groupId,
      parsed.data.monthStart
    );

    return res.status(200).json({
      success: true,
      data: budgets,
    });
  } catch (error) {
    console.error("Get budgets error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve budgets.",
    });
  }
};