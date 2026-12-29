import type { Request, Response } from "express";
import { createSettlement } from "../services/settlement.service.js";
import { createSettlementSchema } from "../validators/settlement.validator.js";
import { getSettlementHistory } from "../services/settlement.service.js";


export const createSettlementController = async (
  req: Request,
  res: Response
) => {
  try {
    const groupId = req.params.groupId;

    if (typeof groupId !== "string" || !groupId) {
      return res.status(400).json({
        success: false,
        message: "Group ID is required.",
      });
    }

    const userId = (req as Request & { user?: { id?: string } }).user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const parsed = createSettlementSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid settlement data.",
        errors: parsed.error.flatten(),
      });
    }

    const settlement = await createSettlement(
      groupId,
      userId,
      parsed.data
    );

    return res.status(201).json({
      success: true,
      message: "Settlement recorded successfully.",
      data: settlement,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to record settlement.";

    const statusMap: Record<string, number> = {
      GROUP_NOT_FOUND: 404,
      INVALID_GROUP_MEMBER: 403,
      SELF_SETTLEMENT_NOT_ALLOWED: 400,
      SETTLEMENT_EXCEEDS_OUTSTANDING_BALANCE: 400,
    };

    return res.status(statusMap[message] ?? 500).json({
      success: false,
      message: statusMap[message]
        ? message
        : "Unable to record settlement.",
    });
  }
};

export const getSettlementHistoryController = async (
  req: Request,
  res: Response
) => {
  try {
    const groupId = req.params.groupId;

    if (typeof groupId !== "string" || !groupId) {
      return res.status(400).json({
        success: false,
        message: "Group ID is required.",
      });
    }

    const history = await getSettlementHistory(groupId);

    return res.status(200).json({
      success: true,
      data: history,
    });
  } catch (error) {
    console.error("Get settlement history error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve settlement history.",
    });
  }
};