import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { mkdir, rm } from "node:fs/promises";
import path from "node:path";

const fixtureDirectory = path.join(process.cwd(), "data", "playwright-fixtures");
const photoFixture = path.join(fixtureDirectory, "test-photo.png");

test.beforeAll(async () => {
  await mkdir(fixtureDirectory, { recursive: true });
  await sharp({
    create: {
      width: 32,
      height: 24,
      channels: 3,
      background: { r: 216, g: 108, b: 131 },
    },
  })
    .png()
    .toFile(photoFixture);
});

test.afterAll(async () => {
  await rm(fixtureDirectory, { recursive: true, force: true });
});

test("creates, saves, publishes, shares, re-publishes, and revokes a photo gift", async ({
  page,
  browser,
  baseURL,
}) => {
  if (!baseURL) throw new Error("Playwright baseURL must be configured");

  await page.goto("/");
  await page.getByRole("button", { name: "使用「生日快乐呀」模板" }).click();
  await expect(page).toHaveURL(/\/editor\/[0-9a-f-]+$/);

  const giftId = new URL(page.url()).pathname.split("/").at(-1);
  if (!giftId) throw new Error("Gift editor route did not contain a work ID");

  await page.locator("#gift-photo").setInputFiles(photoFixture);
  await expect(page.locator(".photo-card")).toHaveCount(1, { timeout: 15_000 });
  await expect(page.getByText("图片已上传")).toBeVisible();
  await page.getByLabel("收礼人的名字").fill("Playwright 小满");
  await page.getByLabel("想对 TA 说的话").fill("愿你每天都有一点新的惊喜。");
  await expect(page.locator(".save-status")).toContainText("已保存到服务器", {
    timeout: 15_000,
  });

  await page.getByRole("button", { name: "发布并生成分享链接" }).click();
  await expect(page.getByLabel("分享链接")).toBeVisible({ timeout: 15_000 });
  const originalShareUrl = await page.getByLabel("分享链接").inputValue();
  const originalSlug = new URL(originalShareUrl).pathname.split("/").at(-1);
  if (!originalSlug) throw new Error("Published URL has no share slug");

  const qrResponse = await page.request.get(
    `${baseURL}/api/share/${originalSlug}/qrcode`,
  );
  expect(qrResponse.ok()).toBe(true);
  expect(qrResponse.headers()["content-type"]).toContain("image/png");

  const anonymousRecipient = await browser.newContext();
  const recipientPage = await anonymousRecipient.newPage();
  await recipientPage.goto(originalShareUrl);
  await expect(recipientPage.getByRole("heading", { name: /有人把一份心意/ })).toBeVisible();
  await recipientPage.getByRole("button", { name: "打开这份礼物" }).click();
  await expect(recipientPage.getByText("Playwright 小满")).toBeVisible();
  await expect(
    recipientPage.getByText("愿你每天都有一点新的惊喜。"),
  ).toBeVisible();
  await expect(recipientPage.locator(".preview-photo-strip img")).toHaveCount(1);
  const photoLoaded = await recipientPage
    .locator(".preview-photo-strip img")
    .evaluate((image) => (image as HTMLImageElement).naturalWidth > 0);
  expect(photoLoaded).toBe(true);

  const crossOwnerRequest = await anonymousRecipient.request.get(
    `${baseURL}/api/gifts/${giftId}`,
  );
  expect(crossOwnerRequest.status()).toBe(401);

  await page.getByLabel("想对 TA 说的话").fill("我把草稿改了，但旧快照不会变。");
  await expect(page.locator(".save-status")).toContainText("已保存到服务器", {
    timeout: 15_000,
  });
  await recipientPage.reload();
  await recipientPage.getByRole("button", { name: "打开这份礼物" }).click();
  await expect(
    recipientPage.getByText("愿你每天都有一点新的惊喜。"),
  ).toBeVisible();

  await page.getByRole("button", { name: "更新已发布礼物" }).click();
  await expect(page.getByLabel("分享链接")).toBeVisible({ timeout: 15_000 });
  const updatedShareUrl = await page.getByLabel("分享链接").inputValue();
  expect(updatedShareUrl).not.toBe(originalShareUrl);
  expect(
    (await anonymousRecipient.request.get(`${baseURL}/api/share/${originalSlug}`)).status(),
  ).toBe(404);
  const updatedSlug = new URL(updatedShareUrl).pathname.split("/").at(-1);
  if (!updatedSlug) throw new Error("Updated URL has no share slug");
  expect(
    (await anonymousRecipient.request.get(`${baseURL}/api/share/${updatedSlug}`)).status(),
  ).toBe(200);
  await recipientPage.goto(originalShareUrl);
  await expect(
    recipientPage.getByRole("heading", { name: /这份礼物暂时找不到/ }),
  ).toBeVisible();

  await page.getByRole("button", { name: "删除照片1" }).click();
  await expect(page.getByText(/撤销发布/)).toBeVisible();
  await expect(page.locator(".photo-card")).toHaveCount(1);

  await page.getByRole("button", { name: "撤销发布" }).click();
  await expect(page.getByText(/旧分享链接和二维码立即失效/)).toBeVisible();
  expect(
    (await anonymousRecipient.request.get(`${baseURL}/api/share/${updatedSlug}`)).status(),
  ).toBe(404);
  await recipientPage.goto(updatedShareUrl);
  await expect(
    recipientPage.getByRole("heading", { name: /这份礼物暂时找不到/ }),
  ).toBeVisible();

  const assetUrl = await page.locator(".photo-card img").getAttribute("src");
  await page.getByRole("button", { name: "删除照片1" }).click();
  await expect(page.locator(".photo-card")).toHaveCount(0);
  await expect(page.locator(".save-status")).toContainText("照片已删除并保存");
  if (assetUrl) {
    expect(
      (await anonymousRecipient.request.get(new URL(assetUrl, baseURL).toString())).status(),
    ).toBe(404);
  }

  await anonymousRecipient.close();
});
