import { GiftServiceError } from "./errors";

export async function readBoundedBody(request: Request, maxBytes: number) {
  const length = request.headers.get("content-length");
  const tooLarge = () => new GiftServiceError("REQUEST_TOO_LARGE", "Request body exceeds size limit.", 413);
  if (length !== null && Number(length) > maxBytes) throw tooLarge();
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw tooLarge();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

export async function readGiftJson(request: Request): Promise<unknown> {
  return JSON.parse(new TextDecoder().decode(await readBoundedBody(request, 32 * 1024)));
}

export async function readUploadForm(request: Request, maxBytes: number) {
  const body = await readBoundedBody(request, maxBytes);
  try {
    return await new Response(body, { headers: { "Content-Type": request.headers.get("content-type") ?? "" } }).formData();
  } catch {
    throw new GiftServiceError("INVALID_UPLOAD", "Invalid multipart form.", 400);
  }
}
