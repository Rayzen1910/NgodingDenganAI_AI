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

function parseAiResult<T>(
  schema: z.ZodType<T>,
  data: unknown,
  modelUsed: string,
): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    // Only field paths and messages are logged; never the API key or the prompt.
    console.error("[chat] AI response failed schema validation", {
      model: modelUsed,
      issues: result.error.issues.slice(0, 8).map((issue) => ({
        path: issue.path.join(".") || "(root)",
        message: issue.message,
      })),
    });
    throw new ApiError(
      502,
      "AI_RESPONSE_INVALID",
      `The model "${modelUsed}" returned JSON that does not match the expected format. Try again, or set OPENROUTER_MODEL to a stronger model.`,
    );
  }
  return result.data;
}

function formatUserContent(input: ChatRequestInput) {
  const parts: string[] = [];
  if (input.message?.trim()) parts.push(input.message.trim());
  const answerEntries = input.answers
    ? Object.entries(input.answers).filter(([key]) => key !== "_mode")
    : [];
  if (answerEntries.length) {
    const lines = answerEntries.map(([questionId, answer]) => {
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
    ], { model: input.model });

    const raw = parseAiResult(clarifyAiSchema, data, modelUsed);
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

  const isAutoDecide =
    !Array.isArray(input.answers?._mode) &&
    input.answers?._mode === "auto_decide";
  const prdContext = isAutoDecide
    ? "AUTO-DECIDE MODE: The user asked AI to pick every remaining unanswered decision automatically. Choose ONE cohesive, opinionated default for each remaining choice (single tech stack, core MVP features, database schema, explicit Out-of-Scope). Do NOT ask any more follow-up questions. Immediately generate version 1 of the complete PRD plus a concise Roadmap and Tasks breakdown inside the Markdown, and put a short bulleted summary of all picked defaults in assistantMessage so the user can review or revise later."
    : currentPrd
      ? `Current PRD (version ${currentPrd.version}):\n---\n${currentPrd.markdown}\n---\nRevise it based on the latest user request in the conversation.`
      : "Create version 1 of the PRD from the project idea and clarification conversation.";

  const { data, modelUsed } = await requestOpenRouterJson([
    {
      role: "system",
      content: [
        "You are a senior product planner for NgodingDenganAI. Produce a concrete, implementation-ready Product Requirements Document in Markdown for AI coding agents (no generic filler).",
        "Return strict JSON only with keys: markdown (string), changeSummary (string), assistantMessage (string).",
        "The markdown MUST contain these seven top-level sections in this exact order: ## 1. Overview, ## 2. Requirements, ## 3. Core Features, ## 4. User Flow, ## 5. Architecture, ## 6. Database Schema, ## 7. Tech Stack.",
        "Section rules:",
        "- ## 2. Requirements: Separate strictly into three subsections: Fungsional, Non-fungsional (performance, security, and persistence only), and Di luar cakupan (versi awal) to prevent scope creep.",
        "- ## 3. Core Features: Numbered features (3.1, 3.2, ...) with concrete inputs, validations, and CRUD actions — never vague one-liners.",
        "- ## 4. User Flow: Numbered step-by-step scenarios (A., B., ...).",
        "- ## 6. Database Schema: Format each table as a proper Markdown table (| Field | Tipe | Kegunaan |) with explicit PK/FK notes and relations.",
        "- ## 7. Tech Stack: Lock ONE specific tech stack (respect project.techStack if provided; if project.techStack is empty, pick and lock ONE cohesive, modern, beginner-friendly tech stack best suited to rawIdea and justify the choice briefly). Never output 'X or Y' choices or unnecessary dual databases (e.g. PostgreSQL + MongoDB).",
        "Quality-check rules:",
        "- Keep terminology, file names, extensions, and entity names 100% consistent across all 7 sections (e.g., never mix 'siswa/mata pelajaran' with 'mata kuliah', or '.db.backup' with '.db').",
        "- Match platform realities: specify required OS permissions (e.g., POST_NOTIFICATIONS / SCHEDULE_EXACT_ALARM on Android 12+), avoid impossible background-UI claims (e.g., no Toast from WorkManager), and pair key storage (EncryptedSharedPreferences) with actual DB encryption (SQLCipher) when claiming encrypted SQLite.",
        "- Prefer derived SQL queries (COUNT(*)) over redundant mutable summary tables unless caching is explicitly justified, and use current stable stack versions (avoid legacy major versions).",
        "For revisions, return the complete updated PRD (not a diff), a short changeSummary explaining what changed, and a friendly assistantMessage. Write in Bahasa Indonesia unless the user writes in another language.",
        ...(isAutoDecide
          ? [
              "AUTO-DECIDE OVERRIDE: The user clicked 'Pilihkan Semua oleh AI'. You MUST lock one opinionated default for every remaining unanswered choice (single tech stack, MVP features, DB schema, explicit Out-of-Scope). Do NOT ask follow-up questions. Append concise Roadmap (tahapan/milestone) and Tasks (daftar tugas konkret) sections after ## 7. Tech Stack. In assistantMessage, write a brief bulleted summary of the defaults you picked (Tech Stack, Fitur MVP, Skema DB, Out-of-Scope) so the user can review or revise later.",
            ]
          : []),
      ].join("\n"),
    },
    {
      role: "user",
      content: `Project title: ${project.title}\nRaw idea: ${project.rawIdea}\nTech stack: ${project.techStack.join(", ") || "Biar AI yang pilih (empty — pick and lock ONE cohesive, modern, beginner-friendly stack best suited to rawIdea and justify briefly in ## 7. Tech Stack)"}\n\n${prdContext}`,
    },
    ...history,
  ], { model: input.model });

  const raw = parseAiResult(prdAiSchema, data, modelUsed);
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
