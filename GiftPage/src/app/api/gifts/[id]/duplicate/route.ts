import { endpointError, requireOwner, requireSameOrigin, validateUuid } from "@/server/gifts/api";
import { getGiftRepository } from "@/server/gifts";
import { jsonSuccess } from "@/server/gifts/http";
import { copyAsset, removeAsset } from "@/server/gifts/storage";
import { randomUUID } from "node:crypto";
import { GiftServiceError } from "@/server/gifts/errors";

type RouteContext = { params: Promise<{ id: string }> };
export async function POST(request: Request, context: RouteContext) {
  try {
    requireSameOrigin(request);
    const ownerId = await requireOwner(request);
    const { id: rawId } = await context.params;
    const id = validateUuid(rawId);
    const repository = getGiftRepository();
    const source = await repository.findById(ownerId, id);
    if (!source) throw new GiftServiceError("NOT_FOUND", "Gift not found.", 404);
    const clone = await repository.create(ownerId, {
      templateId: source.templateId,
      title: `${source.title}（副本）`.slice(0, 48),
      content: { ...source.content, title: `${source.title}（副本）`.slice(0, 48), photoIds: [] },
    });
    const copiedAssets: { id?: string; storageKey: string }[] = [];
    try {
      const newPhotoIds: string[] = [];
      for (const photoId of source.content.photoIds) {
        const asset = await repository.findAsset(photoId);
        if (!asset || asset.ownerId !== ownerId) continue;
        const storageKey = `${ownerId}/${clone.id}/${randomUUID()}.webp`;
        const copiedAssetPath: { id?: string; storageKey: string } = { storageKey };
        copiedAssets.push(copiedAssetPath);
        await copyAsset(asset.storageKey, storageKey);
        const copiedAsset = await repository.addAsset({
          ownerId,
          giftPageId: clone.id,
          originalName: asset.originalName,
          storageKey,
          mimeType: "image/webp",
          fileSize: asset.fileSize,
          width: asset.width,
          height: asset.height,
        });
        copiedAssetPath.id = copiedAsset.id;
        newPhotoIds.push(copiedAsset.id);
      }
      const updated = await repository.saveDraft(
        ownerId,
        clone.id,
        { ...clone.content, photoIds: newPhotoIds },
        clone.version,
      );
      return jsonSuccess({ gift: updated }, 201);
    } catch (error) {
      for (const asset of copiedAssets) {
        await removeAsset(asset.storageKey);
        if (asset.id) await repository.deleteAsset(ownerId, asset.id);
      }
      await repository.delete(ownerId, clone.id);
      throw error;
    }
  } catch (error) {
    return endpointError(error);
  }
}
