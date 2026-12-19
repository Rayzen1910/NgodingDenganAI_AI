import { parseInput, withApiSession } from "@/lib/api";
import { planDesignScreensFromPrd } from "@/services/design.service";
import { projectIdSchema } from "@/validators/projects";

export const runtime = "nodejs";
export const maxDuration = 60;
type Context = { params: Promise<{ id: string }> };

export function POST(request: Request, context: Context) {
  return withApiSession(request, async (session) => {
    const projectId = parseInput(projectIdSchema, (await context.params).id);
    const { screens, modelUsed } = await planDesignScreensFromPrd(
      session.user.id,
      projectId,
    );
    return Response.json({ screens, modelUsed }, { status: 200 });
  });
}
