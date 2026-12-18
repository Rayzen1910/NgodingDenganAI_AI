import { parseInput, readJson, withApiSession } from "@/lib/api";
import { createProject, listProjects } from "@/services/projects.service";
import { createProjectSchema, listProjectsSchema } from "@/validators/projects";

export const runtime = "nodejs";

export function GET(request: Request) {
  return withApiSession(request, async (session) => {
    const query = parseInput(
      listProjectsSchema,
      Object.fromEntries(new URL(request.url).searchParams),
    );
    return Response.json(
      await listProjects(session.user.id, query),
      { status: 200 },
    );
  });
}

export function POST(request: Request) {
  return withApiSession(request, async (session) => {
    const input = parseInput(createProjectSchema, await readJson(request));
    const project = await createProject(session.user.id, input);
    return Response.json(
      { data: project },
      {
        status: 200,
        headers: { Location: `/api/projects/${project.id}` },
      },
    );
  });
}
