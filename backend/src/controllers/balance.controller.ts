import type { Request, Response } from "express";
import {
  getGroupBalances,
  getSuggestedSettlements,
} from "../services/balance.service.js";


export const getGroupBalancesController = async (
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

    const balances = await getGroupBalances(groupId);

    return res.status(200).json({
      success: true,
      data: balances,
    });
  } catch (error) {
    console.error("Get group balances error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve group balances.",
    });
  }
};

export const getSuggestedSettlementsController = async (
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

    const suggestions = await getSuggestedSettlements(groupId);

    return res.status(200).json({
      success: true,
      data: suggestions,
    });
  } catch (error) {
    console.error("Get suggested settlements error:", error);

    if (
      error instanceof Error &&
      error.message === "INVALID_GROUP_BALANCES"
    ) {
      return res.status(409).json({
        success: false,
        message: "Group balances are inconsistent.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to calculate suggested settlements.",
    });
  }
};