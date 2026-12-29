
import { z } from "zod";

export const updateMemberRoleSchema = z.object({
  role: z.enum(["member", "viewer"], {
    error: "Role must be either member or viewer.",
  }),
});

export type UpdateMemberRoleInput = z.infer<
  typeof updateMemberRoleSchema
>;
