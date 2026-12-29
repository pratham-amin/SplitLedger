
import { z } from "zod";

export const createInvitationSchema = z.object({
  email: z.string()
    .trim()
    .email("Enter a valid email address.")
    .max(255)
    .transform((value) => value.toLowerCase()),

  role: z.enum(["member", "viewer"]).default("member"),
});

export const acceptInvitationSchema = z.object({
  token: z.string().min(32).max(256),
});

export type CreateInvitationInput = z.infer<
  typeof createInvitationSchema
>;

export type AcceptInvitationInput = z.infer<
  typeof acceptInvitationSchema
>;
