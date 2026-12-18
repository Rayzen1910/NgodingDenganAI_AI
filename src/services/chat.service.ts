import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { prdDocuments, projectMessages, projects } from "@/db/schema";
import { ApiError } from "@/lib/api";
import type { ChatRequestInput, QnaPayload } from "@/validators/projects";
import {
  findOwnedProject,
  messageFields,
  prdFields,
  projectFields,
} from "./projects.service";
import { requestOpenRouterJson, type AiMessage } from "./openrouter.service";

type QuestionsPayload = Extract<QnaPayload, { type: "questions" }>;

const clarifyAiSchema = z.object({
  assistantMessage: z.string().trim().max(4000).optional(),
  readyForPrd: z.boolean().optional(),
  questions: z
    .array(
      z.object({
        question: z.string().trim().min(1).max(500),
        options: z
          .array(
            z.object({
              label: z.string().trim().min(1).max(200),
              description: z.string().trim().max(500).optional(),
            }),
          )
          .max(8)
          .default([]),
        allowCustom: z.boolean().optional(),
      }),
    )
    .max(5)
    .default([]),
});

const prdAiSchema = z.object({
  markdown: z.string().trim().min(1),
  changeSummary: z.string().trim().max(4000).optional(),
  assistantMessage: z.string().trim().max(4000).optional(),
});

function parseAiResult<T>(schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new ApiError(
      500,
      "AI_PROVIDER_ERROR",
      "The AI provider returned an unexpected format. Try again.",
    );
  }
  return result.data;
}

function formatUserContent(input: ChatRequestInput) {
  const parts: string[] = [];
  if (input.message?.trim()) parts.push(input.message.trim());
  if (input.answers && Object.keys(input.answers).length) {
    const lines = Object.entries(input.answers).map(([questionId, answer]) => {
      const text = Array.isArray(answer) ? answer.join(", ") : answer;
      return `- ${questionId}: ${text}`;
    });
    parts.push(`Clarification answers:\n${lines.join("\n")}`);
  }
  if (!parts.length) {
    parts.push(
      input.action === "revise_prd"
        ? "Please revise the PRD."
        : "Generate the PRD now.",
    );
  }
  return parts.join("\n\n");
}

function requestsPrd(input: ChatRequestInput, text: string) {
  return (
    input.action !== undefined ||
    /(\b(generate|create|make|build|write|susun|buat|bikin)\b.{0,20}\bprd\b)|(\bprd\b.{0,20}\b(now|sekarang|langsung)\b)|lanjut.{0,20}prd/i.test(
      text,
    )
  );
}

async function recentHistory(projectId: string): Promise<AiMessage[]> {
  const rows = await db
    .select({ role: projectMessages.role, content: projectMessages.content })
    .from(projectMessages)
    .where(eq(projectMessages.projectId, projectId))
    .orderBy(desc(projectMessages.createdAt), desc(projectMessages.id))
    .limit(20);
  return rows.reverse().map((row) => ({
    role: row.role,
    content: row.content,
  }));
}

function normalizeQuestionsPayload(
  raw: z.infer<typeof clarifyAiSchema>,
): QuestionsPayload {
  const assistantMessage =
    raw.assistantMessage?.trim() ||
    "Saya sudah mencatat ide Anda. Silakan pilih jawaban untuk pertanyaan klarifikasi berikut.";
  return {
    type: "questions",
    message: assistantMessage,
    readyForPrd: raw.readyForPrd ?? false,
    questions: raw.questions.map((question, questionIndex) => ({
      id: `q${questionIndex + 1}`,
      question: question.question,
      allowCustom: question.allowCustom ?? true,
      options: question.options.map((option, optionIndex) => ({
        id: `q${questionIndex + 1}-o${optionIndex + 1}`,
        label: option.label,
        ...(option.description ? { description: option.description } : {}),
      })),
    })),
  };
}

export async function sendChatMessage(
  userId: string,
  projectId: string,
  input: ChatRequestInput,
) {
  const project = await findOwnedProject(userId, projectId);
  if (!project) throw new ApiError(404, "NOT_FOUND", "Project not found.");

  const userContent = formatUserContent(input);
  const [userMessage] = await db
    .insert(projectMessages)
    .values({
      projectId,
      role: "user",
      content: userContent,
      qnaPayload: input.answers
        ? { type: "answers", answers: input.answers }
        : null,
    })
    .returning(messageFields);

  const [currentPrd] = await db
    .select(prdFields)
    .from(prdDocuments)
    .where(
      and(
        eq(prdDocuments.projectId, projectId),
        eq(prdDocuments.isCurrent, true),
      ),
    )
    .orderBy(desc(prdDocuments.version))
    .limit(1);

  const history = await recentHistory(projectId);
  const wantsPrd =
    Boolean(currentPrd) ||
    project.stage !== "clarify" ||
    requestsPrd(input, userContent);

  if (!wantsPrd) {
    const { data, modelUsed } = await requestOpenRouterJson([
      {
        role: "system",
        content:
          "You are the product planning assistant for NgodingDenganAI. Help a builder turn a raw app idea into a clear scope through short multiple-choice clarification questions. Return strict JSON only with keys: assistantMessage (string), readyForPrd (boolean), questions (array of 3-5 objects). Each question object has: question (string), options (array of 2-4 objects with label and optional description), allowCustom (boolean). Start with the most important product decisions: target users, core workflow, data/auth needs, and MVP scope. Do not repeat questions that were already answered. Write in Bahasa Indonesia unless the user writes in another language.",
      },
      {
        role: "user",
        content: `Project title: ${project.title}\nRaw idea: ${project.rawIdea}\nTech stack: ${project.techStack.join(", ") || "(not chosen yet)"}${
          input.answers
            ? `\nSelected answers: ${JSON.stringify(input.answers)}`
            : ""
        }`,
      },
      ...history,
    ]);

    const raw = parseAiResult(clarifyAiSchema, data);
    const qnaPayload = normalizeQuestionsPayload(raw);
    const [assistantMessage] = await db
      .insert(projectMessages)
      .values({
        projectId,
        role: "assistant",
        content: qnaPayload.message,
        qnaPayload,
        modelUsed,
      })
      .returning(messageFields);
    const [updatedProject] = await db
      .update(projects)
      .set({ updatedAt: new Date() })
      .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
      .returning(projectFields);

    return {
      project: updatedProject,
      userMessage,
      assistantMessage,
      qnaPayload,
      prdDocument: null,
    };
  }

  const prdContext = currentPrd
    ? `Current PRD (version ${currentPrd.version}):\n---\n${currentPrd.markdown}\n---\nRevise it based on the latest user request in the conversation.`
    : "Create version 1 of the PRD from the project idea and clarification conversation.";

  const { data, modelUsed } = await requestOpenRouterJson([
    {
      role: "system",
      content:
        "You are a senior product planner for NgodingDenganAI. Produce an implementation-ready Product Requirements Document in Markdown. Return strict JSON only with keys: markdown (string), changeSummary (string), assistantMessage (string). The markdown MUST contain these seven top-level sections in this exact order: ## 1. Overview, ## 2. Requirements, ## 3. Core Features, ## 4. User Flow, ## 5. Architecture, ## 6. Database Schema, ## 7. Tech Stack. Be concrete, concise, and faithful to the user's idea and tech stack. For revisions, return the complete updated PRD (not a diff), a short changeSummary explaining what changed, and a friendly assistantMessage. Write in Bahasa Indonesia unless the user writes in another language.",
    },
    {
      role: "user",
      content: `Project title: ${project.title}\nRaw idea: ${project.rawIdea}\nTech stack: ${project.techStack.join(", ") || "(not chosen yet)"}\n\n${prdContext}`,
    },
    ...history,
  ]);

  const raw = parseAiResult(prdAiSchema, data);
  const isFirstVersion = !currentPrd;
  const changeSummary =
    raw.changeSummary?.trim() ||
    (isFirstVersion
      ? "Initial PRD generated from the project idea and clarification chat."
      : "PRD revised based on chat feedback.");
  const assistantContent =
    raw.assistantMessage?.trim() ||
    (isFirstVersion
      ? "PRD versi 1 telah dibuat."
      : "PRD telah diperbarui ke versi terbaru.");

  const saved = await db.transaction(async (tx) => {
    const [latest] = await tx
      .select({ version: prdDocuments.version })
      .from(prdDocuments)
      .where(eq(prdDocuments.projectId, projectId))
      .orderBy(desc(prdDocuments.version))
      .limit(1);
    const version = (latest?.version ?? 0) + 1;

    await tx
      .update(prdDocuments)
      .set({ isCurrent: false })
      .where(eq(prdDocuments.projectId, projectId));

    const [document] = await tx
      .insert(prdDocuments)
      .values({
        projectId,
        version,
        markdown: raw.markdown,
        changeSummary,
        isCurrent: true,
      })
      .returning(prdFields);

    const [assistantMessage] = await tx
      .insert(projectMessages)
      .values({
        projectId,
        role: "assistant",
        content: assistantContent,
        qnaPayload: null,
        modelUsed,
      })
      .returning(messageFields);

    const [updatedProject] = await tx
      .update(projects)
      .set({
        stage: project.stage === "clarify" ? "prd" : project.stage,
        updatedAt: new Date(),
      })
      .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
      .returning(projectFields);

    return { document, assistantMessage, updatedProject };
  });

  return {
    project: saved.updatedProject,
    userMessage,
    assistantMessage: saved.assistantMessage,
    qnaPayload: null,
    prdDocument: saved.document,
  };
}
