import { endpointError, requireOwner, requireSameOrigin, validateUuid } from "@/server/gifts/api";
import { getGiftRepository } from "@/server/gifts";
import { jsonSuccess } from "@/server/gifts/http";

type RouteContext = { params: Promise<{ id: string }> };
export async function POST(request: Request, context: RouteContext) {
  try {
    requireSameOrigin(request);
    const ownerId = await requireOwner(request);
    const { id: rawId } = await context.params;
    const id = validateUuid(rawId);
    await getGiftRepository().unpublish(ownerId, id);
    return jsonSuccess({ unpublished: true });
  } catch (error) {
    return endpointError(error);
  }
}
