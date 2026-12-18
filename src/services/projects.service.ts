import "server-only";
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  prdDocuments,
  projectMessages,
  projects,
  projectTasks,
} from "@/db/schema";
import type {
  CreateProjectInput,
  ListProjectsInput,
} from "@/validators/projects";

export const projectFields = {
  id: projects.id,
  title: projects.title,
  rawIdea: projects.rawIdea,
  techStack: projects.techStack,
  stage: projects.stage,
  createdAt: projects.createdAt,
  updatedAt: projects.updatedAt,
};

export const messageFields = {
  id: projectMessages.id,
  role: projectMessages.role,
  content: projectMessages.content,
  qnaPayload: projectMessages.qnaPayload,
  modelUsed: projectMessages.modelUsed,
  createdAt: projectMessages.createdAt,
};

export const prdFields = {
  id: prdDocuments.id,
  version: prdDocuments.version,
  markdown: prdDocuments.markdown,
  changeSummary: prdDocuments.changeSummary,
  isCurrent: prdDocuments.isCurrent,
  createdAt: prdDocuments.createdAt,
};

export const taskFields = {
  id: projectTasks.id,
  phase: projectTasks.phase,
  title: projectTasks.title,
  description: projectTasks.description,
  status: projectTasks.status,
  orderIndex: projectTasks.orderIndex,
  createdAt: projectTasks.createdAt,
};

function deriveTitle(rawIdea: string) {
  const text = rawIdea.replace(/\s+/g, " ").trim();
  if (!text) return "Untitled project";
  return text.length > 80 ? `${text.slice(0, 77).trimEnd()}...` : text;
}

export async function listProjects(
  userId: string,
  { limit, offset }: ListProjectsInput,
) {
  const rows = await db
    .select(projectFields)
    .from(projects)
    .where(eq(projects.userId, userId))
    .orderBy(desc(projects.updatedAt), desc(projects.id))
    .limit(limit + 1)
    .offset(offset);
  return {
    data: rows.slice(0, limit),
    meta: { limit, offset, hasMore: rows.length > limit },
  };
}

export async function createProject(
  userId: string,
  input: CreateProjectInput,
) {
  const title = input.title?.trim() || deriveTitle(input.rawIdea);
  const [project] = await db
    .insert(projects)
    .values({
      userId,
      title,
      rawIdea: input.rawIdea,
      techStack: input.techStack,
      stage: "clarify",
    })
    .returning(projectFields);
  return project;
}

export async function findOwnedProject(userId: string, id: string) {
  const [project] = await db
    .select(projectFields)
    .from(projects)
    .where(and(eq(projects.id, id), eq(projects.userId, userId)))
    .limit(1);
  return project;
}

export async function getProject(userId: string, id: string) {
  const project = await findOwnedProject(userId, id);
  if (!project) return undefined;

  const [messages, prdVersions, tasks] = await Promise.all([
    db
      .select(messageFields)
      .from(projectMessages)
      .where(eq(projectMessages.projectId, id))
      .orderBy(asc(projectMessages.createdAt), asc(projectMessages.id)),
    db
      .select(prdFields)
      .from(prdDocuments)
      .where(eq(prdDocuments.projectId, id))
      .orderBy(desc(prdDocuments.version)),
    db
      .select(taskFields)
      .from(projectTasks)
      .where(eq(projectTasks.projectId, id))
      .orderBy(
        asc(projectTasks.phase),
        asc(projectTasks.orderIndex),
        asc(projectTasks.createdAt),
      ),
  ]);

  return { ...project, messages, prdDocuments: prdVersions, tasks };
}

export async function deleteProject(userId: string, id: string) {
  const [deleted] = await db
    .delete(projects)
    .where(and(eq(projects.id, id), eq(projects.userId, userId)))
    .returning({ id: projects.id });
  return deleted?.id;
}
