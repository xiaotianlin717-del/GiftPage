export class GiftServiceError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "GiftServiceError";
  }
}

export function conflict(message: string) {
  return new GiftServiceError("VERSION_CONFLICT", message, 409);
}

export function notFound(message = "Gift not found") {
  return new GiftServiceError("NOT_FOUND", message, 404);
}
