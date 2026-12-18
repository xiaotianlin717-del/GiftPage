import { endpointError, requireOwner, requireSameOrigin, validateUuid } from "@/server/gifts/api";
import { getGiftRepository } from "@/server/gifts";
import { GiftServiceError } from "@/server/gifts/errors";
import { jsonSuccess } from "@/server/gifts/http";
import { readAsset, removeAsset } from "@/server/gifts/storage";
import { ownerFromRequest } from "@/server/gifts/session";

type RouteContext = { params: Promise<{ id: string }> };
export async function GET(request: Request, context: RouteContext) {
  try {
    const { id: rawId } = await context.params;
    const id = validateUuid(rawId);
    const repository = getGiftRepository();
    const asset = await repository.findAsset(id);
    if (!asset) throw new GiftServiceError("NOT_FOUND", "Image not found.", 404);
    const isPublished = await repository.listPublishedAssetReferences(id) > 0;
    const ownerId = await ownerFromRequest(request);
    const ownerGift =
      ownerId && asset.ownerId === ownerId
        ? await repository.findById(ownerId, asset.giftPageId)
        : null;
    const isOwner = Boolean(ownerGift);
    if (!isOwner && !isPublished) {
      throw new GiftServiceError("NOT_FOUND", "Image not found.", 404);
    }
    const bytes = await readAsset(asset.storageKey);
    if (!bytes) throw new GiftServiceError("NOT_FOUND", "Image not found.", 404);
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": asset.mimeType,
        "Content-Length": String(bytes.byteLength),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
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
    const asset = await repository.findAsset(id);
    if (!asset || asset.ownerId !== ownerId) {
      throw new GiftServiceError("NOT_FOUND", "Image not found.", 404);
    }
    if (await repository.listPublishedAssetReferences(id)) {
      throw new GiftServiceError(
        "ASSET_PUBLISHED",
        "请先撤销发布，再删除当前分享版本中使用的照片。",
        409,
      );
    }
    const gift = await repository.findById(ownerId, asset.giftPageId);
    if (gift?.content.photoIds.includes(id)) {
      await repository.saveDraft(
        ownerId,
        gift.id,
        {
          ...gift.content,
          photoIds: gift.content.photoIds.filter((photoId) => photoId !== id),
        },
        gift.version,
      );
    }
    await removeAsset(asset.storageKey);
    const deleted = await repository.deleteAsset(ownerId, id);
    return jsonSuccess({
      deleted: Boolean(deleted),
      gift: await repository.findById(ownerId, asset.giftPageId),
    });
  } catch (error) {
    return endpointError(error);
  }
}
