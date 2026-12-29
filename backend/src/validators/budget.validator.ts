import { z } from "zod";

export const createBudgetSchema = z.object({
  categoryId: z.string().uuid("Invalid category ID."),
  monthStart: z
    .string()
    .date("Enter a valid date.")
    .refine(
      (date) => date.endsWith("-01"),
      "Budget month must start on the first day."
    ),
  limitCents: z
    .number()
    .int("Budget must be a whole number of cents.")
    .positive("Budget must be greater than zero.")
    .max(100_000_000, "Budget cannot exceed $1,000,000."),
});

export type CreateBudgetInput = z.infer<
  typeof createBudgetSchema
>;