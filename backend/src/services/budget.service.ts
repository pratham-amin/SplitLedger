import pool from "../config/database.js";
import type { CreateBudgetInput } from "../validators/budget.validator.js";

export async function createOrUpdateBudget(
  groupId: string,
  userId: string,
  input: CreateBudgetInput
) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Verify that the category belongs to this group.
    const category = await client.query(
      `
      SELECT id
      FROM categories
      WHERE id = $1 AND group_id = $2
      `,
      [input.categoryId, groupId]
    );

    if (category.rowCount === 0) {
      throw new Error("CATEGORY_NOT_FOUND");
    }

    const result = await client.query(
      `
      INSERT INTO budgets (
        group_id,
        category_id,
        month_start,
        limit_cents
      )
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (group_id, category_id, month_start)
      DO UPDATE SET
        limit_cents = EXCLUDED.limit_cents
      RETURNING
        id,
        group_id AS "groupId",
        category_id AS "categoryId",
        month_start AS "monthStart",
        limit_cents::TEXT AS "limitCents"
      `,
      [
        groupId,
        input.categoryId,
        input.monthStart,
        input.limitCents,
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
        userId,
        "BUDGET_UPDATED",
        "budget",
        result.rows[0].id,
        JSON.stringify({
          categoryId: input.categoryId,
          monthStart: input.monthStart,
          limitCents: input.limitCents,
        }),
      ]
    );

    await client.query("COMMIT");

    return {
      ...result.rows[0],
      limitCents: Number(result.rows[0].limitCents),
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function getGroupBudgets(
  groupId: string,
  monthStart: string
) {
  const result = await pool.query(
    `
    SELECT
      b.id,
      b.group_id AS "groupId",
      b.category_id AS "categoryId",
      c.name AS "categoryName",
      b.month_start AS "monthStart",
      b.limit_cents::TEXT AS "limitCents",
      COALESCE(SUM(e.amount_cents), 0)::TEXT AS "spentCents"
    FROM budgets b
    JOIN categories c
      ON c.id = b.category_id
      AND c.group_id = b.group_id
    LEFT JOIN expenses e
      ON e.group_id = b.group_id
      AND e.category_id = b.category_id
      AND e.expense_date >= b.month_start
      AND e.expense_date < (b.month_start + INTERVAL '1 month')
    WHERE b.group_id = $1
      AND b.month_start = $2
    GROUP BY
      b.id,
      b.group_id,
      b.category_id,
      c.name,
      b.month_start,
      b.limit_cents
    ORDER BY c.name ASC
    `,
    [groupId, monthStart]
  );

  return result.rows.map((row) => {
    const limitCents = Number(row.limitCents);
    const spentCents = Number(row.spentCents);

    return {
      ...row,
      limitCents,
      spentCents,
      remainingCents: limitCents - spentCents,
      progressPercentage: Math.round(
        (spentCents / limitCents) * 100
      ),
      isOverBudget: spentCents > limitCents,
    };
  });
}