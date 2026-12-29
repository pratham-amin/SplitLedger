import { z } from "zod";

export const createCategorySchema = z.object({
  name: z.string()
    .trim()
    .min(2, "Category name must contain at least 2 characters.")
    .max(50, "Category name cannot exceed 50 characters."),
});

export const updateCategorySchema = createCategorySchema;

export type CreateCategoryInput = z.infer<
  typeof createCategorySchema
>;