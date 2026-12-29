import { z } from "zod";

export const createSettlementSchema = z.object({
  toUserId: z.string().uuid("Invalid recipient ID."),
  amountCents: z
    .number()
    .int("Amount must be a whole number of cents.")
    .positive("Amount must be greater than zero.")
    .max(100_000_000, "Settlement amount is too large."),
  settledAt: z
    .string()
    .date("Enter a valid settlement date.")
    .optional(),
});

export type CreateSettlementInput = z.infer<
  typeof createSettlementSchema
>;