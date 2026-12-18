import { randomUUID } from "node:crypto";
import { GiftServiceError } from "./errors";
import {
  giftContentSchema,
  type GiftAsset,
  type GiftContent,
  type GiftRecord,
  type PublishedPage,
} from "./model";
import type { GiftRepository, NewAsset, NewGift } from "./repository";

type SupabaseRow = Record<string, unknown>;

function requiredEnv(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required server environment variable: ${name}`);
  return value;
}

function asRecord(value: unknown): SupabaseRow {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Supabase returned an invalid row");
  }
  return value as SupabaseRow;
}

function asString(row: SupabaseRow, key: string) {
  const value = row[key];
  if (typeof value !== "string") throw new Error(`Invalid Supabase field: ${key}`);
  return value;
}

function mapGift(rowValue: unknown, contentValue: unknown): GiftRecord {
  const row = asRecord(rowValue);
  const contentRow = contentValue ? asRecord(contentValue) : null;
  const content = giftContentSchema.parse(
    contentRow?.content_json ?? {
      recipient: "",
      sender: "",
      title: asString(row, "title"),
      message: "",
      photoIds: [],
    },
  );
  const status = asString(row, "status");
  if (!["draft", "published", "unpublished", "deleted"].includes(status)) {
    throw new Error("Supabase returned an invalid gift status");
  }
  return {
    id: asString(row, "id"),
    ownerId: asString(row, "owner_id"),
    templateId: asString(row, "template_id") as GiftRecord["templateId"],
    templateVersion: Number(row.template_version),
    title: asString(row, "title"),
    slug: typeof row.slug === "string" ? row.slug : null,
    status: status as GiftRecord["status"],
    visibility: "link",
    content,
    version: Number(row.version),
    createdAt: asString(row, "created_at"),
    updatedAt: asString(row, "updated_at"),
    publishedAt: typeof row.published_at === "string" ? row.published_at : null,
    deletedAt: typeof row.deleted_at === "string" ? row.deleted_at : null,
  };
}

function mapAsset(value: unknown): GiftAsset {
  const row = asRecord(value);
  return {
    id: asString(row, "id"),
    ownerId: asString(row, "owner_id"),
    giftPageId: asString(row, "gift_page_id"),
    originalName: asString(row, "original_name"),
    storageKey: asString(row, "storage_key"),
    mimeType: "image/webp",
    fileSize: Number(row.file_size),
    width: Number(row.width),
    height: Number(row.height),
    createdAt: asString(row, "created_at"),
  };
}

export class SupabaseGiftRepository implements GiftRepository {
  private readonly baseUrl: string;
  private readonly secret: string;

  constructor() {
    this.baseUrl = (
      process.env.NEXT_PUBLIC_SUPABASE_URL ||
      process.env.SUPABASE_URL ||
      requiredEnv("SUPABASE_URL")
    ).replace(/\/+$/, "");
    this.secret =
      process.env.SUPABASE_SECRET_KEY ||
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      requiredEnv("SUPABASE_SERVICE_ROLE_KEY");
  }

  private async request<T>(
    resource: string,
    options: { method?: string; body?: unknown; prefer?: string } = {},
  ): Promise<T> {
    const response = await fetch(`${this.baseUrl}/rest/v1/${resource}`, {
      method: options.method ?? "GET",
      headers: {
        apikey: this.secret,
        Authorization: `Bearer ${this.secret}`,
        "Content-Type": "application/json",
        ...(options.prefer ? { Prefer: options.prefer } : {}),
      },
      ...(options.body === undefined
        ? {}
        : { body: JSON.stringify(options.body) }),
      cache: "no-store",
    });
    const text = await response.text();
    if (!response.ok) {
      throw new GiftServiceError(
        "DATABASE_ERROR",
        `Supabase request failed (${response.status})`,
        response.status === 409 ? 409 : 503,
      );
    }
    return (text ? JSON.parse(text) : null) as T;
  }

  private async readGift(rowValue: unknown) {
    const row = asRecord(rowValue);
    const content = await this.request<unknown[]>(
      `gift_page_contents?select=content_json&gift_page_id=eq.${encodeURIComponent(asString(row, "id"))}&limit=1`,
    );
    return mapGift(row, content[0] ?? null);
  }

  async create(ownerId: string, input: NewGift) {
    const now = new Date().toISOString();
    const id = randomUUID();
    const rows = await this.request<unknown[]>("gift_pages", {
      method: "POST",
      prefer: "return=representation",
      body: {
        id,
        owner_id: ownerId,
        template_id: input.templateId,
        template_version: 1,
        title: input.title,
        status: "draft",
        visibility: "link",
        version: 1,
        created_at: now,
        updated_at: now,
      },
    });
    try {
      await this.request("gift_page_contents", {
        method: "POST",
        body: {
          gift_page_id: id,
          content_json: giftContentSchema.parse(input.content),
          schema_version: 1,
          updated_at: now,
        },
      });
    } catch (error) {
      await this.request(
        `gift_pages?id=eq.${encodeURIComponent(id)}&owner_id=eq.${encodeURIComponent(ownerId)}`,
        { method: "DELETE" },
      );
      throw error;
    }
    return mapGift(rows[0], {
      content_json: input.content,
      schema_version: 1,
    });
  }

  async findById(ownerId: string, id: string) {
    const rows = await this.request<unknown[]>(
      `gift_pages?select=*&id=eq.${encodeURIComponent(id)}&owner_id=eq.${encodeURIComponent(ownerId)}&deleted_at=is.null&limit=1`,
    );
    return rows[0] ? this.readGift(rows[0]) : null;
  }

  async findByOwner(ownerId: string) {
    const rows = await this.request<unknown[]>(
      `gift_pages?select=*&owner_id=eq.${encodeURIComponent(ownerId)}&deleted_at=is.null&order=updated_at.desc`,
    );
    return Promise.all(rows.map((row) => this.readGift(row)));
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
    const result = await this.request<unknown>("rpc/save_gift_draft", {
      method: "POST",
      body: {
        p_owner_id: ownerId,
        p_gift_page_id: id,
        p_content_json: giftContentSchema.parse(content),
        p_expected_version: expectedVersion,
      },
    });
    if (!result) {
      throw new GiftServiceError(
        "VERSION_CONFLICT",
        "The gift changed elsewhere or is no longer available.",
        409,
      );
    }
    const row = asRecord(result);
    return mapGift(row.gift_page, { content_json: row.content_json });
  }

  async delete(ownerId: string, id: string) {
    const response = await this.request<unknown>("rpc/delete_gift_page", {
      method: "POST",
      body: { p_owner_id: ownerId, p_gift_page_id: id },
    });
    if (response !== true) {
      throw new GiftServiceError("NOT_FOUND", "Gift not found", 404);
    }
  }

  async publish(ownerId: string, id: string) {
    const result = await this.request<unknown>("rpc/publish_gift_page", {
      method: "POST",
      body: { p_owner_id: ownerId, p_gift_page_id: id },
    });
    const row = asRecord(result);
    const snapshot = row.snapshot_json as Record<string, unknown>;
    const gift = snapshot.gift as GiftDraftWithPhotos;
    const page: PublishedPage = {
      id: asString(row, "id"),
      giftPageId: id,
      slug: asString(row, "slug"),
      snapshot: gift,
      publishedVersion: Number(row.published_version),
      publishedAt: asString(row, "published_at"),
      revokedAt: null,
    };
    return page;
  }

  async unpublish(ownerId: string, id: string) {
    const result = await this.request<unknown>("rpc/unpublish_gift_page", {
      method: "POST",
      body: { p_owner_id: ownerId, p_gift_page_id: id },
    });
    if (result !== true) {
      throw new GiftServiceError("NOT_FOUND", "No active publication exists", 404);
    }
  }

  async findPublishedBySlug(slug: string) {
    const rows = await this.request<unknown[]>(
      `published_pages?select=*&slug=eq.${encodeURIComponent(slug)}&revoked_at=is.null&limit=1`,
    );
    if (!rows[0]) return null;
    const row = asRecord(rows[0]);
    const snapshot = asRecord(row.snapshot_json);
    return {
      id: asString(row, "id"),
      giftPageId: asString(row, "gift_page_id"),
      slug: asString(row, "slug"),
      snapshot: snapshot.gift as PublishedPage["snapshot"],
      publishedVersion: Number(row.published_version),
      publishedAt: asString(row, "published_at"),
      revokedAt: null,
    };
  }

  async listPublishedAssetReferences(assetId: string) {
    const query = new URLSearchParams({
      select: "id",
      revoked_at: "is.null",
      "snapshot_json->gift->photoIds": `cs.["${assetId}"]`,
    });
    const rows = await this.request<unknown[]>(
      `published_pages?${query.toString()}`,
    );
    return rows.length;
  }

  async addAsset(input: NewAsset) {
    const rows = await this.request<unknown[]>("gift_assets", {
      method: "POST",
      prefer: "return=representation",
      body: {
        id: randomUUID(),
        owner_id: input.ownerId,
        gift_page_id: input.giftPageId,
        original_name: input.originalName,
        storage_key: input.storageKey,
        mime_type: input.mimeType,
        file_size: input.fileSize,
        width: input.width,
        height: input.height,
      },
    });
    return mapAsset(rows[0]);
  }

  async findAsset(id: string) {
    const rows = await this.request<unknown[]>(
      `gift_assets?select=*&id=eq.${encodeURIComponent(id)}&limit=1`,
    );
    return rows[0] ? mapAsset(rows[0]) : null;
  }

  async findAssetsByGift(ownerId: string, giftPageId: string) {
    const rows = await this.request<unknown[]>(
      `gift_assets?select=*&owner_id=eq.${encodeURIComponent(ownerId)}&gift_page_id=eq.${encodeURIComponent(giftPageId)}&order=created_at.asc`,
    );
    return rows.map(mapAsset);
  }

  async deleteAsset(ownerId: string, id: string) {
    const rows = await this.request<unknown[]>(
      `gift_assets?select=*&id=eq.${encodeURIComponent(id)}&owner_id=eq.${encodeURIComponent(ownerId)}`,
    );
    if (!rows[0]) return null;
    const asset = mapAsset(rows[0]);
    await this.request(
      `gift_assets?id=eq.${encodeURIComponent(id)}&owner_id=eq.${encodeURIComponent(ownerId)}`,
      { method: "DELETE" },
    );
    return asset;
  }
}

type GiftDraftWithPhotos = PublishedPage["snapshot"];
