import { ApiError, parseInput, withApiSession } from "@/lib/api";
import {
  deleteProject,
  getProject,
} from "@/services/projects.service";
import { projectIdSchema } from "@/validators/projects";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

export function GET(request: Request, context: Context) {
  return withApiSession(request, async (session) => {
    const id = parseInput(projectIdSchema, (await context.params).id);
    const project = await getProject(session.user.id, id);
    if (!project) throw new ApiError(404, "NOT_FOUND", "Project not found.");
    return Response.json({ data: project }, { status: 200 });
  });
}

export function DELETE(request: Request, context: Context) {
  return withApiSession(request, async (session) => {
    const id = parseInput(projectIdSchema, (await context.params).id);
    const deletedId = await deleteProject(session.user.id, id);
    if (!deletedId)
      throw new ApiError(404, "NOT_FOUND", "Project not found.");
    return Response.json({ data: { id: deletedId } }, { status: 200 });
  });
}
