// Shared response shapes used by client components. No server-only imports.

import type { AiModelId } from "@/lib/ai-models";
export type ProjectStage = "clarify" | "prd" | "tasks" | "ready";
export type TaskStatus = "todo" | "in_progress" | "done";
export type MessageRole = "user" | "assistant" | "system";

export type ProjectSummary = {
  id: string;
  title: string;
  rawIdea: string;
  techStack: string[];
  stage: ProjectStage;
  createdAt: string;
  updatedAt: string;
};

export type QnaOption = {
  id: string;
  label: string;
  description?: string;
};

export type QnaQuestion = {
  id: string;
  question: string;
  options: QnaOption[];
  allowCustom?: boolean;
};

export type QuestionsQnaPayload = {
  type: "questions";
  message: string;
  readyForPrd: boolean;
  questions: QnaQuestion[];
};

export type AnswersQnaPayload = {
  type: "answers";
  answers: Record<string, string | string[]>;
};

export type QnaPayload = QuestionsQnaPayload | AnswersQnaPayload;

export type ProjectMessage = {
  id: string;
  role: MessageRole;
  content: string;
  qnaPayload: QnaPayload | null;
  modelUsed: string | null;
  createdAt: string;
};

export type PrdDocument = {
  id: string;
  version: number;
  markdown: string;
  changeSummary: string | null;
  isCurrent: boolean;
  createdAt: string;
};

export type ProjectTask = {
  id: string;
  phase: string;
  title: string;
  description: string;
  status: TaskStatus;
  orderIndex: number;
  createdAt: string;
};

export type ProjectDetail = ProjectSummary & {
  messages: ProjectMessage[];
  prdDocuments: PrdDocument[];
  tasks: ProjectTask[];
};

export type ChatRequest = {
  message?: string;
  answers?: Record<string, string | string[]>;
  action?: "generate_prd" | "revise_prd";
  model?: AiModelId;
};

export type ChatResult = {
  project: ProjectSummary;
  userMessage: ProjectMessage;
  assistantMessage: ProjectMessage;
  qnaPayload: QnaPayload | null;
  prdDocument: PrdDocument | null;
};

export type GenerateTasksResult = {
  tasks: ProjectTask[];
  project: ProjectSummary;
};

/**
 * The database stores `qna_payload` as loose JSON. Narrow it safely instead
 * of trusting the shape at runtime.
 */
export function asQuestionsPayload(
  payload: QnaPayload | null | undefined,
): QuestionsQnaPayload | null {
  if (!payload || typeof payload !== "object") return null;
  if (payload.type !== "questions") return null;
  const candidate = payload as Partial<QuestionsQnaPayload>;
  if (!Array.isArray(candidate.questions)) return null;
  return {
    type: "questions",
    message: typeof candidate.message === "string" ? candidate.message : "",
    readyForPrd: Boolean(candidate.readyForPrd),
    questions: candidate.questions.filter(
      (question): question is QnaQuestion =>
        Boolean(question) &&
        typeof question.id === "string" &&
        typeof question.question === "string" &&
        Array.isArray(question.options),
    ),
  };
}
