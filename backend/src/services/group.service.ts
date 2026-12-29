
import { randomUUID } from "node:crypto";
import pool from "../config/database.js";
import type { CreateGroupInput } from "../validators/group.validator.js";

export async function createGroup(
  userId: string,
  input: CreateGroupInput
) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const groupId = randomUUID();

    const groupResult = await client.query(
      `INSERT INTO groups (id, name, currency, created_by)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, currency, created_by, created_at`,
      [groupId, input.name, input.currency, userId]
    );

    await client.query(
      `INSERT INTO group_members (
         group_id,
         user_id,
         role,
         status,
         joined_at
       )
       VALUES ($1, $2, 'owner', 'active', NOW())`,
      [groupId, userId]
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
        userId,
        "GROUP_CREATED",
        "group",
        groupId,
        JSON.stringify({
          name: input.name,
          currency: input.currency,
        }),
      ]
    );

    await client.query("COMMIT");

    return {
      ...groupResult.rows[0],
      role: "owner",
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}


export async function getUserGroups(userId: string) {
  const result = await pool.query(
    `SELECT
       g.id,
       g.name,
       g.currency,
       g.created_by,
       g.created_at,
       gm.role,
       (
         SELECT COUNT(*)::INTEGER
         FROM group_members active_members
         WHERE active_members.group_id = g.id
           AND active_members.status = 'active'
       ) AS member_count
     FROM groups g
     INNER JOIN group_members gm
       ON gm.group_id = g.id
     WHERE gm.user_id = $1
       AND gm.status = 'active'
     ORDER BY g.created_at DESC`,
    [userId]
  );

  return result.rows;
}


export async function getGroupMembers(groupId: string) {
  const result = await pool.query(
    `SELECT
       u.id,
       u.name,
       u.email,
       gm.role,
       gm.joined_at
     FROM group_members gm
     INNER JOIN users u ON u.id = gm.user_id
     WHERE gm.group_id = $1
       AND gm.status = 'active'
     ORDER BY
       CASE gm.role
         WHEN 'owner' THEN 1
         WHEN 'member' THEN 2
         WHEN 'viewer' THEN 3
       END,
       gm.joined_at ASC`,
    [groupId]
  );

  return result.rows;
}


export async function updateMemberRole(
  groupId: string,
  memberId: string,
  newRole: "member" | "viewer",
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

    const memberResult = await client.query(
      `SELECT role
       FROM group_members
       WHERE group_id = $1
         AND user_id = $2
         AND status = 'active'
       FOR UPDATE`,
      [groupId, memberId]
    );

    if (memberResult.rows.length === 0) {
      throw new Error("MEMBER_NOT_FOUND");
    }

    if (memberResult.rows[0].role === "owner") {
      throw new Error("CANNOT_CHANGE_OWNER_ROLE");
    }

    await client.query(
      `UPDATE group_members
       SET role = $1
       WHERE group_id = $2
         AND user_id = $3`,
      [newRole, groupId, memberId]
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
        "GROUP_MEMBER_ROLE_UPDATED",
        "group_member",
        memberId,
        JSON.stringify({ newRole }),
      ]
    );

    await client.query("COMMIT");

    return { userId: memberId, role: newRole };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}


export async function removeGroupMember(
  groupId: string,
  memberId: string,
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

    const memberResult = await client.query(
      `SELECT role
       FROM group_members
       WHERE group_id = $1
         AND user_id = $2
         AND status = 'active'
       FOR UPDATE`,
      [groupId, memberId]
    );

    if (memberResult.rows.length === 0) {
      throw new Error("MEMBER_NOT_FOUND");
    }

    if (memberResult.rows[0].role === "owner") {
      throw new Error("CANNOT_REMOVE_OWNER");
    }

    await client.query(
      `UPDATE group_members
       SET status = 'removed',
           removed_at = NOW()
       WHERE group_id = $1
         AND user_id = $2`,
      [groupId, memberId]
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
        "GROUP_MEMBER_REMOVED",
        "group_member",
        memberId,
        JSON.stringify({ removedUserId: memberId }),
      ]
    );

    await client.query("COMMIT");

    return { userId: memberId, status: "removed" };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
