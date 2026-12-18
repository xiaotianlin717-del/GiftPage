import { randomUUID } from "node:crypto";
import { GiftServiceError } from "./errors";

export function jsonSuccess<T>(data: T, status = 200) {
  return Response.json(
    { success: true, data, error: null, requestId: randomUUID() },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export function jsonError(error: unknown) {
  const requestId = randomUUID();
  if (error instanceof GiftServiceError) {
    return Response.json(
      {
        success: false,
        data: null,
        error: { errorCode: error.code, message: error.message },
        requestId,
      },
      { status: error.status, headers: { "Cache-Control": "no-store" } },
    );
  }

  console.error(`[giftpage:${requestId}]`, error);
  return Response.json(
    {
      success: false,
      data: null,
      error: { errorCode: "INTERNAL_ERROR", message: "Request could not be completed" },
      requestId,
    },
    { status: 500, headers: { "Cache-Control": "no-store" } },
  );
}

export function invalidRequest(message = "Invalid request") {
  return Response.json(
    {
      success: false,
      data: null,
      error: { errorCode: "INVALID_REQUEST", message },
      requestId: randomUUID(),
    },
    { status: 400, headers: { "Cache-Control": "no-store" } },
  );
}
