
import pool from "../config/database.js";
import type { PoolClient } from "pg";
import type { CreateExpenseInput } from "../validators/expense.validator.js";


interface ExpenseSplit {
  userId: string;
  shareCents: number;
}

/**
 * Calculates integer-cent allocations for each split method.
 */
function calculateSplits(input: CreateExpenseInput): ExpenseSplit[] {
  const participants = [...input.participants].sort((a, b) =>
    a.userId.localeCompare(b.userId)
  );

  if (input.splitMethod === "equal") {
    const count = participants.length;

    if (input.amountCents < count) {
      throw new Error("AMOUNT_TOO_SMALL_FOR_EQUAL_SPLIT");
    }

    const baseShare = Math.floor(input.amountCents / count);
    let remainder = input.amountCents % count;

    return participants.map((participant) => {
      const extraCent = remainder > 0 ? 1 : 0;
      remainder -= extraCent;

      return {
        userId: participant.userId,
        shareCents: baseShare + extraCent,
      };
    });
  }

  if (input.splitMethod === "exact") {
    const splits = participants.map((participant) => {
      if (participant.shareCents === undefined) {
        throw new Error("INVALID_EXACT_SPLIT");
      }

      return {
        userId: participant.userId,
        shareCents: participant.shareCents,
      };
    });

    const total = splits.reduce(
      (sum, split) => sum + split.shareCents,
      0
    );

    if (total !== input.amountCents) {
      throw new Error("INVALID_EXACT_SPLIT_TOTAL");
    }

    return splits;
  }

  // Percentage split: use the largest-remainder method
  // to ensure the final integer-cent allocations add up exactly.
  const allocations = participants.map((participant) => {
    if (participant.percentage === undefined) {
      throw new Error("INVALID_PERCENTAGE_SPLIT");
    }

    const rawShare =
      (input.amountCents * participant.percentage) / 100;

    const baseShare = Math.floor(rawShare);

    return {
      userId: participant.userId,
      shareCents: baseShare,
      fractionalRemainder: rawShare - baseShare,
    };
  });

  const allocated = allocations.reduce(
    (sum, allocation) => sum + allocation.shareCents,
    0
  );

  let remaining = input.amountCents - allocated;

  // Each participant can receive at most one additional cent
  // using the largest-remainder allocation method.
  if (
    remaining < 0 ||
    remaining > allocations.length
  ) {
    throw new Error("INVALID_PERCENTAGE_ALLOCATION");
  }

  const remainderOrder = [...allocations].sort(
    (a, b) =>
      b.fractionalRemainder - a.fractionalRemainder ||
      a.userId.localeCompare(b.userId)
  );

  for (let index = 0; index < remaining; index += 1) {
    remainderOrder[index]!.shareCents += 1;
  }


  const splits = allocations.map((allocation) => ({
    userId: allocation.userId,
    shareCents: allocation.shareCents,
  }));

  if (
    splits.some((split) => split.shareCents <= 0) ||
    splits.reduce((sum, split) => sum + split.shareCents, 0) !==
      input.amountCents
  ) {
    throw new Error("INVALID_PERCENTAGE_ALLOCATION");
  }

  return splits;
}

/**
 * Creates an expense and its participant splits atomically.
 */
export async function createExpense(
  groupId: string,
  createdBy: string,
  input: CreateExpenseInput,
  idempotencyKey?: string
) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Verify that the group exists and lock it during this transaction.
    const groupResult = await client.query(
      `SELECT id FROM groups WHERE id = $1 FOR UPDATE`,
      [groupId]
    );

    if (groupResult.rows.length === 0) {
      throw new Error("GROUP_NOT_FOUND");
    }

    // Return the original expense if this request was already processed.
      if (idempotencyKey) {
        const existingResult = await client.query(
          `SELECT *
          FROM expenses
          WHERE group_id = $1
            AND created_by = $2
            AND idempotency_key = $3`,
          [groupId, createdBy, idempotencyKey]
        );

        if (existingResult.rows.length > 0) {
          const existingExpense = existingResult.rows[0];

          const existingSplits = await client.query(
            `SELECT user_id, share_cents
            FROM expense_splits
            WHERE expense_id = $1
              AND group_id = $2`,
            [existingExpense.id, groupId]
          );

          await client.query("COMMIT");

          return {
            ...existingExpense,
            amount_cents: Number(existingExpense.amount_cents),
            splits: existingSplits.rows.map((split) => ({
              userId: split.user_id,
              shareCents: Number(split.share_cents),
            })),
            idempotentReplay: true,
          };
        }
      }

    // Verify the payer and every participant are active members.
    const requiredUserIds = [
      ...new Set([
        input.paidBy,
        ...input.participants.map((participant) => participant.userId),
      ]),
    ];

    const memberResult = await client.query(
      `SELECT user_id
       FROM group_members
       WHERE group_id = $1
         AND user_id = ANY($2::uuid[])
         AND status = 'active'
       FOR SHARE`,
      [groupId, requiredUserIds]
    );

    if (memberResult.rows.length !== requiredUserIds.length) {
      throw new Error("INVALID_GROUP_MEMBER");
    }

    // Verify the category belongs to this group.
    const categoryResult = await client.query(
      `SELECT id
       FROM categories
       WHERE id = $1 AND group_id = $2
       FOR SHARE`,
      [input.categoryId, groupId]
    );

    if (categoryResult.rows.length === 0) {
      throw new Error("CATEGORY_NOT_FOUND");
    }

    const splits = calculateSplits(input);

    // Insert the expense.
    const expenseResult = await client.query(
      `INSERT INTO expenses (
          group_id,
          paid_by,
          created_by,
          category_id,
          amount_cents,
          description,
          split_method,
          expense_date,
          idempotency_key
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        groupId,
        input.paidBy,
        createdBy,
        input.categoryId,
        input.amountCents,
        input.description,
        input.splitMethod,
        input.expenseDate,
        idempotencyKey ?? null,
      ]
    );

    const expense = expenseResult.rows[0];

    // Insert all participant splits.
    for (const split of splits) {
      await client.query(
        `INSERT INTO expense_splits (
           expense_id,
           group_id,
           user_id,
           share_cents
         )
         VALUES ($1, $2, $3, $4)`,
        [
          expense.id,
          groupId,
          split.userId,
          split.shareCents,
        ]
      );
    }

    // Record the action in the audit log.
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
        createdBy,
        "expense.created",
        "expense",
        expense.id,
        JSON.stringify({
          amountCents: input.amountCents,
          splitMethod: input.splitMethod,
          participantCount: splits.length,
        }),
      ]
    );

    await client.query("COMMIT");

    return {
      ...expense,
      amount_cents: Number(expense.amount_cents),
      splits,
      idempotentReplay: false,
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}


export interface ExpenseFilters {
  page: number;
  limit: number;
  categoryId?: string;
  startDate?: string;
  endDate?: string;
}

export async function getGroupExpenses(
  groupId: string,
  filters: ExpenseFilters
) {
  const conditions = ["e.group_id = $1"];
  const values: (string | number)[] = [groupId];

  if (filters.categoryId) {
    values.push(filters.categoryId);
    conditions.push(`e.category_id = $${values.length}`);
  }

  if (filters.startDate) {
    values.push(filters.startDate);
    conditions.push(`e.expense_date >= $${values.length}`);
  }

  if (filters.endDate) {
    values.push(filters.endDate);
    conditions.push(`e.expense_date <= $${values.length}`);
  }

  const offset = (filters.page - 1) * filters.limit;

  values.push(filters.limit);
  const limitParameter = `$${values.length}`;

  values.push(offset);
  const offsetParameter = `$${values.length}`;

  const result = await pool.query(
    `SELECT
       e.id,
       e.group_id,
       e.description,
       e.amount_cents,
       e.split_method,
       e.expense_date,
       e.created_at,
       e.paid_by,
       payer.name AS payer_name,
       e.category_id,
       c.name AS category_name
       
     FROM expenses e
     INNER JOIN users payer ON payer.id = e.paid_by
     INNER JOIN categories c
       ON c.id = e.category_id AND c.group_id = e.group_id
     WHERE ${conditions.join(" AND ")}
     ORDER BY e.expense_date DESC, e.created_at DESC
     LIMIT ${limitParameter}
     OFFSET ${offsetParameter}`,
    values
  );

  const countResult = await pool.query(
  `SELECT COUNT(*)::int AS total
   FROM expenses e
   WHERE ${conditions.join(" AND ")}`,
  values.slice(0, values.length - 2)
);

const total = Number(countResult.rows[0].total);

  return {
    expenses: result.rows.map((expense) => ({
      ...expense,
      amount_cents: Number(expense.amount_cents),
    })),
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.ceil(total / filters.limit),
    },
  };
}

/**
 * Retrieves one expense and all its participant shares.
 */
export async function getExpenseById(
  groupId: string,
  expenseId: string
) {
  const expenseResult = await pool.query(
    `SELECT
       e.id,
       e.group_id,
       e.description,
       e.amount_cents,
       e.split_method,
       e.expense_date,
       e.created_at,
       e.paid_by,
       payer.name AS payer_name,
       e.created_by,
       creator.name AS creator_name,
       e.category_id,
       c.name AS category_name
     FROM expenses e
     INNER JOIN users payer ON payer.id = e.paid_by
     INNER JOIN users creator ON creator.id = e.created_by
     INNER JOIN categories c
       ON c.id = e.category_id AND c.group_id = e.group_id
     WHERE e.id = $1 AND e.group_id = $2`,
    [expenseId, groupId]
  );

  if (expenseResult.rows.length === 0) {
    return null;
  }

  const expense = expenseResult.rows[0];

  const splitsResult = await pool.query(
    `SELECT
       es.user_id,
       u.name AS user_name,
       es.share_cents
     FROM expense_splits es
     INNER JOIN users u ON u.id = es.user_id
     WHERE es.expense_id = $1 AND es.group_id = $2
     ORDER BY u.name ASC`,
    [expenseId, groupId]
  );

  return {
    ...expense,
    amount_cents: Number(expense.amount_cents),
    splits: splitsResult.rows.map((split) => ({
      ...split,
      share_cents: Number(split.share_cents),
    })),
  };
}


/**
 * Checks whether a user can modify a particular expense.
 * Owners can modify any expense; members can modify their own.
 */
async function verifyExpensePermission(
  client: PoolClient,
  groupId: string,
  expenseId: string,
  userId: string
) {
  const result = await client.query(
    `SELECT
       e.id,
       e.created_by,
       gm.role
     FROM expenses e
     INNER JOIN group_members gm
       ON gm.group_id = e.group_id
      AND gm.user_id = $3
      AND gm.status = 'active'
     WHERE e.id = $1
       AND e.group_id = $2
     FOR UPDATE OF e`,
    [expenseId, groupId, userId]
  );

  if (result.rows.length === 0) {
    throw new Error("EXPENSE_NOT_FOUND");
  }

  const expense = result.rows[0];

  if (
    expense.role !== "owner" &&
    !(expense.role === "member" && expense.created_by === userId)
  ) {
    throw new Error("EXPENSE_PERMISSION_DENIED");
  }

  return expense;
}

/**
 * Updates an expense and replaces its splits atomically.
 */
export async function updateExpense(
  groupId: string,
  expenseId: string,
  updatedBy: string,
  input: CreateExpenseInput
) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    await verifyExpensePermission(
      client,
      groupId,
      expenseId,
      updatedBy
    );

    const requiredUserIds = [
      ...new Set([
        input.paidBy,
        ...input.participants.map((participant) => participant.userId),
      ]),
    ];

    const memberResult = await client.query(
      `SELECT user_id
       FROM group_members
       WHERE group_id = $1
         AND user_id = ANY($2::uuid[])
         AND status = 'active'
       FOR SHARE`,
      [groupId, requiredUserIds]
    );

    if (memberResult.rows.length !== requiredUserIds.length) {
      throw new Error("INVALID_GROUP_MEMBER");
    }

    const categoryResult = await client.query(
      `SELECT id
       FROM categories
       WHERE id = $1 AND group_id = $2
       FOR SHARE`,
      [input.categoryId, groupId]
    );

    if (categoryResult.rows.length === 0) {
      throw new Error("CATEGORY_NOT_FOUND");
    }

    const splits = calculateSplits(input);

    await client.query(
      `UPDATE expenses
       SET paid_by = $1,
           category_id = $2,
           amount_cents = $3,
           description = $4,
           split_method = $5,
           expense_date = $6,
           updated_at = NOW()
       WHERE id = $7 AND group_id = $8`,
      [
        input.paidBy,
        input.categoryId,
        input.amountCents,
        input.description,
        input.splitMethod,
        input.expenseDate,
        expenseId,
        groupId,
      ]
    );

    await client.query(
      `DELETE FROM expense_splits
       WHERE expense_id = $1 AND group_id = $2`,
      [expenseId, groupId]
    );

    for (const split of splits) {
      await client.query(
        `INSERT INTO expense_splits (
           expense_id,
           group_id,
           user_id,
           share_cents
         )
         VALUES ($1, $2, $3, $4)`,
        [expenseId, groupId, split.userId, split.shareCents]
      );
    }

    await client.query(
      `INSERT INTO audit_log (
         group_id, user_id, action, entity, entity_id, details
       )
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        groupId,
        updatedBy,
        "expense.updated",
        "expense",
        expenseId,
        JSON.stringify({
          amountCents: input.amountCents,
          splitMethod: input.splitMethod,
          participantCount: splits.length,
        }),
      ]
    );

    const result = await client.query(
      `SELECT * FROM expenses WHERE id = $1 AND group_id = $2`,
      [expenseId, groupId]
    );

    await client.query("COMMIT");

    return {
      ...result.rows[0],
      amount_cents: Number(result.rows[0].amount_cents),
      splits,
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Deletes an expense and its splits atomically.
 */
export async function deleteExpense(
  groupId: string,
  expenseId: string,
  deletedBy: string
) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    await verifyExpensePermission(
      client,
      groupId,
      expenseId,
      deletedBy
    );

    await client.query(
      `INSERT INTO audit_log (
         group_id, user_id, action, entity, entity_id
       )
       VALUES ($1, $2, $3, $4, $5)`,
      [groupId, deletedBy, "expense.deleted", "expense", expenseId]
    );

    await client.query(
      `DELETE FROM expenses
       WHERE id = $1 AND group_id = $2`,
      [expenseId, groupId]
    );

    await client.query("COMMIT");

    return { id: expenseId };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
