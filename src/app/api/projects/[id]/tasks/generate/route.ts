import { parseInput, readJson, withApiSession } from "@/lib/api";
import { generateTasks } from "@/services/tasks.service";
import {
  generateTasksRequestSchema,
  projectIdSchema,
} from "@/validators/projects";

export const runtime = "nodejs";
export const maxDuration = 60;
type Context = { params: Promise<{ id: string }> };

async function readOptionalBody(request: Request) {
  const text = await request.text();
  if (!text.trim()) return {};
  return readJson(
    new Request(request.url, {
      method: request.method,
      headers: request.headers,
      body: text,
    }),
  );
}

export function POST(request: Request, context: Context) {
  return withApiSession(request, async (session) => {
    const projectId = parseInput(projectIdSchema, (await context.params).id);
    const input = parseInput(
      generateTasksRequestSchema,
      await readOptionalBody(request),
    );
    const result = await generateTasks(
      session.user.id,
      projectId,
      input.model,
    );
    return Response.json({ data: result }, { status: 200 });
  });
}
