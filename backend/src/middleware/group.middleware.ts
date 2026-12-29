
import type { Request, Response, NextFunction } from "express";
import pool from "../config/database.js";
import type { AuthenticatedRequest } from "./auth.middleware.js";

type GroupRole = "owner" | "member" | "viewer";

export function requireGroupRole(...allowedRoles: GroupRole[]) {
  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    const authReq = req as AuthenticatedRequest;

    if (!authReq.user) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
    }

    const groupId = req.params.groupId;

    if (
      typeof groupId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(groupId)
    ) {
      res.status(400).json({
        success: false,
        message: "Invalid group ID.",
      });
      return;
    }

    try {
      const result = await pool.query(
        `SELECT role
         FROM group_members
         WHERE group_id = $1
           AND user_id = $2
           AND status = 'active'
         LIMIT 1`,
        [groupId, authReq.user.id]
      );

      if (result.rows.length === 0) {
        res.status(403).json({
          success: false,
          message: "You are not an active member of this group.",
        });
        return;
      }

      const role = result.rows[0].role as GroupRole;

      if (!allowedRoles.includes(role)) {
        res.status(403).json({
          success: false,
          message: "You do not have permission to perform this action.",
        });
        return;
      }

      next();
    } catch (error) {
      console.error("Group authorization error:", error);

      res.status(500).json({
        success: false,
        message: "Unable to verify group permissions.",
      });
    }
  };
}
