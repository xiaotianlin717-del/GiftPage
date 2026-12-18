import { randomBytes, randomUUID } from "node:crypto";
import { mkdir, open, readFile, rename, rm, stat } from "node:fs/promises";
import path from "node:path";
import { conflict, GiftServiceError, notFound } from "./errors";
import type {
  GiftAsset,
  GiftContent,
  GiftRecord,
  GiftStatus,
  PublishedPage,
} from "./model";
import { giftContentSchema } from "./model";
import type { GiftRepository, NewAsset, NewGift } from "./repository";

type StoreData = {
  schemaVersion: 1;
  gifts: GiftRecord[];
  publishedPages: PublishedPage[];
  assets: GiftAsset[];
};

const emptyStore = (): StoreData => ({
  schemaVersion: 1,
  gifts: [],
  publishedPages: [],
  assets: [],
});

const configuredDataRoot =
  process.env.GIFTPAGE_DATA_DIR ?? path.join(process.cwd(), "data");
const dataRoot = path.isAbsolute(configuredDataRoot)
  ? configuredDataRoot
  : path.join(/*turbopackIgnore: true*/ process.cwd(), configuredDataRoot);
const storePath = path.join(dataRoot, "gifts.json");
const lockPath = path.join(dataRoot, ".gifts.lock");
const lockTimeoutMs = 10_000;

function assertWithinDataRoot(target: string) {
  const relative = path.relative(dataRoot, target);
  if (relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    throw new Error("Storage path escaped the configured GiftPage data directory");
  }
}

async function loadStore(): Promise<StoreData> {
  await mkdir(dataRoot, { recursive: true });
  assertWithinDataRoot(storePath);
  try {
    const raw = await readFile(storePath, "utf8");
    const parsed: unknown = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== "object" ||
      !("schemaVersion" in parsed) ||
      parsed.schemaVersion !== 1 ||
      !("gifts" in parsed && Array.isArray(parsed.gifts)) ||
      !("publishedPages" in parsed && Array.isArray(parsed.publishedPages)) ||
      !("assets" in parsed && Array.isArray(parsed.assets))
    ) {
      throw new Error("GiftPage local data file has an unsupported schema");
    }
    return parsed as StoreData;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return emptyStore();
    throw error;
  }
}

async function acquireLock() {
  await mkdir(dataRoot, { recursive: true });
  assertWithinDataRoot(lockPath);
  const startedAt = Date.now();

  while (Date.now() - startedAt < lockTimeoutMs) {
    try {
      const handle = await open(lockPath, "wx");
      const lockToken = randomUUID();
      await handle.writeFile(lockToken);
      return async () => {
        await handle.close();
        try {
          if ((await readFile(lockPath, "utf8")) === lockToken) {
            await rm(lockPath, { force: true });
          }
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
        }
      };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      try {
        const lockInfo = await stat(lockPath);
        if (Date.now() - lockInfo.mtimeMs > 30_000) {
          await rm(lockPath, { force: true });
          continue;
        }
      } catch (statError) {
        if ((statError as NodeJS.ErrnoException).code !== "ENOENT") throw statError;
      }
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
  }

  throw new Error("Timed out waiting for the local GiftPage data lock");
}

async function mutateStore<T>(mutator: (store: StoreData) => T): Promise<T> {
  const release = await acquireLock();
  try {
    const store = await loadStore();
    const result = mutator(store);
    const temporaryPath = path.join(
      dataRoot,
      `.gifts-${randomUUID()}.tmp`,
    );
    assertWithinDataRoot(temporaryPath);
    try {
      const handle = await open(temporaryPath, "wx");
      try {
        await handle.writeFile(`${JSON.stringify(store, null, 2)}\n`, "utf8");
        await handle.sync();
      } finally {
        await handle.close();
      }
      await rename(temporaryPath, storePath);
    } catch (error) {
      await rm(temporaryPath, { force: true });
      throw error;
    }
    return result;
  } finally {
    await release();
  }
}

function slug() {
  return randomBytes(20).toString("base64url");
}

function requireOwnedGift(store: StoreData, ownerId: string, id: string) {
  const gift = store.gifts.find(
    (item) => item.id === id && item.ownerId === ownerId && !item.deletedAt,
  );
  if (!gift) throw notFound();
  return gift;
}

export class LocalDevelopmentRepository implements GiftRepository {
  async create(ownerId: string, input: NewGift) {
    return mutateStore((store) => {
      const now = new Date().toISOString();
      const gift: GiftRecord = {
        id: randomUUID(),
        ownerId,
        templateId: input.templateId,
        templateVersion: 1,
        title: input.title,
        slug: null,
        status: "draft",
        visibility: "link",
        content: giftContentSchema.parse(input.content),
        version: 1,
        createdAt: now,
        updatedAt: now,
        publishedAt: null,
        deletedAt: null,
      };
      store.gifts.push(gift);
      return gift;
    });
  }

  async findById(ownerId: string, id: string) {
    const store = await loadStore();
    return (
      store.gifts.find(
        (gift) => gift.id === id && gift.ownerId === ownerId && !gift.deletedAt,
      ) ?? null
    );
  }

  async findByOwner(ownerId: string) {
    const store = await loadStore();
    return store.gifts
      .filter((gift) => gift.ownerId === ownerId && !gift.deletedAt)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async update(
    ownerId: string,
    id: string,
    content: GiftContent,
    expectedVersion: number,
  ) {
    return this.saveDraft(ownerId, id, content, expectedVersion);
  }

  async saveDraft(
    ownerId: string,
    id: string,
    content: GiftContent,
    expectedVersion: number,
  ) {
    return mutateStore((store) => {
      const gift = requireOwnedGift(store, ownerId, id);
      if (gift.version !== expectedVersion) {
        throw conflict("This gift changed elsewhere. Reload before saving.");
      }
      const safeContent = giftContentSchema.parse(content);
      if (safeContent.photoIds.some((photoId) =>
        !store.assets.some(
          (asset) =>
            asset.id === photoId &&
            asset.ownerId === ownerId &&
            asset.giftPageId === id,
        ),
      )) {
        throw new GiftServiceError(
          "ASSET_FORBIDDEN",
          "Gift content contains an unowned or missing photo.",
          403,
        );
      }
      gift.content = safeContent;
      gift.title = safeContent.title;
      gift.version += 1;
      gift.updatedAt = new Date().toISOString();
      if (gift.status !== "published") gift.status = "draft";
      return gift;
    });
  }

  async delete(ownerId: string, id: string) {
    await mutateStore((store) => {
      const gift = requireOwnedGift(store, ownerId, id);
      const now = new Date().toISOString();
      gift.status = "deleted";
      gift.deletedAt = now;
      gift.updatedAt = now;
      for (const page of store.publishedPages) {
        if (page.giftPageId === id && !page.revokedAt) page.revokedAt = now;
      }
    });
  }

  async publish(ownerId: string, id: string) {
    return mutateStore((store) => {
      const gift = requireOwnedGift(store, ownerId, id);
      const parsed = giftContentSchema.parse(gift.content);
      if (!parsed.recipient || !parsed.sender || !parsed.title || !parsed.message.trim()) {
        throw new GiftServiceError(
          "GIFT_INCOMPLETE",
          "Complete the recipient, title, and message before publishing.",
          400,
        );
      }
      const assets = parsed.photoIds.map((photoId) => {
        const asset = store.assets.find(
          (item) =>
            item.id === photoId &&
            item.ownerId === ownerId &&
            item.giftPageId === id,
        );
        if (!asset) {
          throw new GiftServiceError(
            "ASSET_NOT_FOUND",
            "A linked photo is no longer available.",
            400,
          );
        }
        return asset;
      });
      const now = new Date().toISOString();
      const shareSlug = slug();
      for (const page of store.publishedPages) {
        if (page.giftPageId === id && !page.revokedAt) page.revokedAt = now;
      }
      const page: PublishedPage = {
        id: randomUUID(),
        giftPageId: id,
        slug: shareSlug,
        snapshot: {
          ...parsed,
          templateId: gift.templateId,
          photoIds: assets.map((asset) => asset.id),
        },
        publishedVersion: gift.version,
        publishedAt: now,
        revokedAt: null,
      };
      store.publishedPages.push(page);
      gift.slug = shareSlug;
      gift.status = "published";
      gift.publishedAt = now;
      gift.updatedAt = now;
      return page;
    });
  }

  async unpublish(ownerId: string, id: string) {
    await mutateStore((store) => {
      const gift = requireOwnedGift(store, ownerId, id);
      const now = new Date().toISOString();
      let found = false;
      for (const page of store.publishedPages) {
        if (page.giftPageId === id && !page.revokedAt) {
          page.revokedAt = now;
          found = true;
        }
      }
      if (!found) throw notFound("No active publication exists");
      gift.status = "unpublished" satisfies GiftStatus;
      gift.slug = null;
      gift.updatedAt = now;
    });
  }

  async findPublishedBySlug(slugValue: string) {
    const store = await loadStore();
    return (
      store.publishedPages.find(
        (page) => page.slug === slugValue && !page.revokedAt,
      ) ?? null
    );
  }

  async listPublishedAssetReferences(assetId: string) {
    const store = await loadStore();
    return store.publishedPages.filter(
      (page) => !page.revokedAt && page.snapshot.photoIds.includes(assetId),
    ).length;
  }

  async addAsset(input: NewAsset) {
    return mutateStore((store) => {
      requireOwnedGift(store, input.ownerId, input.giftPageId);
      const count = store.assets.filter(
        (asset) => asset.giftPageId === input.giftPageId,
      ).length;
      if (count >= 10) {
        throw new GiftServiceError(
          "PHOTO_LIMIT",
          "Basic gifts can contain up to 10 photos.",
          409,
        );
      }
      const asset: GiftAsset = {
        ...input,
        id: randomUUID(),
        createdAt: new Date().toISOString(),
      };
      store.assets.push(asset);
      return asset;
    });
  }

  async findAsset(id: string) {
    const store = await loadStore();
    return store.assets.find((asset) => asset.id === id) ?? null;
  }

  async findAssetsByGift(ownerId: string, giftPageId: string) {
    const store = await loadStore();
    return store.assets.filter(
      (asset) => asset.ownerId === ownerId && asset.giftPageId === giftPageId,
    );
  }

  async deleteAsset(ownerId: string, id: string) {
    return mutateStore((store) => {
      const assetIndex = store.assets.findIndex(
        (asset) => asset.id === id && asset.ownerId === ownerId,
      );
      if (assetIndex < 0) return null;
      const [asset] = store.assets.splice(assetIndex, 1);
      for (const gift of store.gifts) {
        if (
          gift.ownerId === ownerId &&
          gift.id === asset.giftPageId &&
          gift.content.photoIds.includes(id)
        ) {
          gift.content.photoIds = gift.content.photoIds.filter(
            (photoId) => photoId !== id,
          );
          gift.version += 1;
          gift.updatedAt = new Date().toISOString();
        }
      }
      for (const page of store.publishedPages) {
        if (page.snapshot.photoIds.includes(id)) page.revokedAt = new Date().toISOString();
      }
      return asset;
    });
  }
}

export function getLocalAssetPath(storageKey: string) {
  if (!/^[a-f0-9-]{36}\/[a-f0-9-]{36}\/[a-f0-9-]{36}\.webp$/i.test(storageKey)) {
    throw new Error("Invalid local asset storage key");
  }
  const target = path.join(dataRoot, "assets", ...storageKey.split("/"));
  assertWithinDataRoot(target);
  return target;
}

export function getLocalDataDirectory() {
  return dataRoot;
}

export async function writeLocalAsset(storageKey: string, bytes: Buffer) {
  const target = getLocalAssetPath(storageKey);
  await mkdir(path.dirname(target), { recursive: true });
  const handle = await open(target, "wx");
  try {
    await handle.writeFile(bytes);
    await handle.sync();
  } finally {
    await handle.close();
  }
  return target;
}

export async function removeLocalAsset(storageKey: string) {
  await rm(getLocalAssetPath(storageKey), { force: true });
}
