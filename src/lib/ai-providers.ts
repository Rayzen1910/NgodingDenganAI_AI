import "server-only";
import { AUTO_MODEL_ID } from "@/lib/ai-models";
import { env } from "@/lib/env";

export type AiProviderTarget = {
  provider: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  headers?: Record<string, string>;
};

const OPENROUTER_FREE_MODELS = [
  "z-ai/glm-5.3:free",
  "meta/muse-ember-1.1:free",
  "nvidia/nemotron-3-ultra-550b-a55b:free",
  "google/gemma-4-31b-it:free",
  "openrouter/free",
] as const;

function trimSlash(url: string) {
  return url.replace(/\/+$/, "");
}

export function resolveAiProviderChain(
  requestedModel?: string,
): AiProviderTarget[] {
  const chain: AiProviderTarget[] = [];

  const nineKey = process.env.NINE_ROUTER_API_KEY?.trim();
  if (nineKey) {
    const nineBase = trimSlash(
      process.env.NINE_ROUTER_BASE_URL?.trim() || "http://localhost:20128/v1",
    );
    const nineModel = process.env.NINE_ROUTER_MODEL?.trim() || "gpt-4o-mini";
    chain.push({
      provider: "9router",
      baseUrl: nineBase,
      apiKey: nineKey,
      model: nineModel,
    });
  }

  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (groqKey) {
    const groqModel =
      process.env.GROQ_MODEL?.trim() || "llama-3.3-70b-versatile";
    chain.push({
      provider: "groq",
      baseUrl: "https://api.groq.com/openai/v1",
      apiKey: groqKey,
      model: groqModel,
    });
  }

  const openRouterKey = env.OPENROUTER_API_KEY?.trim();
  if (openRouterKey) {
    const seen = new Set<string>();
    const candidates = [
      requestedModel && requestedModel !== AUTO_MODEL_ID
        ? requestedModel.trim()
        : "",
      env.OPENROUTER_MODEL?.trim() || "",
      ...OPENROUTER_FREE_MODELS,
    ];
    for (const model of candidates) {
      if (!model || seen.has(model)) continue;
      seen.add(model);
      chain.push({
        provider: "openrouter",
        baseUrl: "https://openrouter.ai/api/v1",
        apiKey: openRouterKey,
        model,
        headers: {
          "HTTP-Referer": env.BETTER_AUTH_URL,
          "X-Title": "NgodingDenganAI",
        },
      });
    }
  }

  const inferwayKey = process.env.INFERWAY_API_KEY?.trim();
  if (inferwayKey) {
    const primary =
      process.env.INFERWAY_MODEL?.trim() || "qwen/qwen4-35b-a3b-uncensored";
    const fallback = "inferway/qwen3.8-27b-uncensored";
    const models = primary === fallback ? [primary] : [primary, fallback];
    for (const model of models) {
      chain.push({
        provider: "inferway",
        baseUrl: "https://api.inferway.ai/v1",
        apiKey: inferwayKey,
        model,
      });
    }
  }

  const malibuKey = process.env.MALIBU_API_KEY?.trim();
  if (malibuKey) {
    chain.push({
      provider: "malibu",
      baseUrl: "https://api.malibu.tech/v1",
      apiKey: malibuKey,
      model: process.env.MALIBU_MODEL?.trim() || "glm-5.3-flash-uncensored",
    });
  }

  const customBase = process.env.CUSTOM_AI_BASE_URL?.trim();
  const customKey = process.env.CUSTOM_AI_API_KEY?.trim();
  const customModel = process.env.CUSTOM_AI_MODEL?.trim();
  if (customBase && customKey && customModel) {
    chain.push({
      provider: "custom",
      baseUrl: trimSlash(customBase),
      apiKey: customKey,
      model: customModel,
    });
  }

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    chain.push({
      provider: "gemini",
      baseUrl: trimSlash(
        "https://generativelanguage.googleapis.com/v1beta/openai/",
      ),
      apiKey: geminiKey,
      model: process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash",
    });
  }

  const nvidiaKey = process.env.NVIDIA_API_KEY?.trim();
  const nvidiaModel = process.env.NVIDIA_MODEL?.trim();
  if (nvidiaKey && nvidiaModel) {
    chain.push({
      provider: "nvidia",
      baseUrl: "https://integrate.api.nvidia.com/v1",
      apiKey: nvidiaKey,
      model: nvidiaModel,
    });
  }

  const cfAccountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const cfKey = process.env.CLOUDFLARE_API_KEY?.trim();
  const cfModel = process.env.CLOUDFLARE_MODEL?.trim();
  if (cfAccountId && cfKey && cfModel) {
    chain.push({
      provider: "cloudflare",
      baseUrl: `https://api.cloudflare.com/client/v4/accounts/${cfAccountId}/ai/v1`,
      apiKey: cfKey,
      model: cfModel,
    });
  }

  const sambanovaKey = process.env.SAMBANOVA_API_KEY?.trim();
  const sambanovaModel = process.env.SAMBANOVA_MODEL?.trim();
  if (sambanovaKey && sambanovaModel) {
    chain.push({
      provider: "sambanova",
      baseUrl: "https://api.sambanova.ai/v1",
      apiKey: sambanovaKey,
      model: sambanovaModel,
    });
  }

  const cohereKey = process.env.COHERE_API_KEY?.trim();
  const cohereModel = process.env.COHERE_MODEL?.trim();
  if (cohereKey && cohereModel) {
    chain.push({
      provider: "cohere",
      baseUrl: "https://api.cohere.ai/compatibility/v1",
      apiKey: cohereKey,
      model: cohereModel,
    });
  }

  for (let i = 1; i <= 10; i += 1) {
    const base = process.env[`CUSTOM_AI_${i}_BASE_URL`]?.trim();
    const key = process.env[`CUSTOM_AI_${i}_API_KEY`]?.trim();
    const model = process.env[`CUSTOM_AI_${i}_MODEL`]?.trim();
    if (base && key && model) {
      const name = process.env[`CUSTOM_AI_${i}_NAME`]?.trim();
      chain.push({
        provider: name || `custom-${i}`,
        baseUrl: trimSlash(base),
        apiKey: key,
        model,
      });
    }
  }

  return chain;
}
