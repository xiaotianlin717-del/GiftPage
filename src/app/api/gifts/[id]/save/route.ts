import { readGiftJson } from "@/server/gifts/request-body";
import { endpointError, requireOwner, requireSameOrigin, validateUuid } from "@/server/gifts/api";
import { getGiftRepository } from "@/server/gifts";
import { jsonSuccess } from "@/server/gifts/http";
import { saveGiftInputSchema } from "@/server/gifts/model";

type RouteContext = { params: Promise<{ id: string }> };
export async function POST(request: Request, context: RouteContext) {
  try {
    requireSameOrigin(request);
    const ownerId = await requireOwner(request);
    const { id: rawId } = await context.params;
    const id = validateUuid(rawId);
    const input = saveGiftInputSchema.parse(await readGiftJson(request));
    const gift = await getGiftRepository().saveDraft(
      ownerId,
      id,
      input.content,
      input.expectedVersion,
    );
    return jsonSuccess({ gift });
  } catch (error) {
    return endpointError(error);
  }
}
