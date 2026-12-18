import { randomUUID } from "node:crypto";
import { z } from "zod";
import { GiftServiceError } from "./errors";
import { jsonError } from "./http";
import { ownerFromRequest, isSameOriginMutation } from "./session";

const requestCounts = new Map<string, { count: number; resetAt: number }>();

export async function requireOwner(request: Request) {
  const ownerId = await ownerFromRequest(request);
  if (!ownerId) {
    throw new GiftServiceError(
      "SESSION_REQUIRED",
      "Start or refresh your local GiftPage session.",
      401,
    );
  }
  const now = Date.now();
  const current = requestCounts.get(ownerId);
  if (!current || current.resetAt <= now) {
    requestCounts.set(ownerId, { count: 1, resetAt: now + 60_000 });
  } else {
    if (current.count >= 180) {
      throw new GiftServiceError(
        "RATE_LIMITED",
        "Too many requests. Try again shortly.",
        429,
      );
    }
    current.count += 1;
  }
  if (requestCounts.size > 10_000) {
    for (const [key, count] of requestCounts) {
      if (count.resetAt <= now) requestCounts.delete(key);
    }
  }
  return ownerId;
}

export function requireSameOrigin(request: Request) {
  if (!isSameOriginMutation(request)) {
    throw new GiftServiceError("ORIGIN_REJECTED", "Same-origin request required.", 403);
  }
}

export function validateUuid(value: string) {
  const result = z.string().uuid().safeParse(value);
  if (!result.success) {
    throw new GiftServiceError("INVALID_ID", "Invalid resource identifier.", 400);
  }
  return result.data;
}

export function endpointError(error: unknown) {
  if (error instanceof z.ZodError) {
    return jsonError(
      new GiftServiceError("VALIDATION_ERROR", error.issues[0]?.message ?? "Invalid data", 400),
    );
  }
  if (error instanceof SyntaxError) {
    return jsonError(
      new GiftServiceError("INVALID_JSON", "Request body must be valid JSON.", 400),
    );
  }
  return jsonError(error);
}

export function requestId() {
  return randomUUID();
}
