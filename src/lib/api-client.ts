import { z } from "zod";

const envelopeSchema = z.object({
  success: z.boolean(),
  data: z.unknown(),
  error: z
    .object({
      message: z.string(),
      errorCode: z.string().optional(),
    })
    .nullable(),
});

let sessionPromise: Promise<void> | null = null;

export async function ensureGiftSession() {
  if (!sessionPromise) {
    sessionPromise = fetch("/api/session", {
      credentials: "same-origin",
      cache: "no-store",
    })
      .then(async (response) => {
        const envelope = envelopeSchema.parse(await response.json());
        if (!response.ok || !envelope.success) {
          throw new Error(envelope.error?.message ?? "Could not start GiftPage session");
        }
      })
      .catch((error: unknown) => {
        sessionPromise = null;
        throw error;
      });
  }
  await sessionPromise;
}

export async function apiRequest<T>(
  path: string,
  dataSchema: z.ZodType<T>,
  init: RequestInit = {},
) {
  const response = await fetch(path, {
    ...init,
    credentials: "same-origin",
    cache: "no-store",
    headers: {
      ...(init.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...init.headers,
    },
  });
  const envelope = envelopeSchema.parse(await response.json());
  if (!response.ok || !envelope.success) {
    throw new Error(envelope.error?.message ?? `Request failed (${response.status})`);
  }
  return dataSchema.parse(envelope.data);
}

export function uploadImage(
  giftId: string,
  file: File,
  onProgress: (progress: number) => void,
) {
  return new Promise<unknown>((resolve, reject) => {
    const formData = new FormData();
    formData.set("giftId", giftId);
    formData.set("file", file);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/assets/upload");
    xhr.withCredentials = true;
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    xhr.onerror = () => reject(new Error("Upload failed. Check your connection and retry."));
    xhr.onload = () => {
      try {
        const envelope = envelopeSchema.parse(JSON.parse(xhr.responseText));
        if (xhr.status < 200 || xhr.status >= 300 || !envelope.success) {
          reject(new Error(envelope.error?.message ?? `Upload failed (${xhr.status})`));
          return;
        }
        resolve(envelope.data);
      } catch (error) {
        reject(error);
      }
    };
    xhr.send(formData);
  });
}
