import type { Metadata } from "next";
import { ProjectWorkspace } from "@/components/projects/workspace/project-workspace";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Workspace Proyek" };

export default async function ProjectWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireSession();
  const { id } = await params;
  return <ProjectWorkspace projectId={id} />;
}
