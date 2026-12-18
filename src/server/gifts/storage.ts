import { getLocalAssetPath, removeLocalAsset, writeLocalAsset } from "./local-repository";
import { GiftServiceError } from "./errors";

const bucket = "gift-assets";

function objectUrl(baseUrl: string, storageKey: string) {
  const key = storageKey.split("/").map(encodeURIComponent).join("/");
  return `${baseUrl}/storage/v1/object/${bucket}/${key}`;
}

function supabaseCredentials() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase storage credentials are not configured");
  return { url: url.replace(/\/+$/, ""), key };
}

export async function saveAsset(storageKey: string, bytes: Buffer) {
  if ((process.env.GIFTPAGE_REPOSITORY ?? "local") === "local") {
    await writeLocalAsset(storageKey, bytes);
    return;
  }
  const { url, key } = supabaseCredentials();
  const response = await fetch(
    objectUrl(url, storageKey),
    {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "image/webp",
        "x-upsert": "false",
      },
      body: new Uint8Array(bytes),
      cache: "no-store",
    },
  );
  if (!response.ok) {
    throw new GiftServiceError("ASSET_STORE_FAILED", "Could not store image", 503);
  }
}

export async function readAsset(storageKey: string) {
  if ((process.env.GIFTPAGE_REPOSITORY ?? "local") === "local") {
    const file = await import("node:fs/promises");
    try {
      return await file.readFile(getLocalAssetPath(storageKey));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }

  const { url, key } = supabaseCredentials();
  const response = await fetch(
    objectUrl(url, storageKey).replace("/storage/v1/object/", "/storage/v1/object/authenticated/"),
    {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      cache: "no-store",
    },
  );
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new GiftServiceError("ASSET_READ_FAILED", "Could not read image", 503);
  }
  return Buffer.from(await response.arrayBuffer());
}

export async function removeAsset(storageKey: string) {
  if ((process.env.GIFTPAGE_REPOSITORY ?? "local") === "local") {
    await removeLocalAsset(storageKey);
    return;
  }
  const { url, key } = supabaseCredentials();
  const response = await fetch(`${url}/storage/v1/object/${bucket}`, {
    method: "DELETE",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ prefixes: [storageKey] }),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new GiftServiceError("ASSET_DELETE_FAILED", "Could not delete image", 503);
  }
}

export async function copyAsset(sourceKey: string, targetKey: string) {
  const data = await readAsset(sourceKey);
  if (!data) throw new GiftServiceError("ASSET_NOT_FOUND", "Image not found", 404);
  await saveAsset(targetKey, data);
}
