import type { AiModelId } from "@/lib/ai-models";
import type {
  ChatRequest,
  ChatResult,
  GenerateTasksResult,
  ProjectDetail,
  ProjectSummary,
  ProjectTask,
  TaskStatus,
} from "@/lib/project-types";

// Browser-side helpers for the existing API routes. Session cookies and the
// Origin header are sent by the browser automatically for same-origin fetches.

export class ApiClientError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

type ApiErrorBody = {
  error?: { code?: string; message?: string };
};

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      cache: "no-store",
      credentials: "same-origin",
      headers: {
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw new ApiClientError(
      "NETWORK_ERROR",
      "Tidak dapat terhubung ke server. Periksa koneksi Anda lalu coba lagi.",
      0,
    );
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const body = (payload ?? {}) as ApiErrorBody;
    throw new ApiClientError(
      body.error?.code ?? "REQUEST_FAILED",
      body.error?.message ?? "Permintaan gagal. Coba lagi.",
      response.status,
    );
  }

  return (payload as { data: T }).data;
}

export function isAiNotConfigured(error: unknown) {
  return error instanceof ApiClientError && error.code === "AI_NOT_CONFIGURED";
}

export function errorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiClientError) return error.message;
  return fallback;
}

export async function listProjects(limit = 50) {
  const result = await request<ProjectSummary[]>(
    `/api/projects?limit=${limit}&offset=0`,
  );
  return result;
}

export async function createProject(input: {
  title?: string;
  rawIdea: string;
  techStack: string[];
}) {
  return request<ProjectSummary>("/api/projects", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function getProject(id: string) {
  return request<ProjectDetail>(`/api/projects/${encodeURIComponent(id)}`);
}

export async function deleteProject(id: string) {
  return request<{ id: string }>(`/api/projects/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function sendChatMessage(projectId: string, input: ChatRequest) {
  return request<ChatResult>(
    `/api/projects/${encodeURIComponent(projectId)}/chat`,
    { method: "POST", body: JSON.stringify(input) },
  );
}

export async function generateProjectTasks(
  projectId: string,
  model?: AiModelId,
) {
  return request<GenerateTasksResult>(
    `/api/projects/${encodeURIComponent(projectId)}/tasks/generate`,
    {
      method: "POST",
      ...(model ? { body: JSON.stringify({ model }) } : {}),
    },
  );
}

export async function updateTaskStatus(taskId: string, status: TaskStatus) {
  return request<ProjectTask>(`/api/tasks/${encodeURIComponent(taskId)}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}
