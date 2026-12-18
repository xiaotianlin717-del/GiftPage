import { readUploadForm } from "@/server/gifts/request-body";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { endpointError, requireOwner, requireSameOrigin, validateUuid } from "@/server/gifts/api";
import { getGiftRepository } from "@/server/gifts";
import { jsonSuccess } from "@/server/gifts/http";
import { GiftServiceError } from "@/server/gifts/errors";
import { saveAsset, removeAsset } from "@/server/gifts/storage";

export const maxDuration = 30;

const maxBytes = 10 * 1024 * 1024;
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const uploadCounts = new Map<string, { count: number; resetAt: number }>();

function checkUploadRate(ownerId: string) {
  const now = Date.now();
  const current = uploadCounts.get(ownerId);
  if (!current || current.resetAt <= now) {
    uploadCounts.set(ownerId, { count: 1, resetAt: now + 60_000 });
    return;
  }
  if (current.count >= 20) {
    throw new GiftServiceError("RATE_LIMITED", "Too many uploads. Try again shortly.", 429);
  }
  current.count += 1;
}

function detectedImageType(bytes: Buffer) {
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) return "image/jpeg";
  if (
    bytes.length >= 8 &&
    bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  ) return "image/png";
  if (
    bytes.length >= 12 &&
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP"
  ) return "image/webp";
  return null;
}

export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    const ownerId = await requireOwner(request);
    checkUploadRate(ownerId);
    const contentLength = Number(request.headers.get("content-length") ?? 0);
    if (contentLength > maxBytes + 128 * 1024) {
      throw new GiftServiceError("FILE_TOO_LARGE", "Image must be 10 MB or smaller.", 413);
    }

    const formData = await readUploadForm(request, maxBytes + 128 * 1024);
    const file = formData.get("file");
    const giftIdValue = formData.get("giftId");
    if (!(file instanceof File) || typeof giftIdValue !== "string") {
      throw new GiftServiceError("INVALID_UPLOAD", "An image and gift ID are required.", 400);
    }
    const giftId = validateUuid(giftIdValue);
    if (file.size === 0 || file.size > maxBytes) {
      throw new GiftServiceError("FILE_TOO_LARGE", "Image must be between 1 byte and 10 MB.", 413);
    }
    if (!allowedTypes.has(file.type)) {
      throw new GiftServiceError("UNSUPPORTED_MEDIA_TYPE", "Upload a JPG, PNG, or WebP image.", 415);
    }

    const repository = getGiftRepository();
    const gift = await repository.findById(ownerId, giftId);
    if (!gift) throw new GiftServiceError("NOT_FOUND", "Gift not found.", 404);
    if (gift.content.photoIds.length >= 10) {
      throw new GiftServiceError("PHOTO_LIMIT", "Basic gifts can contain up to 10 photos.", 409);
    }

    const inputBytes = Buffer.from(await file.arrayBuffer());
    if (detectedImageType(inputBytes) !== file.type) {
      throw new GiftServiceError("INVALID_IMAGE", "File contents do not match the image type.", 415);
    }

    let optimized: { data: Buffer; info: { width: number; height: number } };
    try {
      optimized = await sharp(inputBytes, { limitInputPixels: 40_000_000 })
        .rotate()
        .resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer({ resolveWithObject: true });
      if (optimized.data.byteLength > maxBytes) {
        optimized = await sharp(inputBytes, { limitInputPixels: 40_000_000 })
          .rotate()
          .resize({ width: 1800, height: 1800, fit: "inside", withoutEnlargement: true })
          .webp({ quality: 68 })
          .toBuffer({ resolveWithObject: true });
      }
    } catch {
      throw new GiftServiceError("INVALID_IMAGE", "The image could not be decoded.", 415);
    }
    if (optimized.data.byteLength > maxBytes) {
      throw new GiftServiceError(
        "OPTIMIZED_IMAGE_TOO_LARGE",
        "Image remains larger than 10 MB after optimization.",
        413,
      );
    }

    const storageKey = `${ownerId}/${giftId}/${randomUUID()}.webp`;
    await saveAsset(storageKey, optimized.data);
    try {
      const asset = await repository.addAsset({
        ownerId,
        giftPageId: giftId,
        originalName: file.name.slice(0, 180).replace(/[\u0000-\u001f\u007f]/g, ""),
        storageKey,
        mimeType: "image/webp",
        fileSize: optimized.data.byteLength,
        width: optimized.info.width,
        height: optimized.info.height,
      });
      return jsonSuccess({ asset, url: `/api/assets/${asset.id}` }, 201);
    } catch (error) {
      await removeAsset(storageKey);
      throw error;
    }
  } catch (error) {
    return endpointError(error);
  }
}
