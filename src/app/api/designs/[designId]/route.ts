import { z } from "zod";
import { parseInput, withApiSession } from "@/lib/api";
import { deleteDesignPage } from "@/services/design.service";

export const runtime = "nodejs";
type Context = { params: Promise<{ designId: string }> };

const designIdSchema = z.string().uuid("Invalid design ID.");

export function DELETE(request: Request, context: Context) {
  return withApiSession(request, async (session) => {
    const designId = parseInput(designIdSchema, (await context.params).designId);
    const result = await deleteDesignPage(session.user.id, designId);
    return Response.json({ data: result });
  });
}
