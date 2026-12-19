import type { Metadata } from "next";
import { DesignStudio } from "@/components/projects/design-studio/studio";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Design Studio" };

export default async function ProjectDesignStudioPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireSession();
  const { id } = await params;
  return <DesignStudio projectId={id} />;
}
