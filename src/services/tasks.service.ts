import "server-only";
import { and, desc, eq, exists } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { prdDocuments, projects, projectTasks } from "@/db/schema";
import { ApiError } from "@/lib/api";
import type { AiModelId } from "@/lib/ai-models";
import type { UpdateTaskInput } from "@/validators/projects";
import {
  findOwnedProject,
  prdFields,
  projectFields,
  taskFields,
} from "./projects.service";
import { requestOpenRouterJson } from "./openrouter.service";

const generatedTaskSchema = z.object({
  phase: z.string().trim().min(1).max(160),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(4000).default(""),
});

const tasksAiSchema = z.object({
  tasks: z.array(generatedTaskSchema).min(1).max(150),
});

function normalizeTaskData(data: unknown): unknown {
  // Some free models return a bare array of tasks instead of { tasks: [...] }.
  if (Array.isArray(data)) return { tasks: data };
  if (!data || typeof data !== "object" || "tasks" in data) {
    return data;
  }
  const phases = (data as { phases?: unknown }).phases;
  if (!Array.isArray(phases)) return data;

  const flattened: unknown[] = [];
  phases.forEach((phaseEntry, phaseIndex) => {
    if (!phaseEntry || typeof phaseEntry !== "object") return;
    const entry = phaseEntry as Record<string, unknown>;
    const phase =
      typeof entry.phase === "string"
        ? entry.phase
        : typeof entry.name === "string"
          ? entry.name
          : `Fase ${phaseIndex + 1}`;
    if (!Array.isArray(entry.tasks)) return;
    for (const task of entry.tasks) {
      if (!task || typeof task !== "object") continue;
      flattened.push({ ...(task as Record<string, unknown>), phase });
    }
  });
  return { tasks: flattened };
}

export async function generateTasks(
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
      "Generate a PRD before creating tasks.",
    );
  }

  const { data, modelUsed } = await requestOpenRouterJson([
    {
      role: "system",
      content:
        "You are a technical project planner for NgodingDenganAI. Break the active PRD into actionable engineering tasks grouped into implementation phases. Return strict JSON only with key tasks: an array of objects with phase (string, e.g. 'Fase 1: Fondasi & Auth'), title (string), and description (string with scope or definition of done). Use 3-6 phases in logical order, 8-30 concrete tasks total, no duplicates. Write in the same language as the PRD.",
    },
    {
      role: "user",
      content: `Project title: ${project.title}\nTech stack: ${project.techStack.join(", ") || "(not specified)"}\n\nActive PRD:\n${currentPrd.markdown}`,
    },
  ], { model });

  const result = tasksAiSchema.safeParse(normalizeTaskData(data));
  if (!result.success) {
    console.error("[tasks] AI response failed schema validation", {
      model: modelUsed,
      issues: result.error.issues.slice(0, 8).map((issue) => ({
        path: issue.path.join(".") || "(root)",
        message: issue.message,
      })),
    });
    throw new ApiError(
      502,
      "AI_RESPONSE_INVALID",
      `The model "${modelUsed}" returned tasks in an unexpected format. Try again, or set OPENROUTER_MODEL to a stronger model.`,
    );
  }

  const saved = await db.transaction(async (tx) => {
    await tx.delete(projectTasks).where(eq(projectTasks.projectId, projectId));

    const inserted = await tx
      .insert(projectTasks)
      .values(
        result.data.tasks.map((task, index) => ({
          projectId,
          phase: task.phase,
          title: task.title,
          description: task.description,
          status: "todo" as const,
          orderIndex: index,
        })),
      )
      .returning(taskFields);

    const [updatedProject] = await tx
      .update(projects)
      .set({ stage: "tasks", updatedAt: new Date() })
      .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
      .returning(projectFields);

    return {
      tasks: [...inserted].sort((a, b) => a.orderIndex - b.orderIndex),
      project: updatedProject,
    };
  });

  return saved;
}

export async function updateTaskStatus(
  userId: string,
  taskId: string,
  input: UpdateTaskInput,
) {
  const [task] = await db
    .update(projectTasks)
    .set({ status: input.status })
    .where(
      and(
        eq(projectTasks.id, taskId),
        exists(
          db
            .select({ id: projects.id })
            .from(projects)
            .where(
              and(
                eq(projects.id, projectTasks.projectId),
                eq(projects.userId, userId),
              ),
            ),
        ),
      ),
    )
    .returning(taskFields);
  return task;
}
