import test, { before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { once } from "node:events";
import { chromium } from "playwright-core";
import { PDFDocument } from "pdf-lib";
import { createApp } from "./server.js";
import { pdfBuffer } from "./audit-fixtures.js";
import { languages } from "./client/lang.js";

const en = languages[0];
let server, origin, browser, page, errors, posts;
before(async () => {
  server = createApp().listen(0, "127.0.0.1");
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
beforeEach(async () => {
  errors = [];
  posts = [];
  page = await browser.newPage();
  page.setDefaultTimeout(18000);
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (
      msg.type() === "error" ||
      /Example|REG-42|clinic@example|Gate A/.test(msg.text())
    )
      errors.push(msg.text());
  });
  await page.route(/^https?:/, (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.origin !== origin) {
      errors.push("Unexpected outbound request");
      return route.abort();
    }
    if (req.method() === "POST") posts.push(url.pathname + url.search);
    return route.continue();
  });
  await page.goto(origin);
  await page.locator(".tabs button").last().click();
});
afterEach(async () => {
  try {
    assert.deepEqual(
      await page.evaluate(() => [
        localStorage.length,
        sessionStorage.length,
        document.cookie,
      ]),
      [0, 0, ""],
    );
    for (const path of posts)
      assert.equal(path, "/api/review?local=1&mode=filled");
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
});
async function openFile(file) {
  const prior = await page.locator("#extracted").elementHandles();
  await page.setInputFiles(
    "input[type=file]",
    typeof file === "string" ? "samples/audit/" + file : file,
  );
  if (prior.length) await prior[0].waitForElementState("hidden");
  await page.locator("#extracted").waitFor({ state: "attached" });
  assert.equal(await page.locator(".ocr [role=alert]").count(), 0);
  const preview = page.locator(".preview :is(canvas,img)[aria-busy=false]");
  await preview.waitFor();
  assert.ok(
    await preview.evaluate((el) =>
      el.tagName === "IMG"
        ? el.naturalWidth > 0
        : el.width > 0 && el.height > 0,
    ),
  );
}
const pdf = (buffer) => ({
  name: "document.pdf",
  mimeType: "application/pdf",
  buffer,
});
async function checkReport(expected, docs = 0) {
  const labels = await page.locator(".ocr .field .row label").allTextContents();
  const links = await page.locator(".checklist a").allTextContents();
  assert.deepEqual(links.sort(), labels.sort());
  const groups = [
    en.completed,
    en.missing,
    en.invalid,
    en.needsReview,
    en.optional,
  ];
  const badges = await page.locator(".ocr .field .row span").allTextContents();
  assert.deepEqual(
    groups.map((g) => badges.filter((s) => s === g).length),
    expected,
    await page.locator("#extracted").inputValue(),
  );
  assert.equal(
    badges.length,
    expected.reduce((a, b) => a + b, 0),
  );
  const totals = await page.locator(".totals strong").allTextContents();
  assert.deepEqual(
    totals,
    groups.slice(0, 4).map((g, i) => g + " · " + expected[i]),
  );
  const counts = [
    en.applicable + " · " + (labels.length - expected[4]),
    en.optionalBlank + " · " + expected[4],
    en.documents + " · " + docs,
  ];
  assert.equal(
    await page.locator(".counts").textContent(),
    counts.join("  /  "),
  );
  const dl = page.waitForEvent("download");
  await page.locator(".checklist button.primary").click();
  const report = await readFile(await (await dl).path(), "utf8");
  const lines = report.split(/\r?\n/);
  assert.ok(lines.includes(en.manual));
  for (const title of [
    ...counts,
    ...totals,
    ...(await page.locator(".checklist h3").allTextContents()),
  ])
    assert.ok(lines.includes(title), title);
  const entries = await page.locator(".checklist li").allTextContents();
  assert.equal(entries.length, labels.length + docs);
  assert.deepEqual(
    lines.filter((line) => line.startsWith("- ")),
    entries.map((e) => "- " + e),
  );
  // The fixed email-format hint itself contains name@example.org.
  assert.doesNotMatch(
    report.replaceAll(en.mail, ""),
    /Mira Example|REG-42|@example\.org|7687687|0241|Sana Example|sample@\.org|London|broken/,
  );
  return report;
}

// Expected status counts are independent of the production validator.
// Completed, missing, invalid, review, optional blank, then attachment count.
for (const [name, expected, docs] of [
  ["admission", [0, 0, 0, 10, 0], 2],
  ["scholarship", [4, 1, 0, 2, 1], 2],
  ["job", [7, 0, 0, 0, 0]],
  ["internship", [4, 0, 1, 0, 1]],
  ["government", [0, 1, 4, 4, 0], 1],
  ["bank", [6, 0, 0, 0, 1]],
  ["registration", [6, 0, 0, 0, 1]],
  ["healthcare", [5, 0, 0, 0, 1]],
]) {
  test(name + " PDF, guide, counts and downloaded entries", async () => {
    await openFile(name + ".pdf");
    await checkReport(expected, docs);
    if (name === "scholarship") {
      await page.getByRole("button", { name: "Next page" }).click();
      await page.getByText("2 / 2").waitFor();
      await page
        .getByRole("textbox", { name: /Email Address/ })
        .fill("fixed@example.org");
      await checkReport([5, 0, 0, 2, 1], 2);
    }
    if (name === "bank")
      assert.equal(await page.locator(".choice").inputValue(), "Savings");
    if (name === "registration") {
      assert.equal(
        await page
          .getByRole("textbox", { name: /Registration number/i })
          .inputValue(),
        "REG-42",
      );
      assert.equal(await page.locator(".choice").inputValue(), "East");
      const route = page.getByRole("textbox", { name: /Route description/ });
      for (const v of ["A -> B", "Pass is required", "*", "Gate A -> Lobby"]) {
        await route.fill(v);
        assert.equal(await route.inputValue(), v);
        assert.equal(await page.locator(".ocr .field").count(), 7);
      }
      await page.locator(".journey button").last().click();
      await page.locator(".journey button").nth(1).click();
      assert.equal(await route.inputValue(), "Gate A -> Lobby");
      await checkReport(expected);
    }
    if (name === "healthcare") {
      const time = page.getByRole("textbox", { name: /Appointment Time/ });
      assert.equal(await time.inputValue(), "14:30");
      await time.fill("28:90");
      assert.match(await checkReport([4, 0, 1, 0, 1]), /23:59/);
      await time.fill("00:00");
      await checkReport(expected);
    }
  });
}
for (const name of ["scan.png", "scan.jpg", "scan.pdf"]) {
  test(name + " uses local OCR and populates values", async () => {
    await openFile(name);
    const text = await page.locator("#extracted").inputValue();
    assert.deepEqual(
      await page
        .locator(".field input[id]")
        .evaluateAll((els) => els.map((e) => e.value)),
      ["Mira Example", "London", "broken"],
      text,
    );
    await checkReport([2, 0, 1, 0, 0]);
  });
}
test("study notes do not generate invented fields or a download", async () => {
  await openFile("notes.pdf");
  assert.match(
    await page.locator("#extracted").inputValue(),
    /Email protocols/,
  );
  assert.equal(
    await page.locator(".ocr [role=status]").textContent(),
    en.unidentified,
  );
  assert.equal(await page.locator(".ocr .field,.checklist").count(), 0);
});
test("degraded sideways scan produces a recovery message without confident guesses", async () => {
  await openFile("rotated.jpg");
  assert.equal(await page.locator(".ocr .completed").count(), 0);
  assert.ok((await page.locator(".ocr [role=status]").count()) > 0);
});
test("empty PDF page has a helpful message and editable transcript", async () => {
  await openFile(pdf(await pdfBuffer([[]])));
  assert.equal(await page.locator("#extracted").inputValue(), "");
  assert.equal(
    await page.locator(".ocr [role=status]").textContent(),
    en.noText,
  );
  assert.equal(await page.locator(".checklist").count(), 0);
});
test("empty, unsupported and oversized files are rejected before posting", async () => {
  for (const [file, msg] of [
    [pdf(Buffer.alloc(0)), en.fail],
    [
      {
        name: "notes.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("hello"),
      },
      en.unsupported,
    ],
    [pdf(Buffer.alloc(10485761)), en.large],
  ]) {
    await page.setInputFiles("input[type=file]", file);
    assert.equal(await page.locator(".upload [role=alert]").textContent(), msg);
  }
  assert.equal(posts.length, 0);
});
test("loading state, replacement, start over and privacy", async () => {
  let proceed;
  const paused = new Promise((resolve) => {
    proceed = resolve;
  });
  await page.route(
    "**/api/review?*",
    async (route) => {
      await paused;
      await route.fallback();
    },
    { times: 1 },
  );
  await page.setInputFiles(
    "input[type=file]",
    "samples/audit/registration.pdf",
  );
  try {
    assert.equal(
      await page.locator(".drop [role=status]").textContent(),
      en.wait,
    );
    assert.ok(await page.locator(".drop button").isDisabled());
  } finally {
    proceed();
  }
  await page.locator(".checklist").waitFor();
  await page
    .getByRole("textbox", { name: /Badge caption/ })
    .fill("Confidential test value");
  await openFile("job.pdf");
  const report = await checkReport([7, 0, 0, 0, 0]);
  assert.doesNotMatch(
    report + (await page.locator("#extracted").inputValue()),
    /Badge caption|Confidential test value|REG-42/,
  );
  await page.locator(".top button").first().click();
  await page.locator(".upload").waitFor();
  assert.equal(await page.locator(".checklist,.preview,#extracted").count(), 0);
});
test("markup in native text and supporting documents stays inert", async () => {
  const tag = "<img src=x onerror=alert(1)>";
  await openFile(
    pdf(
      await pdfBuffer([
        [
          "Registration form",
          "Full Name: " + tag,
          "Supporting documents: Photo " + tag,
        ],
      ]),
    ),
  );
  assert.equal(await page.locator(".field input[id]").inputValue(), tag);
  assert.ok((await page.locator(".checklist").innerText()).includes(tag));
  assert.equal(
    await page.locator(".ocr img,.ocr script,.ocr [onerror]").count(),
    0,
  );
});
test("selectable dates do not hide the scanned fields on the same page", async () => {
  await openFile("mixed-page.pdf");
  const entries = await page
    .locator(".ocr .field")
    .evaluateAll((fields) =>
      fields.map((el) => [
        el.querySelector("label").textContent,
        el.querySelector("input[id]").value,
      ]),
    );
  assert.deepEqual(
    entries.sort(),
    [
      ["Full Name", "Mira Example"],
      ["City", "London"],
      ["Email", "broken"],
      ["Date of Birth", "29/02/2000"],
      ["Date", "01/01/2024"],
    ].sort(),
    await page.locator("#extracted").inputValue(),
  );
  await checkReport([4, 0, 1, 0, 0]);
});
test("overprinted PDF text is not counted twice, distinct rows are preserved", async () => {
  const doc = await PDFDocument.create(),
    sheet = doc.addPage();
  for (const y of [750, 750, 680])
    sheet.drawText("Full Name: Mira Example", { x: 20, y, size: 16 });
  await openFile(pdf(Buffer.from(await doc.save())));
  assert.deepEqual(
    await page
      .locator(".field input[id]")
      .evaluateAll((els) => els.map((e) => e.value)),
    ["Mira Example", "Mira Example"],
    await page.locator("#extracted").inputValue(),
  );
  await checkReport([2, 0, 0, 0, 0]);
});
