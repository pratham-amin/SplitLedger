
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import pool from "./config/database.js";
import authRoutes from "./routes/auth.routes.js";
import groupRoutes from "./routes/group.route.js";
import expenseRoutes from "./routes/expense.route.js";
import balanceRoutes from "./routes/balance.route.js";
import settlementRoutes from "./routes/settlement.route.js";
import budgetRoutes from "./routes/budget.route.js";
import categoryRoutes from "./routes/category.route.js";

const app = express();

app.use(helmet());

app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
    credentials: true,
  })
);

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use("/api/auth", authRoutes);
app.use("/api/groups", groupRoutes);
app.use("/api/expenses", expenseRoutes);
app.use("/api/balances",balanceRoutes);
app.use("/api/settlements", settlementRoutes);
app.use("/api/budgets", budgetRoutes);
app.use("/api/categories", categoryRoutes);

// Basic health check
app.get("/api/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "SplitLedger backend is running!",
  });
});

// Database health check
app.get("/api/health/db", async (_req, res) => {
  try {
    const result = await pool.query(
      "SELECT NOW() AS current_time"
    );

    res.status(200).json({
      success: true,
      message: "PostgreSQL connected successfully!",
      databaseTime: result.rows[0].current_time,
    });
  } catch (error) {
    console.error("Database health check failed:", error);

    res.status(503).json({
      success: false,
      message: "Database connection failed.",
    });
  }
});

const PORT = Number(process.env.PORT) || 5000;

app.listen(PORT, () => {
  console.log(`SplitLedger server running on port ${PORT}`);
});
