import type {
  GiftAsset,
  GiftContent,
  GiftRecord,
  PublishedPage,
} from "./model";

export type NewGift = Pick<GiftRecord, "templateId" | "title" | "content">;
export type NewAsset = Omit<GiftAsset, "id" | "createdAt">;

export interface GiftRepository {
  create(ownerId: string, gift: NewGift): Promise<GiftRecord>;
  findById(ownerId: string, id: string): Promise<GiftRecord | null>;
  findByOwner(ownerId: string): Promise<GiftRecord[]>;
  update(
    ownerId: string,
    id: string,
    content: GiftContent,
    expectedVersion: number,
  ): Promise<GiftRecord>;
  delete(ownerId: string, id: string): Promise<void>;
  saveDraft(
    ownerId: string,
    id: string,
    content: GiftContent,
    expectedVersion: number,
  ): Promise<GiftRecord>;
  publish(ownerId: string, id: string): Promise<PublishedPage>;
  unpublish(ownerId: string, id: string): Promise<void>;
  findPublishedBySlug(slug: string): Promise<PublishedPage | null>;
  listPublishedAssetReferences(assetId: string): Promise<number>;
  addAsset(asset: NewAsset): Promise<GiftAsset>;
  findAssetsByGift(ownerId: string, giftPageId: string): Promise<GiftAsset[]>;
  findAsset(id: string): Promise<GiftAsset | null>;
  deleteAsset(ownerId: string, id: string): Promise<GiftAsset | null>;
}
