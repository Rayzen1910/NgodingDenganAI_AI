import type { Metadata } from "next";
import { ProjectWorkspace } from "@/components/projects/workspace/project-workspace";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Workspace Proyek" };

export default async function ProjectWorkspacePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ prompt?: string | string[] }>;
}) {
  await requireSession();
  const { id } = await params;
  const resolvedSearchParams = await searchParams;
  const rawPrompt = resolvedSearchParams.prompt;
  const initialPrompt =
    typeof rawPrompt === "string"
      ? rawPrompt
      : Array.isArray(rawPrompt)
        ? (rawPrompt[0] ?? "")
        : "";
  return <ProjectWorkspace projectId={id} initialPrompt={initialPrompt} />;
}
