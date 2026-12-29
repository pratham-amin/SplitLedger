import pool from "../config/database.js";
import { calculateSettlements } from "../utils/settlement.js";

export interface GroupBalance {
  userId: string;
  name: string;
  email: string;
  totalPaidCents: number;
  totalOwedCents: number;
  netCents: number;
}

export async function getGroupBalances(
  groupId: string
): Promise<GroupBalance[]> {
  const result = await pool.query(
    `
    WITH paid AS (
      SELECT
        e.paid_by AS user_id,
        SUM(e.amount_cents)::BIGINT AS total_paid
      FROM expenses e
      WHERE e.group_id = $1
      GROUP BY e.paid_by
    ),
    owed AS (
      SELECT
        es.user_id,
        SUM(es.share_cents)::BIGINT AS total_owed
      FROM expense_splits es
      JOIN expenses e ON e.id = es.expense_id
      WHERE e.group_id = $1
      GROUP BY es.user_id
    ),
    received AS (
      SELECT
        s.to_user_id AS user_id,
        SUM(s.amount_cents)::BIGINT AS total_received
      FROM settlements s
      WHERE s.group_id = $1
      GROUP BY s.to_user_id
    ),
    sent AS (
      SELECT
        s.from_user_id AS user_id,
        SUM(s.amount_cents)::BIGINT AS total_sent
      FROM settlements s
      WHERE s.group_id = $1
      GROUP BY s.from_user_id
    )
    SELECT
      u.id AS "userId",
      u.name,
      u.email,
      COALESCE(p.total_paid, 0)::TEXT AS "totalPaidCents",
      COALESCE(o.total_owed, 0)::TEXT AS "totalOwedCents",
      (
        COALESCE(p.total_paid, 0)
        - COALESCE(o.total_owed, 0)
        + COALESCE(s.total_sent, 0)
        - COALESCE(r.total_received, 0)
      )::TEXT AS "netCents"
    FROM group_members gm
    JOIN users u ON u.id = gm.user_id
    LEFT JOIN paid p ON p.user_id = u.id
    LEFT JOIN owed o ON o.user_id = u.id
    LEFT JOIN received r ON r.user_id = u.id
    LEFT JOIN sent s ON s.user_id = u.id
    WHERE gm.group_id = $1
      AND gm.status = 'active'
    ORDER BY u.name ASC
    `,
    [groupId]
  );

  return result.rows.map((row) => ({
    userId: row.userId,
    name: row.name,
    email: row.email,
    totalPaidCents: Number(row.totalPaidCents),
    totalOwedCents: Number(row.totalOwedCents),
    netCents: Number(row.netCents),
  }));
}

export async function getSuggestedSettlements(groupId: string) {
  const balances = await getGroupBalances(groupId);

  const suggestions = calculateSettlements(
    balances.map((balance) => ({
      userId: balance.userId,
      netCents: balance.netCents,
    }))
  );

  return suggestions;
}