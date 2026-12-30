
import type { Response } from "express";
import type { AuthenticatedRequest } from "../middleware/auth.middleware.js";
import { createInvitation } from "../services/invitation.service.js";
import { createInvitationSchema } from "../validators/invitation.validator.js";
import { acceptInvitation } from "../services/invitation.service.js";
import { acceptInvitationSchema } from "../validators/invitation.validator.js";
import {
  getGroupInvitations,
  revokeInvitation,
} from "../services/invitation.service.js";
import { getMyInvitations } from "../services/invitation.service.js";
import { acceptInvitationById } from "../services/invitation.service.js";
import { declineInvitation } from "../services/invitation.service.js";

export async function createInvitationController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const parsed = createInvitationSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Invalid invitation details.",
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

  const groupId = req.params.groupId;

  if (typeof groupId !== "string") {
    res.status(400).json({
      success: false,
      message: "Invalid group ID.",
    });
    return;
  }

  try {
    const invitation = await createInvitation(
      groupId,
      req.user.id,
      parsed.data
    );

    const frontendUrl = process.env.FRONTEND_URL;

    if (!frontendUrl) {
      res.status(500).json({
        success: false,
        message: "Frontend URL is not configured.",
      });
      return;
    }

    const invitationLink =
      `${frontendUrl.replace(/\/+$/, "")}/accept-invitation/${invitation.invitationToken}`;

    res.status(201).json({
      success: true,
      message: "Invitation created successfully.",
      invitation: {
        id: invitation.id,
        groupId: invitation.groupId,
        groupName: invitation.groupName,
        email: invitation.email,
        role: invitation.role,
        expiresInDays: invitation.expiresInDays,
        invitationLink,
      },
    });
  } catch (error) {
    const knownErrors: Record<string, { status: number; message: string }> = {
      GROUP_NOT_FOUND: {
        status: 404,
        message: "Group not found.",
      },
      OWNER_PERMISSION_REQUIRED: {
        status: 403,
        message: "Only group owners can invite members.",
      },
      USER_ALREADY_MEMBER: {
        status: 409,
        message: "This user is already a group member.",
      },
      INVITATION_ALREADY_PENDING: {
        status: 409,
        message: "An active invitation already exists for this email.",
      },
    };

    const errorCode = error instanceof Error ? error.message : "";
    const knownError = knownErrors[errorCode];

    if (knownError) {
      res.status(knownError.status).json({
        success: false,
        message: knownError.message,
      });
      return;
    }

    console.error("Create invitation error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to create invitation.",
    });
  }
}


export async function acceptInvitationController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const parsed = acceptInvitationSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Invalid invitation token.",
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
    const result = await acceptInvitation(
      parsed.data.token,
      req.user.id
    );

    res.status(200).json({
      success: true,
      message: "You have successfully joined the group.",
      group: result,
    });
  } catch (error) {
    const errors: Record<string, { status: number; message: string }> = {
      INVITATION_NOT_FOUND: {
        status: 404,
        message: "Invitation not found or invalid.",
      },
      INVITATION_NOT_PENDING: {
        status: 409,
        message: "This invitation has already been used or revoked.",
      },
      INVITATION_EXPIRED: {
        status: 410,
        message: "This invitation has expired.",
      },
      INVITATION_EMAIL_MISMATCH: {
        status: 403,
        message: "This invitation was sent to a different email address.",
      },
      USER_NOT_FOUND: {
        status: 404,
        message: "User account not found.",
      },
    };

    const errorCode = error instanceof Error ? error.message : "";
    const knownError = errors[errorCode];

    if (knownError) {
      res.status(knownError.status).json({
        success: false,
        message: knownError.message,
      });
      return;
    }

    console.error("Accept invitation error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to accept invitation.",
    });
  }
}



export async function getGroupInvitationsController(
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
    const invitations = await getGroupInvitations(groupId);

    res.status(200).json({
      success: true,
      invitations,
    });
  } catch (error) {
    console.error("Fetch invitations error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to retrieve invitations.",
    });
  }
}



export async function revokeInvitationController(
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

  const { groupId, invitationId } = req.params;

  if (
    typeof groupId !== "string" ||
    typeof invitationId !== "string"
  ) {
    res.status(400).json({
      success: false,
      message: "Invalid group or invitation ID.",
    });
    return;
  }

  try {
    const invitation = await revokeInvitation(
      groupId,
      invitationId,
      req.user.id
    );

    res.status(200).json({
      success: true,
      message: "Invitation revoked successfully.",
      invitation,
    });
  } catch (error) {
    const errorCode = error instanceof Error ? error.message : "";

    const errors: Record<string, { status: number; message: string }> = {
      OWNER_PERMISSION_REQUIRED: {
        status: 403,
        message: "Only group owners can revoke invitations.",
      },
      INVITATION_NOT_FOUND: {
        status: 404,
        message: "Invitation not found.",
      },
      INVITATION_NOT_PENDING: {
        status: 409,
        message: "This invitation is no longer pending.",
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

    console.error("Revoke invitation error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to revoke invitation.",
    });
  }
}


export async function getMyInvitationsController(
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
    const invitations = await getMyInvitations(req.user.id);

    res.status(200).json({
      success: true,
      invitations,
    });
  } catch (error) {
    console.error("Fetch my invitations error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to retrieve your invitations.",
    });
  }
}


export async function acceptMyInvitationController(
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

  const invitationId = req.params.invitationId;

  if (typeof invitationId !== "string") {
    res.status(400).json({
      success: false,
      message: "Invalid invitation ID.",
    });
    return;
  }

  try {
    const group = await acceptInvitationById(
      invitationId,
      req.user.id
    );

    res.status(200).json({
      success: true,
      message: "Invitation accepted successfully.",
      group,
    });
  } catch (error) {
    const errorCode = error instanceof Error ? error.message : "";

    const errors: Record<string, { status: number; message: string }> = {
      INVITATION_NOT_FOUND: { status: 404, message: "Invitation not found." },
      INVITATION_NOT_PENDING: { status: 409, message: "Invitation is no longer pending." },
      INVITATION_EXPIRED: { status: 410, message: "Invitation has expired." },
      INVITATION_EMAIL_MISMATCH: { status: 403, message: "This invitation belongs to another email address." },
      USER_NOT_FOUND: { status: 404, message: "User account not found." },
    };

    const knownError = errors[errorCode];

    if (knownError) {
      res.status(knownError.status).json({
        success: false,
        message: knownError.message,
      });
      return;
    }

    console.error("Accept invitation error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to accept invitation.",
    });
  }
}

export async function declineMyInvitationController(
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

  const invitationId = req.params.invitationId;

  if (typeof invitationId !== "string") {
    res.status(400).json({
      success: false,
      message: "Invalid invitation ID.",
    });
    return;
  }

  try {
    const invitation = await declineInvitation(
      invitationId,
      req.user.id
    );

    res.status(200).json({
      success: true,
      message: "Invitation declined successfully.",
      invitation,
    });
  } catch (error) {
    const errorCode = error instanceof Error ? error.message : "";

    const errors: Record<string, { status: number; message: string }> = {
      INVITATION_NOT_FOUND: { status: 404, message: "Invitation not found." },
      INVITATION_NOT_PENDING: { status: 409, message: "Invitation is no longer pending." },
      INVITATION_EMAIL_MISMATCH: { status: 403, message: "This invitation belongs to another email address." },
      USER_NOT_FOUND: { status: 404, message: "User account not found." },
    };

    const knownError = errors[errorCode];

    if (knownError) {
      res.status(knownError.status).json({
        success: false,
        message: knownError.message,
      });
      return;
    }

    console.error("Decline invitation error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to decline invitation.",
    });
  }
}
