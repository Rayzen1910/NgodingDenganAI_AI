import "server-only";
import { and, asc, desc, eq, exists } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { designPages, prdDocuments, projects } from "@/db/schema";
import { ApiError } from "@/lib/api";
import type { AiModelId } from "@/lib/ai-models";
import { requestOpenRouterJson } from "./openrouter.service";
import { findOwnedProject, prdFields } from "./projects.service";

export const designPageFields = {
  id: designPages.id,
  projectId: designPages.projectId,
  name: designPages.name,
  viewport: designPages.viewport,
  htmlCode: designPages.htmlCode,
  version: designPages.version,
  changeSummary: designPages.changeSummary,
  isCurrent: designPages.isCurrent,
  createdAt: designPages.createdAt,
};

export type DesignViewport = "mobile" | "desktop";

export type GenerateOrReviseDesignInput = {
  name?: string;
  viewport?: DesignViewport;
  prompt?: string;
  model?: AiModelId;
};

const designAiSchema = z.object({
  name: z.string().trim().min(1).max(120),
  htmlCode: z.string().trim().min(40),
  changeSummary: z.string().trim().max(500).nullable().optional(),
});

const designPlanSchema = z.object({
  screens: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        prompt: z.string().trim().min(1).max(1000),
        viewport: z.enum(["mobile", "desktop"]),
      }),
    )
    .min(1)
    .max(6),
});

const DESIGN_PLAN_SYSTEM_PROMPT = `You are a senior product & UI/UX architect.
Given a project title and its active PRD, derive 4–5 core UI screens covering the PRD's key roles and user flows (e.g. Landing Page, Login, Dashboard, Main Form, Public Status).

Return strict JSON only with key:
- "screens": array of 4–5 objects, each with:
  - "name": concise screen name (e.g. "Landing Page", "Login", "Dashboard", "Main Form", "Public Status")
  - "prompt": concise Indonesian UI prompt (1–2 sentences) describing layout, key components, and data grounded in the PRD
  - "viewport": "mobile" or "desktop"`;

const ANTI_SLOP_SYSTEM_PROMPT = `You are a senior UI/UX engineer for NgodingDenganAI.
Generate or revise a single-page UI prototype as a complete, self-contained HTML5 document that looks like a real agency-grade web or mobile app.

Return strict JSON only with keys:
- "name": concise page name (e.g. "Landing Page", "Dashboard", "Kasir")
- "htmlCode": complete HTML5 document starting with <!DOCTYPE html> (include Tailwind CDN <script src="https://cdn.tailwindcss.com"></script> and Google Fonts). Output raw HTML inside the JSON string — NEVER double-escape newlines (\\n) or quotes (\\") and NEVER wrap in markdown code fences.
- "changeSummary": brief 1-sentence summary of what was created or changed (in Indonesian)

Strict design rules (anti-slop):
1. Color & Surface Discipline: Pick ONE domain-appropriate palette grounded in the PRD (neutral off-white/slate or dark studio surface + ONE restrained primary accent + subtle semantic status colors). Ban generic purple/indigo-to-pink gradients, heavy drop shadows, and glowing neon borders.
2. Typography & Fonts: Load Google Fonts ("Plus Jakarta Sans" or "Inter") and apply it on body. Enforce clear size/weight hierarchy, tight display tracking (-0.02em), comfortable body line-height (1.5–1.65), and \`tabular-nums\` on all prices, metrics, and codes.
3. Anti-Slop Layout Rhythm: Use generous whitespace, subtle 1px borders, cohesive border radii, and varied section patterns (hero split, compact KPI strip, real data table, clean form card, interactive status timeline) — NEVER stack 4 identical boilerplate feature cards.
4. Viewport Craft (HP vs Desktop):
   - For \`mobile\` (390px): stack cleanly in 1 column, use a compact sticky top header or bottom nav bar, touch-friendly controls (\`min-h-[44px]\`), zero horizontal overflow, and tighter horizontal padding (\`px-4\`).
   - For \`desktop\`: use balanced \`max-w-6xl\` containers, clean sidebar or topbar navigation, and multi-column grids.
5. Authentic Copy & Icons: Write realistic Indonesian product copy matching the PRD (real sample names, \`Rp\` pricing, realistic order codes/dates — NO Lorem Ipsum or placeholders). Use crisp minimal inline SVG icons (18–20px, consistent \`stroke-width="1.75"\`).
6. Safe Revision Behavior: When revising an existing page, preserve its existing layout, palette, and typography unless the user explicitly asks to change them. Make interactive states (hover, focus, buttons, inputs, tables/lists) look production-ready.`;

export function normalizeHtmlCode(raw: string): string {
  let html = raw.trim();
  html = html
    .replace(/^```(?:html)?\s*\r?\n?/i, "")
    .replace(/\r?\n?```\s*$/i, "")
    .trim();

  if (html.length >= 2 && html.startsWith('"') && html.endsWith('"')) {
    html = html.slice(1, -1);
  }

  if (html.includes("\\n") || html.includes('\\"')) {
    html = html
      .replace(/\\r\\n/g, "\n")
      .replace(/\\n/g, "\n")
      .replace(/\\t/g, "\t")
      .replace(/\\"/g, '"')
      .replace(/\\'/g, "'");
  }

  return html.trim();
}

export async function listProjectDesigns(userId: string, projectId: string) {
  const project = await findOwnedProject(userId, projectId);
  if (!project) throw new ApiError(404, "NOT_FOUND", "Project not found.");

  return db
    .select(designPageFields)
    .from(designPages)
    .where(eq(designPages.projectId, projectId))
    .orderBy(
      desc(designPages.isCurrent),
      asc(designPages.name),
      desc(designPages.version),
    );
}

export async function generateOrReviseDesign(
  userId: string,
  projectId: string,
  input: GenerateOrReviseDesignInput,
) {
  const project = await findOwnedProject(userId, projectId);
  if (!project) throw new ApiError(404, "NOT_FOUND", "Project not found.");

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

  if (!currentPrd) {
    throw new ApiError(
      400,
      "NO_CURRENT_PRD",
      "Generate a PRD before creating designs.",
    );
  }

  const viewport: DesignViewport = input.viewport ?? "desktop";
  const requestedName = input.name?.trim();

  let existingPage:
    | { id: string; name: string; version: number; htmlCode: string }
    | undefined;
  if (requestedName) {
    [existingPage] = await db
      .select({
        id: designPages.id,
        name: designPages.name,
        version: designPages.version,
        htmlCode: designPages.htmlCode,
      })
      .from(designPages)
      .where(
        and(
          eq(designPages.projectId, projectId),
          eq(designPages.name, requestedName),
          eq(designPages.isCurrent, true),
        ),
      )
      .orderBy(desc(designPages.version))
      .limit(1);
  }

  const userPromptParts = [
    `Project title: ${project.title}`,
    `Target viewport: ${viewport}`,
    requestedName ? `Page name: ${requestedName}` : "",
    input.prompt?.trim()
      ? `User instruction: ${input.prompt.trim()}`
      : existingPage
        ? "Revise and refine this page based on the active PRD."
        : "Design the primary page for this product based on the active PRD.",
    `\nActive PRD:\n${currentPrd.markdown}`,
  ];

  if (existingPage) {
    userPromptParts.push(
      `\nExisting HTML (v${existingPage.version}) to revise:\n${existingPage.htmlCode}`,
    );
  }

  const { data, modelUsed } = await requestOpenRouterJson(
    [
      { role: "system", content: ANTI_SLOP_SYSTEM_PROMPT },
      { role: "user", content: userPromptParts.filter(Boolean).join("\n") },
    ],
    { model: input.model },
  );

  const parsed = designAiSchema.safeParse(data);
  if (!parsed.success) {
    console.error("[design] AI response failed schema validation", {
      model: modelUsed,
      issues: parsed.error.issues.slice(0, 6).map((issue) => ({
        path: issue.path.join(".") || "(root)",
        message: issue.message,
      })),
    });
    throw new ApiError(
      502,
      "AI_RESPONSE_INVALID",
      `The model "${modelUsed}" returned an invalid design payload. Try again.`,
    );
  }

  const targetName = requestedName || parsed.data.name;

  const created = await db.transaction(async (tx) => {
    const [latest] = await tx
      .select({ version: designPages.version })
      .from(designPages)
      .where(
        and(
          eq(designPages.projectId, projectId),
          eq(designPages.name, targetName),
        ),
      )
      .orderBy(desc(designPages.version))
      .limit(1);

    const nextVersion = latest ? latest.version + 1 : 1;

    if (latest) {
      await tx
        .update(designPages)
        .set({ isCurrent: false })
        .where(
          and(
            eq(designPages.projectId, projectId),
            eq(designPages.name, targetName),
            eq(designPages.isCurrent, true),
          ),
        );
    }

    const [created] = await tx
      .insert(designPages)
      .values({
        projectId,
        name: targetName,
        viewport,
        htmlCode: normalizeHtmlCode(parsed.data.htmlCode),
        version: nextVersion,
        changeSummary: parsed.data.changeSummary ?? null,
        isCurrent: true,
      })
      .returning(designPageFields);

    return created;
  });

  return { design: created, modelUsed };
}

export async function deleteDesignPage(userId: string, designId: string) {
  const [deleted] = await db
    .delete(designPages)
    .where(
      and(
        eq(designPages.id, designId),
        exists(
          db
            .select({ id: projects.id })
            .from(projects)
            .where(
              and(
                eq(projects.id, designPages.projectId),
                eq(projects.userId, userId),
              ),
            ),
        ),
      ),
    )
    .returning({ id: designPages.id });

  if (!deleted) {
    throw new ApiError(404, "NOT_FOUND", "Design page not found.");
  }

  return { deleted: true, id: deleted.id };
}

export async function planDesignScreensFromPrd(
  userId: string,
  projectId: string,
  model?: AiModelId,
) {
  const project = await findOwnedProject(userId, projectId);
  if (!project) throw new ApiError(404, "NOT_FOUND", "Project not found.");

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

  if (!currentPrd) {
    throw new ApiError(
      400,
      "NO_CURRENT_PRD",
      "Generate a PRD before planning design screens.",
    );
  }

  const { data, modelUsed } = await requestOpenRouterJson(
    [
      { role: "system", content: DESIGN_PLAN_SYSTEM_PROMPT },
      {
        role: "user",
        content: `Project title: ${project.title}\n\nActive PRD:\n${currentPrd.markdown}`,
      },
    ],
    { model },
  );

  const parsed = designPlanSchema.safeParse(data);
  if (!parsed.success) {
    console.error("[design] AI plan response failed schema validation", {
      model: modelUsed,
      issues: parsed.error.issues.slice(0, 6).map((issue) => ({
        path: issue.path.join(".") || "(root)",
        message: issue.message,
      })),
    });
    throw new ApiError(
      502,
      "AI_RESPONSE_INVALID",
      `The model "${modelUsed}" returned an invalid design plan. Try again.`,
    );
  }

  return { screens: parsed.data.screens, modelUsed };
}
