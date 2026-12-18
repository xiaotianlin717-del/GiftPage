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
    const page = await getGiftRepository().publish(ownerId, id);
    const baseUrl =
      process.env.APP_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      new URL(request.url).origin;
    return jsonSuccess({
      slug: page.slug,
      url: new URL(`/g/${page.slug}`, baseUrl).toString(),
      publishedAt: page.publishedAt,
      publishedVersion: page.publishedVersion,
    });
  } catch (error) {
    return endpointError(error);
  }
}
