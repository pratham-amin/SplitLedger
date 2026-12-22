
import pool from "../config/database.js";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";

interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export async function registerUser(input: RegisterInput) {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();

  const existingUser = await pool.query(
    "SELECT id FROM users WHERE LOWER(email) = $1",
    [email]
  );

  if (existingUser.rows.length > 0) {
    throw new Error("EMAIL_ALREADY_EXISTS");
  }

  const passwordHash = await bcrypt.hash(input.password, 12);

  const result = await pool.query(
    `INSERT INTO users (id, name, email, password_hash)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, created_at`,
    [randomUUID(), name, email, passwordHash]
  );

  return result.rows[0];
}

export async function loginUser(emailInput: string, password: string) {
  const email = emailInput.trim().toLowerCase();

  const result = await pool.query(
    `SELECT id, name, email, password_hash, created_at
     FROM users
     WHERE LOWER(email) = $1`,
    [email]
  );

  const user = result.rows[0];

  if (!user) {
    return null;
  }

  const isValid = await bcrypt.compare(
    password,
    user.password_hash
  );

  if (!isValid) {
    return null;
  }

  const { password_hash: _passwordHash, ...safeUser } = user;

  return safeUser;
}



export async function getUserById(userId: string) {
  const result = await pool.query(
    `SELECT id, name, email, created_at
     FROM users
     WHERE id = $1`,
    [userId]
  );

  return result.rows[0] ?? null;
}
