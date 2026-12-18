import { describe, expect, it } from "vitest";
import {
  createGiftDraft,
  getTemplate,
  isGiftDraft,
  templates,
  type GiftDraft,
} from "./templates";

describe("GiftPage template registry", () => {
  it("registers eight templates with unique IDs", () => {
    expect(templates).toHaveLength(8);
    expect(new Set(templates.map((template) => template.id)).size).toBe(8);
  });

  it("creates an editable birthday draft with safe demo defaults", () => {
    const draft = createGiftDraft("birthday");

    expect(draft.templateId).toBe("birthday");
    expect(draft.title).toBe("生日快乐呀");
    expect(draft.recipient).toBeTruthy();
    expect(draft.message.length).toBeLessThanOrEqual(280);
  });

  it("provides a registered template by ID", () => {
    expect(getTemplate("letter").name).toBe("一封手写信");
    expect(() => getTemplate("unknown" as never)).toThrow("Unknown gift template");
  });
});

describe("local draft validation", () => {
  const validDraft: GiftDraft = {
    templateId: "birthday",
    recipient: "小满",
    sender: "阿禾",
    title: "生日快乐",
    message: "愿你每天都有好心情。",
  };

  it("accepts a valid draft from browser storage", () => {
    expect(isGiftDraft(validDraft)).toBe(true);
  });

  it("rejects unknown templates, malformed fields, and oversized text", () => {
    expect(isGiftDraft({ ...validDraft, templateId: "unknown" })).toBe(false);
    expect(isGiftDraft({ ...validDraft, sender: 3 })).toBe(false);
    expect(isGiftDraft({ ...validDraft, message: "x".repeat(281) })).toBe(false);
    expect(isGiftDraft(null)).toBe(false);
  });
});
