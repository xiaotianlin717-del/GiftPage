import { endpointError } from "@/server/gifts/api";
import { getGiftRepository } from "@/server/gifts";
import { GiftServiceError } from "@/server/gifts/errors";
import { jsonSuccess } from "@/server/gifts/http";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { slug } = await context.params;
    if (!/^[A-Za-z0-9_-]{20,80}$/.test(slug)) {
      throw new GiftServiceError("NOT_FOUND", "Published gift not found.", 404);
    }
    const page = await getGiftRepository().findPublishedBySlug(slug);
    if (!page) throw new GiftServiceError("NOT_FOUND", "Published gift not found.", 404);
    return jsonSuccess({
      gift: page.snapshot,
      publishedAt: page.publishedAt,
      assets: page.snapshot.photoIds.map((id) => `/api/assets/${id}`),
    });
  } catch (error) {
    return endpointError(error);
  }
}
