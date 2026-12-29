

import type { Response } from "express";
import type { AuthenticatedRequest } from "../middleware/auth.middleware.js";

import {
  createGroup,
  getUserGroups,
  getGroupMembers,
  updateMemberRole,
} from "../services/group.service.js";

import { createGroupSchema } from "../validators/group.validator.js";
import { updateMemberRoleSchema } from "../validators/member.validator.js";
import {removeGroupMember} from "../services/group.service.js";


export async function createGroupController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const parsed = createGroupSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Invalid group details.",
      errors: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  if (!req.user) {
    res.status(401).json({
      success: false,
      message: "Authentication required.",
    });
    return;
  }

  try {
    const group = await createGroup(req.user.id, parsed.data);

    res.status(201).json({
      success: true,
      message: "Group created successfully.",
      group,
    });
  } catch (error) {
    console.error("Group creation error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to create group.",
    });
  }
}


export async function getUserGroupsController(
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

  try {
    const groups = await getUserGroups(req.user.id);

    res.status(200).json({
      success: true,
      groups,
    });
  } catch (error) {
    console.error("Fetch groups error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to retrieve groups.",
    });
  }
}


export async function getGroupMembersController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const groupId = req.params.groupId;

  if (typeof groupId !== "string") {
    res.status(400).json({
      success: false,
      message: "Invalid group ID.",
    });
    return;
  }

  try {
    const members = await getGroupMembers(groupId);

    res.status(200).json({
      success: true,
      members,
    });
  } catch (error) {
    console.error("Fetch group members error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to retrieve group members.",
    });
  }
}



export async function updateMemberRoleController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const parsed = updateMemberRoleSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Invalid member role.",
      errors: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  if (!req.user) {
    res.status(401).json({
      success: false,
      message: "Authentication required.",
    });
    return;
  }

  const { groupId, memberId } = req.params;

  if (typeof groupId !== "string" || typeof memberId !== "string") {
    res.status(400).json({
      success: false,
      message: "Invalid group or member ID.",
    });
    return;
  }

  try {
    const member = await updateMemberRole(
      groupId,
      memberId,
      parsed.data.role,
      req.user.id
    );

    res.status(200).json({
      success: true,
      message: "Member role updated successfully.",
      member,
    });
  } catch (error) {
    const errorCode = error instanceof Error ? error.message : "";

    const errors: Record<string, { status: number; message: string }> = {
      OWNER_PERMISSION_REQUIRED: {
        status: 403,
        message: "Only group owners can change member roles.",
      },
      MEMBER_NOT_FOUND: {
        status: 404,
        message: "Active group member not found.",
      },
      CANNOT_CHANGE_OWNER_ROLE: {
        status: 403,
        message: "The group owner's role cannot be changed.",
      },
    };

    const knownError = errors[errorCode];

    if (knownError) {
      res.status(knownError.status).json({
        success: false,
        message: knownError.message,
      });
      return;
    }

    console.error("Update member role error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to update member role.",
    });
  }
}



export async function removeGroupMemberController(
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

  const { groupId, memberId } = req.params;

  if (typeof groupId !== "string" || typeof memberId !== "string") {
    res.status(400).json({
      success: false,
      message: "Invalid group or member ID.",
    });
    return;
  }

  try {
    const result = await removeGroupMember(
      groupId,
      memberId,
      req.user.id
    );

    res.status(200).json({
      success: true,
      message: "Group member removed successfully.",
      member: result,
    });
  } catch (error) {
    const errorCode = error instanceof Error ? error.message : "";

    const errors: Record<string, { status: number; message: string }> = {
      OWNER_PERMISSION_REQUIRED: {
        status: 403,
        message: "Only group owners can remove members.",
      },
      MEMBER_NOT_FOUND: {
        status: 404,
        message: "Active group member not found.",
      },
      CANNOT_REMOVE_OWNER: {
        status: 403,
        message: "The group owner cannot be removed.",
      },
    };

    const knownError = errors[errorCode];

    if (knownError) {
      res.status(knownError.status).json({
        success: false,
        message: knownError.message,
      });
      return;
    }

    console.error("Remove group member error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to remove group member.",
    });
  }
}
