import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { jsonSuccess } from "@/server/gifts/http";
import {
  createOwnerSession,
  ownerFromRequest,
  ownerCookieOptions,
} from "@/server/gifts/session";

export async function GET(request: Request) {
  const existingOwner = await ownerFromRequest(request);

  if (existingOwner) {
    return jsonSuccess({ ownerId: existingOwner, mode: "local-guest" });
  }

  const session = await createOwnerSession();
  const response = NextResponse.json({
    success: true,
    data: { ownerId: session.ownerId, mode: "local-guest" },
    error: null,
    requestId: randomUUID(),
  });
  response.cookies.set(
    "giftpage_owner",
    session.token,
    ownerCookieOptions(
      (request.headers.get("x-forwarded-proto") ?? new URL(request.url).protocol)
        .split(",")[0]
        .trim() === "https",
    ),
  );
  response.headers.set("Cache-Control", "no-store");
  return response;
}
