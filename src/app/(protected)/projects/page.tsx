import type { Metadata } from "next";
import { ProjectsDashboard } from "@/components/projects/projects-dashboard";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Proyek" };

export default async function ProjectsPage() {
  await requireSession();
  return <ProjectsDashboard />;
}
