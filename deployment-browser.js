import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import { PDFDocument } from "pdf-lib";
import { createApp } from "./server.js";
import { languages } from "./client/lang.js";

let browser, server, origin;
const en = languages[0];
before(async () => {
  server = createApp(undefined, { hosted: true }).listen(0, "127.0.0.1");
  await once(server, "listening");
  origin = "http://127.0.0.1:" + server.address().port;
  browser = await chromium.launch({
    channel: "msedge",
    headless: true,
    args: ["--disable-background-networking"],
  });
});
after(async () => {
  await browser?.close();
  server?.close();
});

test("hosted server exposes health, frontend and OCR assets but no upload parser or private files", async () => {
  const health = await fetch(origin + "/api/status");
  assert.deepEqual(await health.json(), {
    connected: false,
    browserOnly: true,
  });
  assert.equal(health.headers.get("cache-control"), "no-store");
  const home = await fetch(origin);
  assert.match(await home.text(), /\/assets\/.*\.js/);
  assert.match(
    home.headers.get("content-security-policy"),
    /worker-src 'self'/,
  );
  for (const path of [
    "/ocr/worker.min.js",
    "/ocr/eng.traineddata.gz",
    "/ocr/tesseract-core-lstm.wasm.js",
  ]) {
    const res = await fetch(origin + path, { method: "HEAD" });
    assert.equal(res.status, 200);
    assert.ok(Number(res.headers.get("content-length")) > 0);
  }
  for (const path of [
    "/.env",
    "/server.js",
    "/render.yaml",
    "/samples/audit/scan.png",
  ])
    assert.equal((await fetch(origin + path)).status, 404);
  const body = new FormData();
  body.append(
    "document",
    new Blob([await readFile("samples/audit/scan.png")], { type: "image/png" }),
    "document",
  );
  for (const query of ["mode=filled", "local=1&mode=blank"]) {
    const rejected = await fetch(origin + "/api/review?" + query, {
      method: "POST",
      headers: { "X-FormSaathi": "local" },
      body,
    });
    assert.equal(rejected.status, 403);
    assert.equal(rejected.headers.get("cache-control"), "no-store");
  }
});

// Route the entire simulated HTTPS origin to the local production server.
// Only public resource reads are permitted, including requests by workers.
async function open(t, site) {
  const page = await browser.newPage();
  const unexpected = [];
  const assets = new Set();
  t.after(async () => {
    await page.close();
    assert.deepEqual(unexpected, []);
  });
  page.on("pageerror", (e) => unexpected.push(e.message));
  await page.context().route(/^https?:/, async (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (
      url.origin !== site ||
      req.method() !== "GET" ||
      req.postDataBuffer() ||
      url.search ||
      !/^\/(?:api\/status|assets\/[\w.-]+|ocr\/[\w.-]+)?$/.test(url.pathname)
    ) {
      unexpected.push(
        "Unexpected request: " + req.method() + " " + url.pathname,
      );
      return route.abort();
    }
    assets.add(url.pathname);
    const response = await route.fetch({
      url: origin + url.pathname,
      maxRedirects: 0,
    });
    await route.fulfill({ response });
  });
  await page.goto(site);
  await page.locator(".tabs button").last().click();
  return { page, assets };
}
test("hosted HTTPS simulation keeps PDFs, images, OCR and checklist edits in the browser", async (t) => {
  const { page, assets } = await open(t, "https://formsaathi.test");
  const input = page.locator("input[type=file]");
  await input.setInputFiles("samples/audit/mixed-page.pdf");
  await page.locator(".preview canvas[aria-busy=false]").waitFor();
  await page.locator(".checklist").waitFor();
  assert.equal(await page.locator(".field").count(), 5);
  assert.equal(
    await page.getByRole("textbox", { name: "Full Name" }).inputValue(),
    "Mira Example",
  );
  assert.equal(await page.locator(".ocr .invalid").count(), 1);
  await page
    .getByRole("textbox", { name: "Email" })
    .fill("private@example.org");
  assert.equal(await page.locator(".ocr .completed").count(), 5);
  const download = page.waitForEvent("download");
  await page.locator(".checklist button.primary").click();
  const report = await readFile(await (await download).path(), "utf8");
  assert.match(report, /Completed · 5/);
  assert.doesNotMatch(report, /Mira Example|private@example/);
  for (const name of ["scan.png", "scan.jpg"]) {
    const previous = await page.locator("#extracted").elementHandle();
    await input.setInputFiles("samples/audit/" + name);
    await page.waitForFunction((el) => !el.isConnected, previous);
    await page.locator(".preview img[aria-busy=false]").waitFor();
    await page.locator(".checklist").waitFor();
    assert.equal(await page.locator(".field").count(), 3);
    assert.equal(
      await page.getByRole("textbox", { name: "Email" }).inputValue(),
      "broken",
    );
  }
  assert.ok(assets.has("/ocr/worker.min.js"));
  assert.ok(assets.has("/ocr/eng.traineddata.gz"));
  assert.ok(!assets.has("/api/status"));
});
test("hosted loopback preview applies file limits, preserves PDF fields and rejects unsafe replacements", async (t) => {
  const { page, assets } = await open(t, origin);
  const input = page.locator("input[type=file]");
  const pdf = await PDFDocument.create();
  const sheet = pdf.addPage([600, 400]);
  const email = pdf.getForm().createTextField("Email");
  email.setText("private@example.org");
  email.addToPage(sheet, { x: 20, y: 300, width: 300, height: 30 });
  const secret = pdf.getForm().createTextField("Full Name");
  secret.enablePassword();
  secret.setText("PrivatePassword");
  secret.addToPage(sheet, { x: 20, y: 160, width: 300, height: 30 });
  const asPdf = (buffer) => ({
    name: "private.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(buffer),
  });
  await input.setInputFiles(asPdf(await pdf.save()));
  await page.locator(".checklist").waitFor();
  assert.ok(assets.has("/api/status"));
  assert.equal(
    await page.getByRole("textbox", { name: /email/i }).inputValue(),
    "private@example.org",
  );
  assert.doesNotMatch(
    await page.locator("#extracted").inputValue(),
    /PrivatePassword/,
  );
  const preview = page.locator(".preview canvas[aria-busy=false]");
  await preview.waitFor();
  const visible = await preview.evaluate((canvas) => {
    const ctx = canvas.getContext("2d"),
      scale = canvas.width / 600;
    return [300, 160].map((y) =>
      ctx
        .getImageData(
          20 * scale,
          (400 - y - 30) * scale,
          300 * scale,
          30 * scale,
        )
        .data.some((component) => component < 128),
    );
  });
  assert.deepEqual(visible, [true, false]);
  await page.evaluate(() => {
    window.bitmapAttempts = 0;
    const decode = window.createImageBitmap;
    window.createImageBitmap = (...args) => {
      window.bitmapAttempts++;
      return decode(...args);
    };
  });
  const hugePng = await readFile("samples/audit/scan.png");
  hugePng.writeUInt32BE(6000, 16);
  hugePng.writeUInt32BE(4001, 20);
  const animatedPng = await readFile("samples/audit/scan.png");
  animatedPng.write("acTL", animatedPng.indexOf("IDAT"));
  const hugeJpeg = await readFile("samples/audit/scan.jpg");
  const frame = hugeJpeg.indexOf(Buffer.from([0xff, 0xc0]));
  assert.ok(frame > 1);
  hugeJpeg.writeUInt16BE(6000, frame + 5);
  hugeJpeg.writeUInt16BE(4001, frame + 7);
  for (let i = 0; i < 50; i++) pdf.addPage();
  for (const [bad, warning] of [
    [asPdf(await pdf.save()), en.fail],
    [asPdf(Buffer.alloc(10485761)), en.large],
    [asPdf("broken"), en.fail],
    [{ name: "large.png", mimeType: "image/png", buffer: hugePng }, en.fail],
    [{ name: "large.jpg", mimeType: "image/jpeg", buffer: hugeJpeg }, en.fail],
    [
      { name: "animated.png", mimeType: "image/png", buffer: animatedPng },
      en.fail,
    ],
    [
      {
        name: "photo.jpg",
        mimeType: "image/jpeg",
        buffer: await readFile("samples/audit/scan.png"),
      },
      en.fail,
    ],
  ]) {
    await input.setInputFiles(bad);
    await page.waitForFunction(
      () => !document.querySelector(".top button").disabled,
    );
    await page.getByText(warning, { exact: true }).waitFor();
    assert.equal(
      await page.getByRole("textbox", { name: /email/i }).inputValue(),
      "private@example.org",
    );
  }
  assert.equal(await page.evaluate(() => window.bitmapAttempts), 0);
});
