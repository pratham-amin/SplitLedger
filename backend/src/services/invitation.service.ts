
import { randomUUID } from "node:crypto";
import pool from "../config/database.js";
import {
  generateInvitationToken,
  hashInvitationToken,
} from "../utils/invitation-token.js";
import type { CreateInvitationInput } from "../validators/invitation.validator.js";


export async function createInvitation(
  groupId: string,
  invitedBy: string,
  input: CreateInvitationInput
) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const groupResult = await client.query(
      `SELECT id, name
       FROM groups
       WHERE id = $1
       FOR UPDATE`,
      [groupId]
    );

    if (groupResult.rows.length === 0) {
      throw new Error("GROUP_NOT_FOUND");
    }

    const ownerResult = await client.query(
      `SELECT role
       FROM group_members
       WHERE group_id = $1
         AND user_id = $2
         AND status = 'active'
       FOR UPDATE`,
      [groupId, invitedBy]
    );

    if (ownerResult.rows[0]?.role !== "owner") {
      throw new Error("OWNER_PERMISSION_REQUIRED");
    }

    const existingUser = await client.query(
      `SELECT gm.user_id
       FROM group_members gm
       INNER JOIN users u ON u.id = gm.user_id
       WHERE gm.group_id = $1
         AND LOWER(u.email) = $2
         AND gm.status = 'active'`,
      [groupId, input.email]
    );

    if (existingUser.rows.length > 0) {
      throw new Error("USER_ALREADY_MEMBER");
    }

    const existingInvitation = await client.query(
      `SELECT id
       FROM group_invitations
       WHERE group_id = $1
         AND email = $2
         AND status = 'pending'
         AND expires_at > NOW()
       FOR UPDATE`,
      [groupId, input.email]
    );

    if (existingInvitation.rows.length > 0) {
      throw new Error("INVITATION_ALREADY_PENDING");
    }

    const token = generateInvitationToken();
    const tokenHash = hashInvitationToken(token);

    const invitationId = randomUUID();

    await client.query(
      `INSERT INTO group_invitations (
         id,
         group_id,
         email,
         role,
         token_hash,
         invited_by,
         status,
         expires_at
       )
       VALUES (
         $1, $2, $3, $4, $5, $6, 'pending',
         NOW() + INTERVAL '7 days'
       )`,
      [
        invitationId,
        groupId,
        input.email,
        input.role,
        tokenHash,
        invitedBy,
      ]
    );

    await client.query(
      `INSERT INTO audit_log (
         group_id,
         user_id,
         action,
         entity,
         entity_id,
         details
       )
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        groupId,
        invitedBy,
        "GROUP_INVITATION_CREATED",
        "group_invitation",
        invitationId,
        JSON.stringify({
          email: input.email,
          role: input.role,
        }),
      ]
    );

    await client.query("COMMIT");

    return {
      id: invitationId,
      groupId,
      groupName: groupResult.rows[0].name,
      email: input.email,
      role: input.role,
      expiresInDays: 7,
      invitationToken: token,
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}


export async function acceptInvitation(
  token: string,
  userId: string
) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const tokenHash = hashInvitationToken(token);

    const invitationResult = await client.query(
      `SELECT
         gi.id,
         gi.group_id,
         gi.email,
         gi.role,
         gi.status,
         gi.expires_at,
         g.name AS group_name
       FROM group_invitations gi
       INNER JOIN groups g ON g.id = gi.group_id
       WHERE gi.token_hash = $1
       FOR UPDATE OF gi`,
      [tokenHash]
    );

    const invitation = invitationResult.rows[0];

    if (!invitation) {
      throw new Error("INVITATION_NOT_FOUND");
    }

    if (invitation.status !== "pending") {
      throw new Error("INVITATION_NOT_PENDING");
    }

    if (new Date(invitation.expires_at).getTime() <= Date.now()) {
      await client.query(
        `UPDATE group_invitations
         SET status = 'revoked'
         WHERE id = $1`,
        [invitation.id]
      );

      await client.query("COMMIT");
      throw new Error("INVITATION_EXPIRED");
    }

    const userResult = await client.query(
      `SELECT id, email
       FROM users
       WHERE id = $1`,
      [userId]
    );

    const user = userResult.rows[0];

    if (!user) {
      throw new Error("USER_NOT_FOUND");
    }

    if (user.email.toLowerCase() !== invitation.email.toLowerCase()) {
      throw new Error("INVITATION_EMAIL_MISMATCH");
    }

    await client.query(
      `INSERT INTO group_members (
         group_id,
         user_id,
         role,
         status,
         joined_at,
         removed_at
       )
       VALUES ($1, $2, $3, 'active', NOW(), NULL)
       ON CONFLICT (group_id, user_id)
       DO UPDATE SET
         role = EXCLUDED.role,
         status = 'active',
         joined_at = NOW(),
         removed_at = NULL`,
      [invitation.group_id, userId, invitation.role]
    );

    await client.query(
      `UPDATE group_invitations
       SET status = 'accepted',
           accepted_at = NOW()
       WHERE id = $1`,
      [invitation.id]
    );

    await client.query(
      `INSERT INTO audit_log (
         group_id,
         user_id,
         action,
         entity,
         entity_id,
         details
       )
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        invitation.group_id,
        userId,
        "GROUP_INVITATION_ACCEPTED",
        "group_invitation",
        invitation.id,
        JSON.stringify({
          email: invitation.email,
          role: invitation.role,
        }),
      ]
    );

    await client.query("COMMIT");

    return {
      groupId: invitation.group_id,
      groupName: invitation.group_name,
      role: invitation.role,
    };
  } catch (error) {
    // The expiry branch has already committed its status update.
    // Avoid attempting to roll back that completed transaction.
    if (error instanceof Error && error.message === "INVITATION_EXPIRED") {
      throw error;
    }

    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}



export async function getGroupInvitations(groupId: string) {
  const result = await pool.query(
    `SELECT
       gi.id,
       gi.email,
       gi.role,
       gi.status,
       gi.expires_at,
       gi.accepted_at,
       gi.created_at,
       u.name AS invited_by_name
     FROM group_invitations gi
     INNER JOIN users u ON u.id = gi.invited_by
     WHERE gi.group_id = $1
       AND gi.status = 'pending'
     ORDER BY gi.created_at DESC`,
    [groupId]
  );

  return result.rows.map((invitation) => ({
    ...invitation,
    status:
      new Date(invitation.expires_at).getTime() <= Date.now()
        ? "expired"
        : invitation.status,
  }));
}


export async function revokeInvitation(
  groupId: string,
  invitationId: string,
  performedBy: string
) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const ownerResult = await client.query(
      `SELECT 1
       FROM group_members
       WHERE group_id = $1
         AND user_id = $2
         AND role = 'owner'
         AND status = 'active'
       FOR UPDATE`,
      [groupId, performedBy]
    );

    if (ownerResult.rows.length === 0) {
      throw new Error("OWNER_PERMISSION_REQUIRED");
    }

    const invitationResult = await client.query(
      `SELECT id, email, role, status
       FROM group_invitations
       WHERE id = $1
         AND group_id = $2
       FOR UPDATE`,
      [invitationId, groupId]
    );

    const invitation = invitationResult.rows[0];

    if (!invitation) {
      throw new Error("INVITATION_NOT_FOUND");
    }

    if (invitation.status !== "pending") {
      throw new Error("INVITATION_NOT_PENDING");
    }

    await client.query(
      `UPDATE group_invitations
       SET status = 'revoked'
       WHERE id = $1`,
      [invitationId]
    );

    await client.query(
      `INSERT INTO audit_log (
         group_id,
         user_id,
         action,
         entity,
         entity_id,
         details
       )
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        groupId,
        performedBy,
        "GROUP_INVITATION_REVOKED",
        "group_invitation",
        invitationId,
        JSON.stringify({
          email: invitation.email,
          role: invitation.role,
        }),
      ]
    );

    await client.query("COMMIT");

    return {
      id: invitationId,
      status: "revoked",
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}


export async function getMyInvitations(userId: string) {
  const result = await pool.query(
    `SELECT
       gi.id,
       gi.group_id,
       g.name AS group_name,
       gi.email,
       gi.role,
       gi.expires_at,
       gi.created_at,
       u.name AS invited_by_name
     FROM group_invitations gi
     INNER JOIN groups g ON g.id = gi.group_id
     INNER JOIN users u ON u.id = gi.invited_by
     INNER JOIN users invited_user
       ON LOWER(invited_user.email) = LOWER(gi.email)
     WHERE invited_user.id = $1
       AND gi.status = 'pending'
       AND gi.expires_at > NOW()
     ORDER BY gi.created_at DESC`,
    [userId]
  );

  return result.rows;
}



export async function acceptInvitationById(
  invitationId: string,
  userId: string
) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const invitationResult = await client.query(
      `SELECT
         gi.id,
         gi.group_id,
         gi.email,
         gi.role,
         gi.status,
         gi.expires_at,
         g.name AS group_name
       FROM group_invitations gi
       INNER JOIN groups g ON g.id = gi.group_id
       WHERE gi.id = $1
       FOR UPDATE OF gi`,
      [invitationId]
    );

    const invitation = invitationResult.rows[0];

    if (!invitation) {
      throw new Error("INVITATION_NOT_FOUND");
    }

    if (invitation.status !== "pending") {
      throw new Error("INVITATION_NOT_PENDING");
    }

    if (new Date(invitation.expires_at).getTime() <= Date.now()) {
      throw new Error("INVITATION_EXPIRED");
    }

    const userResult = await client.query(
      `SELECT id, email
       FROM users
       WHERE id = $1`,
      [userId]
    );

    const user = userResult.rows[0];

    if (!user) {
      throw new Error("USER_NOT_FOUND");
    }

    if (user.email.toLowerCase() !== invitation.email.toLowerCase()) {
      throw new Error("INVITATION_EMAIL_MISMATCH");
    }

    await client.query(
      `INSERT INTO group_members (
         group_id, user_id, role, status, joined_at, removed_at
       )
       VALUES ($1, $2, $3, 'active', NOW(), NULL)
       ON CONFLICT (group_id, user_id)
       DO UPDATE SET
         role = EXCLUDED.role,
         status = 'active',
         joined_at = NOW(),
         removed_at = NULL`,
      [invitation.group_id, userId, invitation.role]
    );

    await client.query(
      `UPDATE group_invitations
       SET status = 'accepted', accepted_at = NOW()
       WHERE id = $1`,
      [invitation.id]
    );

    await client.query(
      `INSERT INTO audit_log (
         group_id, user_id, action, entity, entity_id, details
       )
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        invitation.group_id,
        userId,
        "GROUP_INVITATION_ACCEPTED",
        "group_invitation",
        invitation.id,
        JSON.stringify({
          email: invitation.email,
          role: invitation.role,
        }),
      ]
    );

    await client.query("COMMIT");

    return {
      groupId: invitation.group_id,
      groupName: invitation.group_name,
      role: invitation.role,
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}


export async function declineInvitation(
  invitationId: string,
  userId: string
) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `SELECT gi.id, gi.group_id, gi.email, gi.status
       FROM group_invitations gi
       WHERE gi.id = $1
       FOR UPDATE`,
      [invitationId]
    );

    const invitation = result.rows[0];

    if (!invitation) {
      throw new Error("INVITATION_NOT_FOUND");
    }

    if (invitation.status !== "pending") {
      throw new Error("INVITATION_NOT_PENDING");
    }

    const userResult = await client.query(
      `SELECT email FROM users WHERE id = $1`,
      [userId]
    );

    const user = userResult.rows[0];

    if (!user) {
      throw new Error("USER_NOT_FOUND");
    }

    if (user.email.toLowerCase() !== invitation.email.toLowerCase()) {
      throw new Error("INVITATION_EMAIL_MISMATCH");
    }

    await client.query(
      `UPDATE group_invitations
       SET status = 'revoked'
       WHERE id = $1`,
      [invitationId]
    );

    await client.query(
      `INSERT INTO audit_log (
         group_id, user_id, action, entity, entity_id, details
       )
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        invitation.group_id,
        userId,
        "GROUP_INVITATION_DECLINED",
        "group_invitation",
        invitationId,
        JSON.stringify({ email: invitation.email }),
      ]
    );

    await client.query("COMMIT");

    return { id: invitationId, status: "declined" };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
