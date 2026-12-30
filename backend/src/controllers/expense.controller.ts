
import type { Response } from "express";
import type { AuthenticatedRequest } from "../middleware/auth.middleware.js";

import {
  createExpense,
  getGroupExpenses,
  getExpenseById,
  updateExpense,
  deleteExpense,
} from "../services/expense.service.js";

import { createExpenseSchema } from "../validators/expense.validator.js";
import { z } from "zod";


export async function createExpenseController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) {
    res.status(401).json({
      success: false,
      message: "Authentication required.",
    });
    return;
  }

  const { groupId } = req.params;

  if (typeof groupId !== "string") {
    res.status(400).json({
      success: false,
      message: "Invalid group ID.",
    });
    return;
  }

  const validation = createExpenseSchema.safeParse(req.body);

  const idempotencyKey = req.get("Idempotency-Key");

  if (
    idempotencyKey !== undefined &&
    !z.string().uuid().safeParse(idempotencyKey).success
  ) {
    res.status(400).json({
      success: false,
      message: "Invalid idempotency key. A valid UUID is required.",
    });
    return;
  }

  if (!validation.success) {
    res.status(400).json({
      success: false,
      message: "Invalid expense details.",
      errors: validation.error.flatten(),
    });
    return;
  }

  try {
    const expense = await createExpense(
      groupId,
      req.user.id,
      validation.data,
      idempotencyKey
    );

    res.status(expense.idempotentReplay ? 200 : 201).json({
    success: true,
    message: expense.idempotentReplay
      ? "This expense was already created."
      : "Expense created successfully.",
    expense,
    idempotentReplay: expense.idempotentReplay,
  });
  } catch (error) {
    const errorCode = error instanceof Error ? error.message : "";

    const knownErrors: Record<
      string,
      { status: number; message: string }
    > = {
      GROUP_NOT_FOUND: {
        status: 404,
        message: "Group not found.",
      },
      INVALID_GROUP_MEMBER: {
        status: 400,
        message: "The payer and all participants must be active group members.",
      },
      CATEGORY_NOT_FOUND: {
        status: 400,
        message: "The selected category does not belong to this group.",
      },
      AMOUNT_TOO_SMALL_FOR_EQUAL_SPLIT: {
        status: 400,
        message: "The amount is too small to split among all participants.",
      },
      INVALID_EXACT_SPLIT: {
        status: 400,
        message: "Every participant must have a valid exact share.",
      },
      INVALID_EXACT_SPLIT_TOTAL: {
        status: 400,
        message: "Exact shares must equal the expense amount.",
      },
      INVALID_PERCENTAGE_SPLIT: {
        status: 400,
        message: "Every participant must have a valid percentage.",
      },
      INVALID_PERCENTAGE_ALLOCATION: {
        status: 400,
        message: "The percentage split could not be allocated correctly.",
      },
    };

    const knownError = knownErrors[errorCode];

    if (knownError) {
      res.status(knownError.status).json({
        success: false,
        message: knownError.message,
      });
      return;
    }

    console.error("Create expense error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to create expense. Please try again.",
    });
  }
}



const expenseQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  categoryId: z.string().uuid().optional(),
  startDate: z.string().date().optional(),
  endDate: z.string().date().optional(),
}).refine(
  (data) =>
    !data.startDate ||
    !data.endDate ||
    data.startDate <= data.endDate,
  {
    message: "Start date cannot be after end date.",
    path: ["startDate"],
  }
);

export async function getGroupExpensesController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const { groupId } = req.params;

  if (typeof groupId !== "string") {
    res.status(400).json({
      success: false,
      message: "Invalid group ID.",
    });
    return;
  }

  const validation = expenseQuerySchema.safeParse(req.query);

  if (!validation.success) {
    res.status(400).json({
      success: false,
      message: "Invalid expense filters.",
      errors: validation.error.flatten(),
    });
    return;
  }

  try {
    const { page, limit, categoryId, startDate, endDate } = validation.data;
    const result = await getGroupExpenses(groupId, {
      page,
      limit,
      ...(categoryId !== undefined ? { categoryId } : {}),
      ...(startDate !== undefined ? { startDate } : {}),
      ...(endDate !== undefined ? { endDate } : {}),
    });

    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("Get group expenses error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to retrieve expenses.",
    });
  }
}

export async function getExpenseByIdController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const { groupId, expenseId } = req.params;

  if (
    typeof groupId !== "string" ||
    typeof expenseId !== "string" ||
    !z.string().uuid().safeParse(expenseId).success
  ) {
    res.status(400).json({
      success: false,
      message: "Invalid group or expense ID.",
    });
    return;
  }

  try {
    const expense = await getExpenseById(groupId, expenseId);

    if (!expense) {
      res.status(404).json({
        success: false,
        message: "Expense not found.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      expense,
    });
  } catch (error) {
    console.error("Get expense details error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to retrieve expense details.",
    });
  }
}

export const updateExpenseController = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    const { groupId, expenseId } = req.params;

    if (
      typeof groupId !== "string" ||
      typeof expenseId !== "string" ||
      !z.string().uuid().safeParse(groupId).success ||
      !z.string().uuid().safeParse(expenseId).success
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid group or expense ID.",
      });
    }

    const parsed = createExpenseSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid expense data.",
        errors: parsed.error.flatten(),
      });
    }

    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const expense = await updateExpense(
      groupId,
      expenseId,
      userId,
      parsed.data
    );

    return res.status(200).json({
      success: true,
      message: "Expense updated successfully.",
      data: expense,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to update expense.";

    const statusMap: Record<string, number> = {
      EXPENSE_NOT_FOUND: 404,
      EXPENSE_PERMISSION_DENIED: 403,
      INVALID_GROUP_MEMBER: 400,
      CATEGORY_NOT_FOUND: 400,
      INVALID_EXACT_SPLIT: 400,
      INVALID_EXACT_SPLIT_TOTAL: 400,
      INVALID_PERCENTAGE_SPLIT: 400,
      INVALID_PERCENTAGE_ALLOCATION: 400,
      AMOUNT_TOO_SMALL_FOR_EQUAL_SPLIT: 400,
    };

    return res.status(statusMap[message] ?? 500).json({
      success: false,
      message:
        statusMap[message] ? message : "Unable to update expense.",
    });
  }
};

export const deleteExpenseController = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    const { groupId, expenseId } = req.params;

    if (
      typeof groupId !== "string" ||
      typeof expenseId !== "string" ||
      !z.string().uuid().safeParse(groupId).success ||
      !z.string().uuid().safeParse(expenseId).success
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid group or expense ID.",
      });
    }

    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    await deleteExpense(groupId, expenseId, userId);

    return res.status(200).json({
      success: true,
      message: "Expense deleted successfully.",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to delete expense.";

    const statusMap: Record<string, number> = {
      EXPENSE_NOT_FOUND: 404,
      EXPENSE_PERMISSION_DENIED: 403,
    };

    return res.status(statusMap[message] ?? 500).json({
      success: false,
      message:
        statusMap[message] ? message : "Unable to delete expense.",
    });
  }
};