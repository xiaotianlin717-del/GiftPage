import { chromium, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtemp, mkdir, copyFile, rm, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import net from "node:net";

const root = process.cwd();
await access(path.join(root, "node_modules/next/dist/bin/next"));
await access(path.join(root, ".next/BUILD_ID"));
const temporary = await mkdtemp(path.join(tmpdir(), "giftpage-screenshot-"));
const port = await new Promise((resolve, reject) => {
  const server = net.createServer();
  server.once("error", reject);
  server.listen(0, "127.0.0.1", () => {
    const { port } = server.address();
    server.close(error => error ? reject(error) : resolve(port));
  });
});
const origin = "http://127.0.0.1:" + port;
const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)], {
  cwd: root, stdio: "inherit",
  env: { ...process.env, GIFTPAGE_REPOSITORY: "local", GIFTPAGE_DATA_DIR: path.join(temporary, "data"), GIFT_SESSION_SECRET: randomBytes(48).toString("hex"), APP_URL: origin, NEXT_PUBLIC_APP_URL: origin },
});
const exited = new Promise(resolve => { child.once("exit", resolve); child.once("error", resolve); });
let browser;
const files = ["home.png", "templates.png", "editor.png", "dashboard.png", "recipient-mobile.png"];
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const screenshot = async (page, filename, fullPage = false) => {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(temporary, filename), fullPage, animations: "disabled" });
};
try {
  let ready = false;
  for (let index = 0; index < 80; index++) {
    if (child.exitCode !== null) break;
    try { if ((await fetch(origin, { signal: AbortSignal.timeout(1500) })).ok) { ready = true; break; } } catch {}
    await sleep(250);
  }
  if (!ready) throw new Error("截图服务启动失败，请先运行 npm run build");
  browser = await chromium.launch();
  const creator = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  const page = await creator.newPage();
  await page.goto(origin + "/");
  const template = page.getByRole("button", { name: "使用「生日快乐呀」模板" });
  await expect(template).toBeVisible();
  await screenshot(page, "home.png");
  await page.locator("#templates").screenshot({ path: path.join(temporary, "templates.png"), animations: "disabled" });
  await template.click();
  await expect(page).toHaveURL(/\/editor\/[0-9a-f-]+$/);
  await page.getByLabel("收礼人的名字").fill("小满");
  await page.getByLabel("想对 TA 说的话").fill("生日快乐！愿每一天都有小小的惊喜，也愿所有美好的心愿慢慢实现。");
  await expect(page.locator(".save-status")).toContainText("已保存到服务器", { timeout: 15000 });
  await screenshot(page, "editor.png");
  await page.getByRole("button", { name: "发布并生成分享链接" }).click();
  await expect(page.getByLabel("分享链接")).toBeVisible({ timeout: 15000 });
  const link = new URL(await page.getByLabel("分享链接").inputValue(), origin);
  if (link.origin !== origin) throw new Error("拒绝访问非本地演示链接");
  const recipient = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  const mobile = await recipient.newPage();
  await mobile.goto(link.href);
  await mobile.getByRole("button", { name: "打开这份礼物" }).click();
  await expect(mobile.getByText("小满")).toBeVisible();
  await screenshot(mobile, "recipient-mobile.png", true);
  await page.goto(origin + "/dashboard");
  await expect(page.getByText("生日快乐呀", { exact: true }).first()).toBeVisible({ timeout: 15000 });
  await screenshot(page, "dashboard.png");
  const destination = path.join(root, "docs", "screenshots");
  await mkdir(destination, { recursive: true });
  for (const file of files) await copyFile(path.join(temporary, file), path.join(destination, file));
  console.log("截图已保存到 docs/screenshots：", files.join("、"));
} finally {
  if (browser) await browser.close();
  if (child.exitCode === null) child.kill();
  await exited;
  await rm(temporary, { recursive: true, force: true });
}
