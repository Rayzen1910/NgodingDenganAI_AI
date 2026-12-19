import { z } from "zod";
import { aiModelIdSchema } from "@/lib/ai-models";

export const projectIdSchema = z.string().uuid();
export const taskIdSchema = z.string().uuid();

export const projectStageSchema = z.enum([
  "clarify",
  "prd",
  "tasks",
  "ready",
]);
export const taskStatusSchema = z.enum(["todo", "in_progress", "done"]);

const techStackItem = z.string().trim().min(1).max(60);

export const createProjectSchema = z
  .object({
    title: z.string().trim().max(160).optional(),
    rawIdea: z.string().trim().min(1).max(10_000),
    techStack: z.array(techStackItem).max(30).default([]),
  })
  .strict();

export const listProjectsSchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(20),
    offset: z.coerce.number().int().min(0).max(1_000_000).default(0),
  })
  .strict();

export const qnaAnswerValueSchema = z.union([
  z.string().trim().max(4000),
  z.array(z.string().trim().max(4000)).max(30),
]);
export const qnaAnswersSchema = z.record(
  z.string().trim().min(1).max(120),
  qnaAnswerValueSchema,
);

export const chatRequestSchema = z
  .object({
    message: z.string().trim().max(8000).optional(),
    answers: qnaAnswersSchema.optional(),
    action: z.enum(["generate_prd", "revise_prd"]).optional(),
    model: aiModelIdSchema.optional(),
  })
  .strict()
  .refine(
    (value) =>
      Boolean(value.message) ||
      value.answers !== undefined ||
      value.action !== undefined,
    "Provide a message, answers, or an action.",
  );

export const generateTasksRequestSchema = z
  .object({
    model: aiModelIdSchema.optional(),
  })
  .strict();

export const qnaOptionSchema = z.object({
  id: z.string().trim().min(1).max(80),
  label: z.string().trim().min(1).max(200),
  description: z.string().trim().max(500).optional(),
});
export const qnaQuestionSchema = z.object({
  id: z.string().trim().min(1).max(80),
  question: z.string().trim().min(1).max(500),
  options: z.array(qnaOptionSchema).max(8).default([]),
  allowCustom: z.boolean().optional(),
});
export const qnaPayloadSchema = z.object({
  type: z.literal("questions"),
  message: z.string().trim().min(1).max(4000),
  readyForPrd: z.boolean(),
  questions: z.array(qnaQuestionSchema).max(5),
});
export const answersPayloadSchema = z.object({
  type: z.literal("answers"),
  answers: qnaAnswersSchema,
});

export type QnaPayload =
  | z.infer<typeof qnaPayloadSchema>
  | z.infer<typeof answersPayloadSchema>;

export const updateTaskSchema = z
  .object({ status: taskStatusSchema })
  .strict();

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type ListProjectsInput = z.infer<typeof listProjectsSchema>;
export type ChatRequestInput = z.infer<typeof chatRequestSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
