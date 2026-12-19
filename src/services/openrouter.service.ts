import "server-only";
import { ApiError } from "@/lib/api";
import { AUTO_MODEL_ID, type AiModelId } from "@/lib/ai-models";
import {
  resolveAiProviderChain,
  type AiProviderTarget,
} from "@/lib/ai-providers";

export type AiMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

// One normal attempt, plus one retry without response_format for free models
// that reject or ignore JSON mode.
const MAX_ATTEMPTS = 2;
const MAX_LOGGED_BODY = 1200;
const JSON_PARSE_FAILED = Symbol("openrouter-json-parse-failed");

function isRetryableStatus(status: number) {
  return [400, 401, 402, 403, 404, 422, 429].includes(status) || status >= 500;
}

// Everything that reaches the console goes through here: no API keys, no long
// bodies. Never log provider API keys directly.
function sanitizeForLog(text: string, apiKey: string) {
  let safe = text;
  if (apiKey) safe = safe.split(apiKey).join("[redacted]");
  return safe
    .replace(/sk-or-[A-Za-z0-9._-]+/gi, "[redacted]")
    .replace(/gsk_[A-Za-z0-9._-]+/gi, "[redacted]")
    .replace(/nvapi-[A-Za-z0-9._-]+/gi, "[redacted]")
    .replace(/AIza[A-Za-z0-9_-]+/g, "[redacted]")
    .replace(/sk-[A-Za-z0-9._-]+/gi, "[redacted]")
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [redacted]")
    .slice(0, MAX_LOGGED_BODY);
}

// Free models sometimes wrap JSON in fences, add prose, or return a bare array.
function parseJsonContent(content: string): unknown | typeof JSON_PARSE_FAILED {
  let cleaned = content.trim();
  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) cleaned = fenced[1].trim();

  const candidates = [cleaned];
  const braceStart = cleaned.indexOf("{");
  const braceEnd = cleaned.lastIndexOf("}");
  if (braceStart >= 0 && braceEnd > braceStart) {
    candidates.push(cleaned.slice(braceStart, braceEnd + 1));
  }
  const bracketStart = cleaned.indexOf("[");
  const bracketEnd = cleaned.lastIndexOf("]");
  if (bracketStart >= 0 && bracketEnd > bracketStart) {
    candidates.push(cleaned.slice(bracketStart, bracketEnd + 1));
  }

  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate);
    } catch {
      // Try the next candidate.
    }
  }
  return JSON_PARSE_FAILED;
}

function providerMessage(bodyText: string) {
  try {
    const parsed = JSON.parse(bodyText) as {
      error?: unknown;
      message?: unknown;
    };
    if (typeof parsed.error === "string") return parsed.error;
    if (parsed.error && typeof parsed.error === "object") {
      const message = (parsed.error as { message?: unknown }).message;
      if (typeof message === "string") return message;
    }
    if (typeof parsed.message === "string") return parsed.message;
  } catch {
    // Not JSON; fall back to the raw body.
  }
  return bodyText;
}

// Free OpenRouter models often do not support response_format. Retry without it
// only when the error points at JSON mode, not for every failure.
function shouldRetryWithoutJsonMode(status: number, message: string) {
  if (![400, 404, 422].includes(status)) return false;
  return /response_format|json[_ ]?mode|json_object|structured output|no endpoints found/i.test(
    message,
  );
}

function providerError(status: number, model: string, provider: string) {
  switch (status) {
    case 401:
    case 403:
      return new ApiError(
        502,
        "AI_AUTH_FAILED",
        `${provider} rejected the API key. Check the API key in .env.local, then restart the dev server.`,
      );
    case 402:
      return new ApiError(
        502,
        "AI_CREDITS_EXHAUSTED",
        `Your ${provider} account has no credits left. Add credits or switch to another configured model.`,
      );
    case 404:
      return new ApiError(
        502,
        "AI_MODEL_NOT_FOUND",
        `${provider} has no model "${model}". Check the configured model ID, then restart the dev server.`,
      );
    case 429:
      return new ApiError(
        429,
        "AI_RATE_LIMITED",
        `${provider} rate limit reached. Wait a minute and try again, or switch to a less busy model.`,
      );
    case 400:
    case 422:
      return new ApiError(
        502,
        "AI_BAD_REQUEST",
        `${provider} rejected the request for "${model}". Use a chat model that supports completions, then restart the dev server.`,
      );
    default:
      if (status >= 500) {
        return new ApiError(
          502,
          "AI_PROVIDER_UNAVAILABLE",
          `${provider} is having problems right now. Try again in a moment.`,
        );
      }
      return new ApiError(
        502,
        "AI_PROVIDER_ERROR",
        "The AI provider returned an error. Try again.",
      );
  }
}

const JSON_ONLY_REMINDER =
  "Reply with a single valid JSON object and nothing else: no markdown fences, no prose before or after.";

function withJsonReminder(messages: AiMessage[]): AiMessage[] {
  const systemIndex = messages.findIndex(
    (message) => message.role === "system",
  );
  if (systemIndex >= 0) {
    const next = [...messages];
    next[systemIndex] = {
      role: "system",
      content: `${messages[systemIndex].content}\n\n${JSON_ONLY_REMINDER}`,
    };
    return next;
  }
  return [{ role: "system", content: JSON_ONLY_REMINDER }, ...messages];
}

async function readBody(response: Response) {
  try {
    return await response.text();
  } catch {
    return "";
  }
}

type SingleModelResult =
  | { ok: true; data: unknown; modelUsed: string }
  | { ok: false; error: ApiError; retryable: boolean };

async function requestSingleTargetJson(
  target: AiProviderTarget,
  messages: AiMessage[],
): Promise<SingleModelResult> {
  const { provider, baseUrl, apiKey, model, headers } = target;
  let useJsonMode = true;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const requestBody: Record<string, unknown> = {
      model,
      messages: useJsonMode ? messages : withJsonReminder(messages),
      temperature: 0.4,
    };
    if (useJsonMode) requestBody.response_format = { type: "json_object" };

    let response: Response;
    try {
      response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          ...headers,
        },
        body: JSON.stringify(requestBody),
        signal: AbortSignal.timeout(25_000),
      });
    } catch (error) {
      const name = error instanceof Error ? error.name : "UnknownError";
      console.error(`[ai:${provider}] request failed`, {
        model,
        attempt,
        jsonMode: useJsonMode,
        error: name,
      });
      const timedOut = name === "TimeoutError" || name === "AbortError";
      return {
        ok: false,
        retryable: true,
        error: new ApiError(
          502,
          "AI_PROVIDER_UNREACHABLE",
          timedOut
            ? `${provider} did not answer within 60 seconds. Try again.`
            : `Could not reach ${provider}. Check your connection and try again.`,
        ),
      };
    }

    if (!response.ok) {
      const rawBody = await readBody(response);
      const message = providerMessage(rawBody);
      console.error(`[ai:${provider}] non-2xx response`, {
        model,
        status: response.status,
        statusText: response.statusText,
        attempt,
        jsonMode: useJsonMode,
        error: sanitizeForLog(rawBody, apiKey),
      });

      if (useJsonMode && shouldRetryWithoutJsonMode(response.status, message)) {
        console.warn(
          `[ai:${provider}] retrying ${model} without response_format after status ${response.status}`,
        );
        useJsonMode = false;
        continue;
      }

      return {
        ok: false,
        retryable: isRetryableStatus(response.status),
        error: providerError(response.status, model, provider),
      };
    }

    let payload: {
      model?: unknown;
      error?: unknown;
      choices?: Array<{
        finish_reason?: unknown;
        message?: { content?: unknown };
      }>;
    };
    try {
      payload = (await response.json()) as typeof payload;
    } catch {
      console.error("[openrouter] response body was not JSON", {
        model,
        status: response.status,
        attempt,
        jsonMode: useJsonMode,
      });
      return {
        ok: false,
        retryable: true,
        error: new ApiError(
          502,
          "AI_RESPONSE_UNREADABLE",
          `${provider} returned a response the app could not read. Try again.`,
        ),
      };
    }

    if (payload.error != null) {
      const errorText =
        typeof payload.error === "string"
          ? payload.error
          : JSON.stringify(payload.error);
      console.error(`[ai:${provider}] 200 response contained error`, {
        model,
        status: response.status,
        attempt,
        jsonMode: useJsonMode,
        lateCommit: response.headers.get("x-inferway-late-commit"),
        error: sanitizeForLog(errorText, apiKey),
      });
      return {
        ok: false,
        retryable: true,
        error: new ApiError(
          502,
          "AI_PROVIDER_ERROR",
          `${provider} returned an error in the response body. Try again.`,
        ),
      };
    }

    const content = payload.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      console.error("[openrouter] empty message content", {
        model,
        status: response.status,
        attempt,
        jsonMode: useJsonMode,
        finishReason: payload.choices?.[0]?.finish_reason,
      });
      if (useJsonMode && attempt < MAX_ATTEMPTS) {
        useJsonMode = false;
        continue;
      }
      return {
        ok: false,
        retryable: true,
        error: new ApiError(
          502,
          "AI_EMPTY_RESPONSE",
          `The model "${model}" returned an empty message. Try again or select a different model.`,
        ),
      };
    }

    const data = parseJsonContent(content);
    if (data !== JSON_PARSE_FAILED) {
      const resolvedModel =
        typeof payload.model === "string" && payload.model.trim()
          ? payload.model
          : model;
      return { ok: true, data, modelUsed: `${provider}:${resolvedModel}` };
    }

    console.error("[openrouter] response content was not valid JSON", {
      model,
      attempt,
      jsonMode: useJsonMode,
      preview: sanitizeForLog(content, apiKey),
    });
    if (useJsonMode && attempt < MAX_ATTEMPTS) {
      console.warn(
        `[openrouter] retrying ${model} without response_format because the reply was not JSON`,
      );
      useJsonMode = false;
      continue;
    }
    return {
      ok: false,
      retryable: true,
      error: new ApiError(
        502,
        "AI_INVALID_JSON",
        `The model "${model}" did not return valid JSON. Try again, or select a different model.`,
      ),
    };
  }

  return {
    ok: false,
    retryable: true,
    error: new ApiError(
      502,
      "AI_PROVIDER_ERROR",
      "The AI provider returned an error. Try again.",
    ),
  };
}

// Server-only multi-provider AI wrapper. API keys never leave the server.
export async function requestOpenRouterJson(
  messages: AiMessage[],
  options?: { model?: AiModelId },
) {
  const chain = resolveAiProviderChain(options?.model);
  if (chain.length === 0) {
    throw new ApiError(
      500,
      "AI_NOT_CONFIGURED",
      "No AI provider configured. Set NINE_ROUTER_API_KEY, GROQ_API_KEY, OPENROUTER_API_KEY, or CUSTOM_AI_* in .env.local.",
    );
  }

  let lastError: ApiError | null = null;

  for (let index = 0; index < chain.length; index += 1) {
    const target = chain[index];
    const result = await requestSingleTargetJson(target, messages);
    if (result.ok) {
      console.info("[ai] succeeded", {
        requested: options?.model ?? AUTO_MODEL_ID,
        modelUsed: result.modelUsed,
        fallbackAttempt: index + 1,
      });
      return { data: result.data, modelUsed: result.modelUsed };
    }

    lastError = result.error;
    if (!result.retryable || index === chain.length - 1) {
      throw result.error;
    }

    const next = chain[index + 1];
    console.warn("[ai] falling back to next provider/model", {
      failed: `${target.provider}:${target.model}`,
      code: result.error.code,
      next: `${next.provider}:${next.model}`,
    });
  }

  throw (
    lastError ??
    new ApiError(
      502,
      "AI_PROVIDER_ERROR",
      "The AI provider returned an error. Try again.",
    )
  );
}
