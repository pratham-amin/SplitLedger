import pool from "../config/database.js";
import type { CreateSettlementInput } from "../validators/settlement.validator.js";

export async function createSettlement(
  groupId: string,
  fromUserId: string,
  input: CreateSettlementInput
) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Serialize settlement operations within this group.
    const group = await client.query(
      `SELECT id FROM groups WHERE id = $1 FOR UPDATE`,
      [groupId]
    );

    if (group.rowCount === 0) {
      throw new Error("GROUP_NOT_FOUND");
    }

    if (fromUserId === input.toUserId) {
      throw new Error("SELF_SETTLEMENT_NOT_ALLOWED");
    }

    // Verify that both users are active group members.
    const members = await client.query(
      `
      SELECT user_id
      FROM group_members
      WHERE group_id = $1
        AND user_id = ANY($2::uuid[])
        AND status = 'active'
      `,
      [groupId, [fromUserId, input.toUserId]]
    );

    if (members.rowCount !== 2) {
      throw new Error("INVALID_GROUP_MEMBER");
    }

    // Calculate current balances before recording the payment.
    const balances = await client.query(
      `
      WITH paid AS (
        SELECT paid_by AS user_id, SUM(amount_cents) AS total
        FROM expenses
        WHERE group_id = $1
        GROUP BY paid_by
      ),
      owed AS (
        SELECT es.user_id, SUM(es.share_cents) AS total
        FROM expense_splits es
        JOIN expenses e ON e.id = es.expense_id
        WHERE e.group_id = $1
        GROUP BY es.user_id
      ),
      received AS (
        SELECT to_user_id AS user_id, SUM(amount_cents) AS total
        FROM settlements
        WHERE group_id = $1
        GROUP BY to_user_id
      ),
      sent AS (
        SELECT from_user_id AS user_id, SUM(amount_cents) AS total
        FROM settlements
        WHERE group_id = $1
        GROUP BY from_user_id
      )
      SELECT
        gm.user_id AS "userId",
        (
          COALESCE(p.total, 0)
          - COALESCE(o.total, 0)
          + COALESCE(s.total, 0)
          - COALESCE(r.total, 0)
        )::TEXT AS "netCents"
      FROM group_members gm
      LEFT JOIN paid p ON p.user_id = gm.user_id
      LEFT JOIN owed o ON o.user_id = gm.user_id
      LEFT JOIN received r ON r.user_id = gm.user_id
      LEFT JOIN sent s ON s.user_id = gm.user_id
      WHERE gm.group_id = $1
        AND gm.status = 'active'
        AND gm.user_id = ANY($2::uuid[])
      `,
      [groupId, [fromUserId, input.toUserId]]
    );

    const payerBalance = balances.rows.find(
      (row) => row.userId === fromUserId
    );

    const recipientBalance = balances.rows.find(
      (row) => row.userId === input.toUserId
    );

    if (!payerBalance || !recipientBalance) {
      throw new Error("INVALID_GROUP_MEMBER");
    }

    const amountOwed = Math.max(
      0,
      -Number(payerBalance.netCents)
    );

    const amountReceivable = Math.max(
      0,
      Number(recipientBalance.netCents)
    );

    if (
      amountOwed === 0 ||
      amountReceivable === 0 ||
      input.amountCents > Math.min(amountOwed, amountReceivable)
    ) {
      throw new Error("SETTLEMENT_EXCEEDS_OUTSTANDING_BALANCE");
    }

    const result = await client.query(
      `
      INSERT INTO settlements (
        group_id,
        from_user_id,
        to_user_id,
        amount_cents,
        created_by,
        settled_at
      )
      VALUES ($1, $2, $3, $4, $2, COALESCE($5::timestamptz, NOW()))
      RETURNING
        id,
        group_id AS "groupId",
        from_user_id AS "fromUserId",
        to_user_id AS "toUserId",
        amount_cents::TEXT AS "amountCents",
        settled_at AS "settledAt"
      `,
      [
        groupId,
        fromUserId,
        input.toUserId,
        input.amountCents,
        input.settledAt ?? null,
      ]
    );

    await client.query(
      `
      INSERT INTO audit_log (
        group_id,
        user_id,
        action,
        entity,
        entity_id,
        details
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      `,
      [
        groupId,
        fromUserId,
        "SETTLEMENT_CREATED",
        "settlement",
        result.rows[0].id,
        JSON.stringify({
          toUserId: input.toUserId,
          amountCents: input.amountCents,
        }),
      ]
    );

    await client.query("COMMIT");

    return {
      ...result.rows[0],
      amountCents: Number(result.rows[0].amountCents),
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function getSettlementHistory(groupId: string) {
  const result = await pool.query(
    `
    SELECT
      s.id,
      s.group_id AS "groupId",
      s.from_user_id AS "fromUserId",
      payer.name AS "fromUserName",
      s.to_user_id AS "toUserId",
      recipient.name AS "toUserName",
      s.amount_cents::TEXT AS "amountCents",
      s.settled_at AS "settledAt"
    FROM settlements s
    JOIN users payer ON payer.id = s.from_user_id
    JOIN users recipient ON recipient.id = s.to_user_id
    WHERE s.group_id = $1
    ORDER BY s.settled_at DESC
    `,
    [groupId]
  );

  return result.rows.map((row) => ({
    ...row,
    amountCents: Number(row.amountCents),
  }));
}