import "server-only";
import { ApiError } from "@/lib/api";
import { env } from "@/lib/env";

export type AiMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_MODEL = "openai/gpt-4o-mini";

function configuredModel() {
  return env.OPENROUTER_MODEL?.trim() || DEFAULT_MODEL;
}

function parseJsonContent(content: string): unknown {
  let cleaned = content.trim();
  const fenced = cleaned.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced) cleaned = fenced[1].trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        // Fall through to the shared error below.
      }
    }
  }
  throw new ApiError(
    500,
    "AI_PROVIDER_ERROR",
    "The AI provider returned an unreadable response. Try again.",
  );
}

// Server-only OpenRouter wrapper. The API key never leaves the server.
export async function requestOpenRouterJson(messages: AiMessage[]) {
  const apiKey = env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) {
    throw new ApiError(
      500,
      "AI_NOT_CONFIGURED",
      "Set OPENROUTER_API_KEY in .env.local to use AI features.",
    );
  }

  const model = configuredModel();
  let response: Response;
  try {
    response = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": env.BETTER_AUTH_URL,
        "X-Title": "NgodingDenganAI",
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.4,
        response_format: { type: "json_object" },
      }),
      signal: AbortSignal.timeout(60_000),
    });
  } catch (error) {
    console.error(
      "OpenRouter request failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
    throw new ApiError(
      500,
      "AI_PROVIDER_ERROR",
      "The AI provider could not be reached. Try again.",
    );
  }

  if (!response.ok) {
    console.error("OpenRouter returned status:", response.status);
    throw new ApiError(
      500,
      "AI_PROVIDER_ERROR",
      "The AI provider returned an error. Try again.",
    );
  }

  let payload: {
    model?: unknown;
    choices?: Array<{ message?: { content?: unknown } }>;
  };
  try {
    payload = (await response.json()) as typeof payload;
  } catch {
    throw new ApiError(
      500,
      "AI_PROVIDER_ERROR",
      "The AI provider returned an unreadable response. Try again.",
    );
  }

  const content = payload.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new ApiError(
      500,
      "AI_PROVIDER_ERROR",
      "The AI provider returned an empty response. Try again.",
    );
  }

  const modelUsed =
    typeof payload.model === "string" && payload.model.trim()
      ? payload.model
      : model;
  return { data: parseJsonContent(content), modelUsed };
}
