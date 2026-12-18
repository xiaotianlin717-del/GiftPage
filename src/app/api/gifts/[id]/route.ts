import { readGiftJson } from "@/server/gifts/request-body";
import { endpointError, requireOwner, requireSameOrigin, validateUuid } from "@/server/gifts/api";
import { getGiftRepository } from "@/server/gifts";
import { jsonSuccess } from "@/server/gifts/http";
import { GiftServiceError } from "@/server/gifts/errors";
import { saveGiftInputSchema } from "@/server/gifts/model";
import { removeAsset } from "@/server/gifts/storage";

type RouteContext = { params: Promise<{ id: string }> };
export async function GET(request: Request, context: RouteContext) {
  try {
    const ownerId = await requireOwner(request);
    const { id: rawId } = await context.params;
    const id = validateUuid(rawId);
    const repository = getGiftRepository();
    const gift = await repository.findById(ownerId, id);
    if (!gift) throw new GiftServiceError("NOT_FOUND", "Gift not found.", 404);
    const activePublication = gift.slug
      ? await repository.findPublishedBySlug(gift.slug)
      : null;
    const appUrl =
      process.env.APP_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      new URL(request.url).origin;
    return jsonSuccess({
      gift,
      assets: await repository.findAssetsByGift(ownerId, id),
      publication: activePublication
        ? {
            slug: activePublication.slug,
            url: new URL(`/g/${activePublication.slug}`, appUrl).toString(),
            publishedAt: activePublication.publishedAt,
            publishedVersion: activePublication.publishedVersion,
          }
        : null,
    });
  } catch (error) {
    return endpointError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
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

export async function DELETE(request: Request, context: RouteContext) {
  try {
    requireSameOrigin(request);
    const ownerId = await requireOwner(request);
    const { id: rawId } = await context.params;
    const id = validateUuid(rawId);
    const repository = getGiftRepository();
    const gift = await repository.findById(ownerId, id);
    const assets = await repository.findAssetsByGift(ownerId, id);
    if (gift) await repository.delete(ownerId, id);
    for (const asset of assets) {
      if (asset.ownerId !== ownerId) continue;
      await removeAsset(asset.storageKey);
      await repository.deleteAsset(ownerId, asset.id);
    }
    return jsonSuccess({ deleted: true });
  } catch (error) {
    return endpointError(error);
  }
}
