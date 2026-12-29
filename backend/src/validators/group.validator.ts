
import { z } from "zod";

export const createGroupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Group name must contain at least 2 characters.")
    .max(80, "Group name cannot exceed 80 characters."),

  currency: z
    .string()
    .trim()
    .length(3, "Currency must be a valid three-letter currency code.")
    .regex(/^[A-Za-z]{3}$/, "Invalid currency code.")
    .transform((value) => value.toUpperCase())
    .default("AUD"),
});

export type CreateGroupInput = z.infer<typeof createGroupSchema>;
