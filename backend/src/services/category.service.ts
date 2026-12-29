import pool from "../config/database.js";
import type { CreateCategoryInput } from "../validators/category.validator.js";

export async function createCategory(
  groupId: string,
  userId: string,
  input: CreateCategoryInput
) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `
      INSERT INTO categories (group_id, name)
      VALUES ($1, $2)
      RETURNING
        id,
        group_id AS "groupId",
        name
      `,
      [groupId, input.name]
    );

    await client.query(
      `
      INSERT INTO audit_log (
        group_id, user_id, action, entity, entity_id, details
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      `,
      [
        groupId,
        userId,
        "CATEGORY_CREATED",
        "category",
        result.rows[0].id,
        JSON.stringify({ name: input.name }),
      ]
    );

    await client.query("COMMIT");
    return result.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");

    if (
      error instanceof Error &&
      "code" in error &&
      error.code === "23505"
    ) {
      throw new Error("CATEGORY_ALREADY_EXISTS");
    }

    throw error;
  } finally {
    client.release();
  }
}

export async function getGroupCategories(groupId: string) {
  const result = await pool.query(
    `
    SELECT
      c.id,
      c.group_id AS "groupId",
      c.name,
      COUNT(DISTINCT e.id)::INTEGER AS "expenseCount"
    FROM categories c
    LEFT JOIN expenses e
      ON e.category_id = c.id
      AND e.group_id = c.group_id
    WHERE c.group_id = $1
    GROUP BY c.id, c.group_id, c.name
    ORDER BY c.name ASC
    `,
    [groupId]
  );

  return result.rows;
}

export async function updateCategory(
  groupId: string,
  categoryId: string,
  userId: string,
  input: CreateCategoryInput
) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `
      UPDATE categories
      SET name = $3
      WHERE id = $1 AND group_id = $2
      RETURNING id, group_id AS "groupId", name
      `,
      [categoryId, groupId, input.name]
    );

    if (result.rowCount === 0) {
      throw new Error("CATEGORY_NOT_FOUND");
    }

    await client.query(
      `
      INSERT INTO audit_log (
        group_id, user_id, action, entity, entity_id, details
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      `,
      [
        groupId,
        userId,
        "CATEGORY_UPDATED",
        "category",
        categoryId,
        JSON.stringify({ name: input.name }),
      ]
    );

    await client.query("COMMIT");
    return result.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");

    if (
      error instanceof Error &&
      "code" in error &&
      error.code === "23505"
    ) {
      throw new Error("CATEGORY_ALREADY_EXISTS");
    }

    throw error;
  } finally {
    client.release();
  }
}

export async function deleteCategory(
  groupId: string,
  categoryId: string,
  userId: string
) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const category = await client.query(
      `
      SELECT id
      FROM categories
      WHERE id = $1 AND group_id = $2
      FOR UPDATE
      `,
      [categoryId, groupId]
    );

    if (category.rowCount === 0) {
      throw new Error("CATEGORY_NOT_FOUND");
    }

    const usage = await client.query(
      `
      SELECT
        EXISTS (
          SELECT 1 FROM expenses
          WHERE group_id = $1 AND category_id = $2
        ) AS "hasExpenses",
        EXISTS (
          SELECT 1 FROM budgets
          WHERE group_id = $1 AND category_id = $2
        ) AS "hasBudgets"
      `,
      [groupId, categoryId]
    );

    if (
      usage.rows[0].hasExpenses ||
      usage.rows[0].hasBudgets
    ) {
      throw new Error("CATEGORY_IN_USE");
    }

    await client.query(
      `DELETE FROM categories WHERE id = $1 AND group_id = $2`,
      [categoryId, groupId]
    );

    await client.query(
      `
      INSERT INTO audit_log (
        group_id, user_id, action, entity, entity_id
      )
      VALUES ($1, $2, $3, $4, $5)
      `,
      [groupId, userId, "CATEGORY_DELETED", "category", categoryId]
    );

    await client.query("COMMIT");

    return { success: true };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}