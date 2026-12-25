import { chromium } from "playwright-core";
import { once } from "node:events";
import { mkdir } from "node:fs/promises";
import { createApp } from "./server.js";

const server = createApp().listen(0, "127.0.0.1");
await once(server, "listening");
let browser;
try {
  await mkdir("submission", { recursive: true });
  browser = await chromium.launch({ channel: "msedge", headless: true });
  const page = await browser.newPage({
    viewport: { width: 1366, height: 940 },
    reducedMotion: "reduce",
  });
  const origin = "http://127.0.0.1:" + server.address().port;
  await page.route("**/*", (route) =>
    new URL(route.request().url()).origin === origin
      ? route.continue()
      : route.abort(),
  );
  await page.goto(origin);
  await page.locator(".upload").waitFor();
  const capture = async (name) => {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: "submission/" + name + ".png",
      animations: "disabled",
    });
  };
  await capture("home");
  await page.locator(".tabs button").last().click();
  await page.setInputFiles("input[type=file]", "samples/scholarship.pdf");
  await page.locator(".checklist").waitFor();
  await page.locator('canvas[aria-busy="false"]').waitFor();
  await capture("review");
  await page.getByRole("textbox", { name: /Date of Birth/ }).fill("29/02/2004");
  await page.getByRole("textbox", { name: /Mobile Number/ }).fill("9000000000");
  await page.locator(".choice").selectOption("Arts");
  await page
    .locator(".checklist")
    .screenshot({ path: "submission/checklist.png", animations: "disabled" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .locator(".ocr")
    .evaluate((node) =>
      node.scrollIntoView({ block: "start", behavior: "instant" }),
    );
  await capture("mobile");
} finally {
  await browser?.close();
  server.close();
}
