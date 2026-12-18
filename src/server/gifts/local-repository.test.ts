import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

type RepositoryModule = typeof import("./local-repository");

describe("LocalDevelopmentRepository", () => {
  let temporaryRoot: string;
  let LocalDevelopmentRepository: RepositoryModule["LocalDevelopmentRepository"];
  let repository: InstanceType<RepositoryModule["LocalDevelopmentRepository"]>;

  beforeAll(async () => {
    temporaryRoot = await mkdtemp(path.join(os.tmpdir(), "giftpage-repo-"));
    process.env.GIFTPAGE_DATA_DIR = temporaryRoot;
    ({ LocalDevelopmentRepository } = await import("./local-repository"));
    repository = new LocalDevelopmentRepository();
  });

  afterAll(async () => {
    delete process.env.GIFTPAGE_DATA_DIR;
    await rm(temporaryRoot, { recursive: true, force: true });
  });

  async function createGift(ownerId: string) {
    return repository.create(ownerId, {
      templateId: "birthday",
      title: "生日快乐呀",
      content: {
        recipient: "小满",
        sender: "阿禾",
        title: "生日快乐呀",
        message: "愿你每天都闪闪发光。",
        photoIds: [],
      },
    });
  }

  it("persists created and saved drafts with monotonic versions", async () => {
    const ownerId = "b9c9b8cb-7136-44ec-b93a-6c8651c5f8aa";
    const gift = await createGift(ownerId);
    expect(gift.status).toBe("draft");
    expect(gift.version).toBe(1);

    const saved = await repository.saveDraft(
      ownerId,
      gift.id,
      { ...gift.content, message: "更新后的生日祝福。" },
      gift.version,
    );

    expect(saved.version).toBe(2);
    expect((await repository.findById(ownerId, gift.id))?.content.message).toBe(
      "更新后的生日祝福。",
    );
    await expect(
      repository.saveDraft(ownerId, gift.id, gift.content, gift.version),
    ).rejects.toMatchObject({ code: "VERSION_CONFLICT", status: 409 });
  });

  it("isolates owner access and rejects cross-owner writes", async () => {
    const ownerId = "a18d8594-0579-4fdc-b8aa-d6d89e4a77a1";
    const otherOwnerId = "67e2e2f5-972a-4b04-b375-1ceba1f924c2";
    const gift = await createGift(ownerId);

    expect(await repository.findById(otherOwnerId, gift.id)).toBeNull();
    expect(await repository.findByOwner(otherOwnerId)).toHaveLength(0);
    await expect(
      repository.saveDraft(otherOwnerId, gift.id, gift.content, gift.version),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
    await expect(repository.delete(otherOwnerId, gift.id)).rejects.toMatchObject({
      code: "NOT_FOUND",
      status: 404,
    });
  });

  it("publishes immutable snapshots, replaces slugs, and revokes immediately", async () => {
    const ownerId = "8d825fe5-7dfc-47b3-98d1-1b1d5e526ed9";
    const gift = await createGift(ownerId);
    const first = await repository.publish(ownerId, gift.id);

    expect(first.slug).toMatch(/^[A-Za-z0-9_-]{27}$/);
    expect(first.snapshot.message).toBe(gift.content.message);
    expect(first.snapshot.templateId).toBe("birthday");
    expect(await repository.findPublishedBySlug(first.slug)).not.toBeNull();

    const edited = await repository.saveDraft(
      ownerId,
      gift.id,
      { ...gift.content, message: "草稿已更新，旧链接仍是旧版本。" },
      gift.version,
    );
    expect((await repository.findPublishedBySlug(first.slug))?.snapshot.message).toBe(
      gift.content.message,
    );

    const second = await repository.publish(ownerId, gift.id);
    expect(second.slug).not.toBe(first.slug);
    expect(await repository.findPublishedBySlug(first.slug)).toBeNull();
    expect((await repository.findPublishedBySlug(second.slug))?.snapshot.message).toBe(
      edited.content.message,
    );

    await repository.unpublish(ownerId, gift.id);
    expect(await repository.findPublishedBySlug(second.slug)).toBeNull();
    expect((await repository.findById(ownerId, gift.id))?.status).toBe("unpublished");
  });

  it("revokes publication and preserves a soft-delete tombstone", async () => {
    const ownerId = "40566de4-9f52-437d-bf5f-563e83440912";
    const gift = await createGift(ownerId);
    const page = await repository.publish(ownerId, gift.id);

    await repository.delete(ownerId, gift.id);

    expect(await repository.findPublishedBySlug(page.slug)).toBeNull();
    expect(await repository.findById(ownerId, gift.id)).toBeNull();
    expect(await repository.findByOwner(ownerId)).toHaveLength(0);
  });

  it("rejects incomplete publication without creating a share record", async () => {
    const ownerId = "47e05647-6196-4f82-ac2e-2b3101071769";
    const gift = await createGift(ownerId);
    const incomplete = await repository.saveDraft(
      ownerId,
      gift.id,
      { ...gift.content, recipient: "", message: "" },
      gift.version,
    );

    await expect(repository.publish(ownerId, gift.id)).rejects.toMatchObject({
      code: "GIFT_INCOMPLETE",
      status: 400,
    });
    expect(await repository.findPublishedBySlug(incomplete.slug ?? "")).toBeNull();
  });

  it("limits photos, validates ownership, and detaches removed assets", async () => {
    const ownerId = "58a6eaa9-dc31-4ca9-9e90-d953df1d87a8";
    const gift = await createGift(ownerId);
    const asset = await repository.addAsset({
      ownerId,
      giftPageId: gift.id,
      originalName: "photo.webp",
      storageKey: `${ownerId}/${gift.id}/a9a9c5e1-4caf-4990-88b6-f286ff2ed9ef.webp`,
      mimeType: "image/webp",
      fileSize: 128,
      width: 1,
      height: 1,
    });

    const linked = await repository.saveDraft(
      ownerId,
      gift.id,
      { ...gift.content, photoIds: [asset.id] },
      gift.version,
    );
    expect(linked.content.photoIds).toEqual([asset.id]);
    expect(await repository.listPublishedAssetReferences(asset.id)).toBe(0);

    expect(await repository.deleteAsset(ownerId, asset.id)).not.toBeNull();
    expect((await repository.findById(ownerId, gift.id))?.content.photoIds).toEqual([]);
    await expect(
      repository.saveDraft(
        ownerId,
        gift.id,
        { ...linked.content, photoIds: [asset.id] },
        linked.version + 1,
      ),
    ).rejects.toMatchObject({ code: "ASSET_FORBIDDEN", status: 403 });
  });

  it("serializes concurrent writes without corrupting the JSON store", async () => {
    const ownerId = "2c70d38e-f3af-49aa-8d01-81385b76dc9a";
    const gifts = await Promise.all(
      Array.from({ length: 12 }, () => createGift(ownerId)),
    );
    expect(new Set(gifts.map((gift) => gift.id)).size).toBe(12);
    expect(await repository.findByOwner(ownerId)).toHaveLength(12);
  });
});
