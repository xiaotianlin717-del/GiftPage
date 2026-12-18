import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { open, readFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { cookies } from "next/headers";
import { getLocalDataDirectory } from "./local-repository";

const cookieName = "giftpage_owner";
const secretPath = path.join(getLocalDataDirectory(), ".session-secret");

async function getSecret() {
  const configuredSecret = process.env.GIFT_SESSION_SECRET;
  if (configuredSecret) {
    if (Buffer.byteLength(configuredSecret) < 32) {
      throw new Error("GIFT_SESSION_SECRET must contain at least 32 bytes");
    }
    return configuredSecret;
  }
  await mkdir(getLocalDataDirectory(), { recursive: true });
  try {
    const handle = await open(secretPath, "wx");
    const secret = randomUUID() + randomUUID();
    await handle.writeFile(secret, "utf8");
    await handle.close();
    return secret;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const secret = await readFile(secretPath, "utf8");
      if (Buffer.byteLength(secret) >= 64) return secret;
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    throw new Error("Could not read the GiftPage session secret");
  }
}

async function sign(ownerId: string) {
  const secret = await getSecret();
  return createHmac("sha256", secret).update(ownerId).digest("base64url");
}

export async function createOwnerSession() {
  const ownerId = randomUUID();
  const signature = await sign(ownerId);
  return { ownerId, token: `${ownerId}.${signature}` };
}

export async function verifyOwnerToken(token: string | undefined) {
  if (!token) return null;
  const [ownerId, signature, extra] = token.split(".");
  if (!ownerId || !signature || extra || !/^[0-9a-f-]{36}$/i.test(ownerId)) {
    return null;
  }
  const expected = await sign(ownerId);
  const actualBytes = Buffer.from(signature);
  const expectedBytes = Buffer.from(expected);
  if (
    actualBytes.length !== expectedBytes.length ||
    !timingSafeEqual(actualBytes, expectedBytes)
  ) {
    return null;
  }
  return ownerId;
}

export async function ownerFromRequest(request: Request) {
  const token = request.headers
    .get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`))
    ?.slice(cookieName.length + 1);
  try {
    return await verifyOwnerToken(token ? decodeURIComponent(token) : undefined);
  } catch {
    return null;
  }
}

export async function ownerFromServerCookie() {
  const cookieJar = await cookies();
  return verifyOwnerToken(cookieJar.get(cookieName)?.value);
}

export function ownerCookieOptions(secure: boolean) {
  return {
    httpOnly: true,
    secure,
    sameSite: "strict" as const,
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  };
}

export function isSameOriginMutation(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const requestUrl = new URL(request.url);
    const originUrl = new URL(origin);
    const requestProtocol =
      (request.headers.get("x-forwarded-proto") ?? requestUrl.protocol)
        .split(",")[0]
        .trim()
        .replace(/:$/, "") + ":";
    return (
      originUrl.host === request.headers.get("host") &&
      originUrl.protocol === requestProtocol
    );
  } catch {
    return false;
  }
}
