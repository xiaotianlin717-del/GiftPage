import { describe, expect, it } from "vitest";
import { readBoundedBody, readGiftJson, readUploadForm } from "./request-body";

describe("bounded request reads", () => {
  it("parses valid JSON within the limit", async () => {
    expect(await readGiftJson(new Request("http://localhost", { method: "POST", body: '{"ok":true}' }))).toEqual({ ok: true });
  });
  it("rejects a declared oversized request", async () => {
    const r = new Request("http://localhost", { method: "POST", headers: {"Content-Length":"99"}, body:"x" });
    await expect(readBoundedBody(r, 8)).rejects.toMatchObject({status:413});
  });
  it("rejects actual bytes without Content-Length", async () => {
    const r = new Request("http://localhost", { method: "POST", body:"123456789" });
    await expect(readBoundedBody(r, 8)).rejects.toMatchObject({status:413});
  });
  it("parses multipart and rejects malformed multipart", async () => {
    const form = new FormData(); form.set("giftId", "sample"); form.set("file", new Blob(["abc"], {type:"image/png"}), "test.png");
    const r = new Request("http://localhost", {method:"POST", body:form});
    const parsed = await readUploadForm(r, 4096);
    expect(parsed.get("giftId")).toBe("sample");
    expect((parsed.get("file") as File).size).toBe(3);
    await expect(readUploadForm(new Request("http://localhost", {method:"POST",body:"bad"}),4096)).rejects.toMatchObject({status:400});
  });
});
