import { readGiftJson } from "@/server/gifts/request-body";
import { createGiftDraft } from "@/lib/templates";
import { createGiftInputSchema, giftContentSchema, toGiftContent } from "@/server/gifts/model";
import { endpointError, requireOwner, requireSameOrigin } from "@/server/gifts/api";
import { getGiftRepository } from "@/server/gifts";
import { jsonSuccess } from "@/server/gifts/http";

export async function GET(request: Request) {
  try {
    const ownerId = await requireOwner(request);
    const gifts = await getGiftRepository().findByOwner(ownerId);
    return jsonSuccess({ gifts });
  } catch (error) {
    return endpointError(error);
  }
}

export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    const ownerId = await requireOwner(request);
    const body: unknown = await readGiftJson(request);
    const { templateId, content } = createGiftInputSchema.parse(body);
    const draft = createGiftDraft(templateId);
    const initialContent = content
      ? giftContentSchema.parse({ ...draft, ...content })
      : toGiftContent(draft);
    const gift = await getGiftRepository().create(ownerId, {
      templateId,
      title: initialContent.title,
      content: initialContent,
    });
    return jsonSuccess({ gift }, 201);
  } catch (error) {
    return endpointError(error);
  }
}
