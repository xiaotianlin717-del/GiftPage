import { z } from "zod";
import {
  templates,
  type GiftDraft,
  type TemplateCategory,
} from "../../lib/templates";

export const giftStatusSchema = z.enum([
  "draft",
  "published",
  "unpublished",
  "deleted",
]);

export const giftContentSchema = z.object({
  recipient: z.string().trim().max(32),
  sender: z.string().trim().max(32),
  title: z.string().trim().max(48),
  message: z.string().max(280),
  photoIds: z.array(z.string().uuid()).max(30).default([]),
});

export const giftRecordSchema = z.object({
  id: z.string().uuid(),
  ownerId: z.string().uuid(),
  templateId: z.enum([
    "birthday",
    "love",
    "friendship",
    "letter",
    "story",
    "graduation",
    "surprise",
    "festival",
  ]),
  templateVersion: z.number().int().positive(),
  title: z.string().max(48),
  slug: z.string().nullable(),
  status: giftStatusSchema,
  visibility: z.literal("link"),
  content: giftContentSchema,
  version: z.number().int().positive(),
  createdAt: z.string(),
  updatedAt: z.string(),
  publishedAt: z.string().nullable(),
  deletedAt: z.string().nullable(),
});

export const giftAssetSchema = z.object({
  id: z.string().uuid(),
  ownerId: z.string().uuid(),
  giftPageId: z.string().uuid(),
  originalName: z.string(),
  storageKey: z.string(),
  mimeType: z.literal("image/webp"),
  fileSize: z.number().int().positive(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  createdAt: z.string(),
});

export const createGiftInputSchema = z.object({
  templateId: z.string().refine(
    (id): id is TemplateCategory =>
      templates.some((template) => template.id === id),
    "Unknown template",
  ),
  content: giftContentSchema.optional(),
});

export const saveGiftInputSchema = z.object({
  content: giftContentSchema,
  expectedVersion: z.number().int().positive(),
});

export type GiftContent = z.infer<typeof giftContentSchema>;
export type GiftStatus = z.infer<typeof giftStatusSchema>;

export type GiftRecord = {
  id: string;
  ownerId: string;
  templateId: TemplateCategory;
  templateVersion: number;
  title: string;
  slug: string | null;
  status: GiftStatus;
  visibility: "link";
  content: GiftContent;
  version: number;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  deletedAt: string | null;
};

export type PublishedPage = {
  id: string;
  giftPageId: string;
  slug: string;
  snapshot: GiftDraft & { photoIds: string[] };
  publishedVersion: number;
  publishedAt: string;
  revokedAt: string | null;
};

export type GiftAsset = {
  id: string;
  ownerId: string;
  giftPageId: string;
  originalName: string;
  storageKey: string;
  mimeType: "image/webp";
  fileSize: number;
  width: number;
  height: number;
  createdAt: string;
};

export type GiftSnapshot = {
  schemaVersion: 1;
  gift: GiftRecord;
  assets: GiftAsset[];
};

export function toGiftContent(draft: GiftDraft, photoIds: string[] = []): GiftContent {
  return giftContentSchema.parse({ ...draft, photoIds });
}
