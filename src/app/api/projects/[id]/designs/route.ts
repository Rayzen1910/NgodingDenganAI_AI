import { z } from "zod";
import { parseInput, readJson, withApiSession } from "@/lib/api";
import {
  generateOrReviseDesign,
  listProjectDesigns,
} from "@/services/design.service";
import { projectIdSchema } from "@/validators/projects";

export const runtime = "nodejs";
export const maxDuration = 60;
type Context = { params: Promise<{ id: string }> };

const createDesignSchema = z.object({
  name: z.string().trim().min(1).max(120),
  prompt: z.string().trim().min(1).max(4000),
  viewport: z.enum(["mobile", "desktop"]),
  reviseFromId: z.string().uuid().optional(),
});

export function GET(request: Request, context: Context) {
  return withApiSession(request, async (session) => {
    const projectId = parseInput(projectIdSchema, (await context.params).id);
    const designs = await listProjectDesigns(session.user.id, projectId);
    return Response.json({ data: designs });
  });
}

export function POST(request: Request, context: Context) {
  return withApiSession(request, async (session) => {
    const projectId = parseInput(projectIdSchema, (await context.params).id);
    const input = parseInput(createDesignSchema, await readJson(request));
    const { design, modelUsed } = await generateOrReviseDesign(
      session.user.id,
      projectId,
      input,
    );
    return Response.json({ data: design, modelUsed }, { status: 201 });
  });
}
