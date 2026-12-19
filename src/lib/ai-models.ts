import { z } from "zod";

export const AUTO_MODEL_ID = "auto" as const;

export const FALLBACK_MODEL_CHAIN = [
  "z-ai/glm-5.3:free",
  "meta/muse-ember-1.1:free",
  "nvidia/nemotron-3-ultra-550b-a55b:free",
  "google/gemma-4-31b-it:free",
  "openrouter/free",
] as const;

export const AI_MODEL_IDS = [AUTO_MODEL_ID, ...FALLBACK_MODEL_CHAIN] as const;

export type AiModelId = (typeof AI_MODEL_IDS)[number];

export const aiModelIdSchema = z.enum(AI_MODEL_IDS);

export type AiModelOption = {
  id: AiModelId;
  label: string;
  badge: string;
};

export const AI_MODELS: readonly AiModelOption[] = [
  {
    id: "auto",
    label: "Auto (Smart Fallback)",
    badge: "Auto",
  },
  {
    id: "z-ai/glm-5.3:free",
    label: "GLM 5.3",
    badge: "PRD",
  },
  {
    id: "meta/muse-ember-1.1:free",
    label: "Muse Ember 1.1",
    badge: "Cepat",
  },
  {
    id: "nvidia/nemotron-3-ultra-550b-a55b:free",
    label: "Nemotron 3 Ultra 550B",
    badge: "1M ctx",
  },
  {
    id: "google/gemma-4-31b-it:free",
    label: "Gemma 4 31B",
    badge: "Gratis",
  },
  {
    id: "openrouter/free",
    label: "OpenRouter Free",
    badge: "Router",
  },
];
