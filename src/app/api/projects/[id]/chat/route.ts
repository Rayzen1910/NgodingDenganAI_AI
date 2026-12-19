import { parseInput, readJson, withApiSession } from "@/lib/api";
import { sendChatMessage } from "@/services/chat.service";
import { chatRequestSchema, projectIdSchema } from "@/validators/projects";

export const runtime = "nodejs";
export const maxDuration = 60;
type Context = { params: Promise<{ id: string }> };

export function POST(request: Request, context: Context) {
  return withApiSession(request, async (session) => {
    const projectId = parseInput(projectIdSchema, (await context.params).id);
    const input = parseInput(chatRequestSchema, await readJson(request));
    const result = await sendChatMessage(
      session.user.id,
      projectId,
      input,
    );
    return Response.json({ data: result }, { status: 200 });
  });
}
