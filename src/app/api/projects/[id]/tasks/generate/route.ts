import { parseInput, withApiSession } from "@/lib/api";
import { generateTasks } from "@/services/tasks.service";
import { projectIdSchema } from "@/validators/projects";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

export function POST(request: Request, context: Context) {
  return withApiSession(request, async (session) => {
    const projectId = parseInput(projectIdSchema, (await context.params).id);
    const result = await generateTasks(session.user.id, projectId);
    return Response.json({ data: result }, { status: 200 });
  });
}
