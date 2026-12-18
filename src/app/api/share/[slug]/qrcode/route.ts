import QRCode from "qrcode";
import { endpointError } from "@/server/gifts/api";
import { getGiftRepository } from "@/server/gifts";
import { GiftServiceError } from "@/server/gifts/errors";

type RouteContext = { params: Promise<{ slug: string }> };
export async function GET(request: Request, context: RouteContext) {
  try {
    const { slug } = await context.params;
    if (!/^[A-Za-z0-9_-]{20,80}$/.test(slug)) {
      throw new GiftServiceError("NOT_FOUND", "Published gift not found.", 404);
    }
    const page = await getGiftRepository().findPublishedBySlug(slug);
    if (!page) throw new GiftServiceError("NOT_FOUND", "Published gift not found.", 404);
    const baseUrl =
      process.env.APP_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      new URL(request.url).origin;
    const shareUrl = new URL(`/g/${slug}`, baseUrl).toString();
    const png = await QRCode.toBuffer(shareUrl, {
      type: "png",
      errorCorrectionLevel: "M",
      margin: 2,
      width: 640,
    });
    return new Response(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Content-Length": String(png.byteLength),
        "Content-Disposition": `inline; filename="gift-${slug}.png"`,
        "Cache-Control": "public, max-age=60",
      },
    });
  } catch (error) {
    return endpointError(error);
  }
}
