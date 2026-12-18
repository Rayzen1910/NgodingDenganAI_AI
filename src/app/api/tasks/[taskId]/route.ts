import { ApiError, parseInput, readJson, withApiSession } from "@/lib/api";
import { updateTaskStatus } from "@/services/tasks.service";
import { taskIdSchema, updateTaskSchema } from "@/validators/projects";

export const runtime = "nodejs";
type Context = { params: Promise<{ taskId: string }> };

export function PATCH(request: Request, context: Context) {
  return withApiSession(request, async (session) => {
    const taskId = parseInput(taskIdSchema, (await context.params).taskId);
    const input = parseInput(updateTaskSchema, await readJson(request));
    const task = await updateTaskStatus(session.user.id, taskId, input);
    if (!task) throw new ApiError(404, "NOT_FOUND", "Task not found.");
    return Response.json({ data: task }, { status: 200 });
  });
}
