import { z } from "zod";

const participantSchema = z.object({
  userId: z.string().uuid("Invalid member ID."),
});

export const createExpenseSchema = z.object({
  description: z.string()
    .trim()
    .min(2, "Description must contain at least 2 characters.")
    .max(200, "Description cannot exceed 200 characters."),

  amountCents: z.number()
    .int()
    .positive()
    .max(100_000_000),

  paidBy: z.string().uuid(),

  categoryId: z.string().uuid(),

  expenseDate: z.string().date(),

  splitMethod: z.enum(["equal", "percentage", "exact"]),

  participants: z.array(
    participantSchema.extend({
      percentage: z.number()
      .positive()
      .max(100)
      .refine(
        (value) => Number.isFinite(value),
        "Percentage must be a valid number."
      )
      .optional(),
      shareCents: z.number().int().positive().optional(),
    })
  )
    .min(1)
    .max(100),
}).superRefine((data, ctx) => {
  const userIds = data.participants.map((p) => p.userId);

  if (new Set(userIds).size !== userIds.length) {
    ctx.addIssue({
      code: "custom",
      message: "A member cannot appear more than once.",
      path: ["participants"],
    });
  }

  if (data.splitMethod === "equal") {
    data.participants.forEach((participant, index) => {
      if (
        participant.percentage !== undefined ||
        participant.shareCents !== undefined
      ) {
        ctx.addIssue({
          code: "custom",
          message: "Equal splits must not include percentages or exact amounts.",
          path: ["participants", index],
        });
      }
    });
  }

  if (data.splitMethod === "percentage") {
    let totalPercentage = 0;

    data.participants.forEach((participant, index) => {
      if (participant.percentage === undefined) {
        ctx.addIssue({
          code: "custom",
          message: "Every participant needs a percentage.",
          path: ["participants", index, "percentage"],
        });
      } else {
        totalPercentage += participant.percentage;
      }

      if (participant.shareCents !== undefined) {
        ctx.addIssue({
          code: "custom",
          message: "Percentage splits must not include exact amounts.",
          path: ["participants", index, "shareCents"],
        });
      }
    });

    if (Math.abs(totalPercentage - 100) > 0.00000001) {
      ctx.addIssue({
        code: "custom",
        message: "Participant percentages must total exactly 100%.",
        path: ["participants"],
      });
    }

      data.participants.forEach((participant, index) => {
      if (
        participant.percentage !== undefined &&
        Math.floor((data.amountCents * participant.percentage) / 100) === 0
      ) {
        ctx.addIssue({
          code: "custom",
          message: "This participant's percentage must allocate at least one cent.",
          path: ["participants", index, "percentage"],
        });
      }
    });
    
  }

  if (data.splitMethod === "exact") {
    let totalCents = 0;

    data.participants.forEach((participant, index) => {
      if (participant.shareCents === undefined) {
        ctx.addIssue({
          code: "custom",
          message: "Every participant needs an exact share in cents.",
          path: ["participants", index, "shareCents"],
        });
      } else {
        totalCents += participant.shareCents;
      }

      if (participant.percentage !== undefined) {
        ctx.addIssue({
          code: "custom",
          message: "Exact splits must not include percentages.",
          path: ["participants", index, "percentage"],
        });
      }
    });

    if (totalCents !== data.amountCents) {
      ctx.addIssue({
        code: "custom",
        message: "Exact participant shares must equal the expense amount.",
        path: ["participants"],
      });
    }
  }
});


export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;