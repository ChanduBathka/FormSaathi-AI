import { chromium } from "playwright-core";
import { once } from "node:events";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import { createApp } from "./server.js";
import sharp from "sharp";
import { readFile } from "node:fs/promises";
const server = createApp().listen(0, "127.0.0.1");
await once(server, "listening");
let browser;
try {
  browser = await chromium.launch({
    channel: "msedge",
    headless: true,
    args: ["--disable-background-networking"],
  });
  const page = await browser.newPage();
  page.setDefaultTimeout(30000);
  const errors = [];
  await page.route(/^https?:\/\//, (route) => {
    if (new URL(route.request().url()).hostname === "127.0.0.1")
      return route.continue();
    errors.push("External request blocked");
    return route.abort();
  });
  const writes = [];
  page.on("request", (r) => {
    if (r.method() === "POST") writes.push(r.url());
  });
  page.on("console", (m) => {
    if (
      m.type() === "error" &&
      !/^Failed to load resource:.*\b(422|503)\b/.test(m.text())
    )
      errors.push(m.text());
    if (/Mira Example|North Wing|9000000000|mira@example/i.test(m.text()))
      errors.push("Fixture logged");
  });
  page.on("pageerror", (e) => {
    console.log(e);
    errors.push(e.message);
  });
  await page.goto("http://127.0.0.1:" + server.address().port);
  for (const width of [1280, 768, 320, 375]) {
    await page.setViewportSize({ width, height: 850 });
    for (const lang of ["1", "2", "0"]) {
      await page.selectOption("select", lang);
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
  }
  const importer = page.locator(".manual-import");
  await page.locator(".lang select").focus();
  await page.keyboard.press("Tab");
  assert.ok(
    await page.evaluate(() => {
      const el = document.activeElement;
      const style = getComputedStyle(el);
      return (
        el.matches("button:focus-visible") &&
        style.outlineStyle !== "none" &&
        parseFloat(style.outlineWidth) > 0
      );
    }),
  );
  assert.equal(await importer.count(), 0);
  await page.locator(".help").click();
  assert.doesNotMatch(
    await page.locator("body").innerText(),
    /Patram|Developer|OCR|API/i,
  );
  await page.keyboard.press("Escape");
  await page.locator(".help").click();
  await page.locator("dialog[open] button").click();
  assert.equal(await page.locator("dialog[open]").count(), 0);
  await page.goto(page.url() + "?mode=developer");
  const paste = importer.locator("#response");
  assert.ok(await importer.locator(".import-actions .primary").isDisabled());
  await paste.fill(
    "Completed: Full name\nMissing: Signature\nInvalid: PIN\nUncertain: DOB",
  );
  await importer.locator(".import-actions .primary").click();
  assert.equal(await importer.locator("li").count(), 4);
  assert.match(
    await importer.locator(".result strong").innerText(),
    /Manually imported.*Unverified/,
  );
  const imported = page.waitForEvent("download");
  await importer.locator(".result button.primary").click();
  assert.equal(
    (await imported).suggestedFilename(),
    "FormSaathi-Patram-manual.txt",
  );
  await paste.fill("<script>not executable</script>");
  assert.equal(await importer.locator(".result").count(), 0);
  await importer.locator(".import-actions .primary").click();
  await importer.locator("details[open] pre").waitFor();
  assert.equal(
    await importer.locator("pre").innerText(),
    "<script>not executable</script>",
  );
  await importer.locator(".import-actions button").last().click();
  assert.equal(await paste.inputValue(), "");
  assert.equal(await importer.locator(".result").count(), 0);
  await page.goto(page.url().split("?")[0]);
  await page.locator(".tabs button").last().click();
  await page.locator(".foot button").click();
  assert.match(
    await page.locator(".sample-label").innerText(),
    /Fictional data/i,
  );
  assert.equal(await importer.count(), 0);
  await page.getByText("Missing required fields", { exact: true }).waitFor();
  for (const field of await page.locator(".field input[id]").all()) {
    assert.ok(
      await field.evaluate(
        (el) =>
          el.labels.length === 1 &&
          el.getAttribute("aria-required") === "true" &&
          el
            .getAttribute("aria-describedby")
            .split(" ")
            .every((id) => document.getElementById(id)?.textContent.trim()),
      ),
    );
  }
  const download = page.waitForEvent("download");
  await page.locator(".result button.primary").click();
  assert.equal((await download).suggestedFilename(), "FormSaathi-demo.txt");
  await page.evaluate(() => {
    for (const key of [
      "SpeechRecognition",
      "webkitSpeechRecognition",
      "speechSynthesis",
    ])
      Object.defineProperty(window, key, {
        value: undefined,
        configurable: true,
        writable: true,
      });
  });
  const mic = page.locator(".field .voice > button").first();
  const draft = page.locator(".dictation input");
  const original = await page.locator("#item-0").inputValue();
  await mic.click();
  await page.getByText(/Voice input is unavailable/).waitFor();
  await draft.fill("Discard this");
  await page.keyboard.press("Escape");
  await mic.click();
  await draft.fill("Typed Example");
  await page.getByRole("button", { name: "Use this text" }).click();
  assert.equal(await page.locator("#item-0").inputValue(), "Typed Example");
  await page.locator("#item-0").fill(original);
  await page.locator(".field .voice > button").nth(1).click();
  await page.getByText(/No matching browser voice/).waitFor();
  assert.equal(await page.locator("#item-0").inputValue(), original);
  await page.evaluate(() => {
    window.webkitSpeechRecognition = class {
      start() {
        window.testMic = this;
      }
      stop() {
        this.onend();
      }
      abort() {
        this.aborted = true;
      }
    };
    window.SpeechSynthesisUtterance = class {
      constructor(text) {
        this.text = text;
      }
    };
    window.speechSynthesis = {
      getVoices: () =>
        ["en", "hi", "te"].map((code) => ({
          lang: code + "-IN",
          localService: true,
        })),
      speak(msg) {
        window.spoken = msg;
      },
      cancel() {
        window.spoken = null;
      },
    };
  });
  for (const [index, locale] of [
    ["1", "hi-IN"],
    ["2", "te-IN"],
    ["0", "en-IN"],
  ]) {
    await page.selectOption(".lang select", index);
    assert.equal(
      await page.locator("html").getAttribute("lang"),
      locale.split("-")[0],
    );
    const speaker = page.locator(".field .voice > button").nth(1);
    await speaker.click();
    assert.equal(await page.evaluate(() => window.spoken.lang), locale);
    assert.ok(await page.evaluate(() => window.spoken.text.length > 0));
    assert.ok(
      (await page.evaluate(() => window.spoken.text)).includes(
        await page
          .locator(".field")
          .first()
          .locator("small")
          .last()
          .innerText(),
      ),
    );
    await speaker.click();
    await mic.click();
    await page.locator(".dictation > button").click();
    assert.equal(await page.evaluate(() => window.testMic.lang), locale);
    await page.evaluate(() => window.testMic.onerror({ error: "not-allowed" }));
    if (index === "0")
      await page.getByText(/Microphone access is blocked/).waitFor();
    await page.keyboard.press("Escape");
  }
  await mic.click();
  await page.locator(".dictation > button").click();
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await page
    .locator(".dictation")
    .getByRole("button", { name: "Close" })
    .click();
  await mic.click();
  await page.locator(".dictation > button").click();
  await page.evaluate(() =>
    window.testMic.onresult({ results: [[{ transcript: "Mira Exampel" }]] }),
  );
  await page.waitForFunction(
    () => document.querySelector(".dictation input")?.value === "Mira Exampel",
  );
  assert.equal(await draft.inputValue(), "Mira Exampel");
  assert.equal(await page.locator("#item-0").inputValue(), original);
  await draft.fill("Mira Example");
  await page.getByRole("button", { name: "Use this text" }).click();
  assert.equal(await page.locator("#item-0").inputValue(), "Mira Example");
  assert.deepEqual(writes, []);
  await page.locator("#item-0").fill("A");
  assert.match(await page.locator(".totals").innerText(), /Needs review · 1/);
  await page.evaluate(() => {
    URL.createObjectURL = () => {
      throw new Error("blocked");
    };
  });
  await page.locator(".result button.primary").click();
  await page.locator(".result [role=alert]").waitFor();
  assert.match(
    await page.locator(".copy textarea").inputValue(),
    /Needs review · 1/,
  );
  await page.reload();
  await page.locator(".upload").waitFor();
  assert.equal(await page.locator(".checklist").count(), 0);
  const browse = page.waitForEvent("filechooser");
  await page.locator(".drop button").click();
  await (
    await browse
  ).setFiles({
    name: "wrong.txt",
    mimeType: "image/png",
    buffer: await sharp({
      create: { width: 20, height: 20, channels: 3, background: "white" },
    })
      .png()
      .toBuffer(),
  });
  await page.getByText("Choose a PDF, JPG or PNG file.").waitFor();
  await page.setInputFiles("input[type=file]", {
    name: "demo.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("test"),
  });
  await page.locator(".upload [role=alert]").waitFor();
  await page.locator(".tabs button").last().click();
  const pdf = await PDFDocument.create();
  const sheet = pdf.addPage();
  sheet.drawText("Java flowchart: Start -> Compile -> Run -> End");
  await page.setInputFiles("input[type=file]", {
    name: "sample.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdf.save()),
  });
  await page.waitForFunction(
    () => document.querySelector("canvas")?.height === 1600,
  );
  async function assertUnsupported() {
    await page
      .getByText(/couldn’t match the text|couldn’t read any text/)
      .first()
      .waitFor();
    assert.equal(
      await page.locator(".field,.result,.grid button.primary,article").count(),
      0,
    );
  }
  await assertUnsupported();
  await page.locator(".top button").first().click();
  await page.locator(".tabs button").first().click();
  await page.locator(".foot button").click();
  await page.locator(".grid button.primary").click();
  await page.locator(".checklist").waitFor();
  await page.locator(".top button").first().click();
  await page.setInputFiles("input[type=file]", {
    name: "admission-form.png",
    mimeType: "image/png",
    buffer: await sharp({
      create: { width: 50, height: 50, channels: 3, background: "white" },
    })
      .png()
      .toBuffer(),
  });
  await assertUnsupported();
  await page.locator(".top button").first().click();
  const formPdf = await PDFDocument.create();
  const field = formPdf.getForm().createTextField("Full Name");
  field.addToPage(formPdf.addPage());
  await page.setInputFiles("input[type=file]", {
    name: "one.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await formPdf.save()),
  });
  await page.locator(".field").waitFor();
  await page.locator(".grid button.primary").click();
  await page.locator(".checklist").waitFor();
  await page.locator(".journey button").last().click();
  await page.locator(".checklist:focus").waitFor();
  await page.locator(".journey button").nth(1).click();
  await page.locator(".grid > section:nth-child(2):focus").waitFor();
  assert.deepEqual(await page.locator(".totals strong").allTextContents(), [
    "Completed · 0",
    "To fill · 0",
    "Invalid · 0",
    "Needs review · 1",
  ]);
  const png = Buffer.from(
    await page.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 1200;
      c.height = 420;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.font = "48px Arial";
      ctx.fillStyle = "black";
      ctx.fillText("Full Name: Mira Example", 50, 100);
      ctx.fillText("City: London", 50, 200);
      ctx.fillText("Email: broken", 50, 300);
      return c.toDataURL().split(",")[1];
    }),
    "base64",
  );
  const scan = await PDFDocument.create();
  const embedded = await scan.embedPng(png);
  scan.addPage([600, 210]).drawImage(embedded, { width: 600, height: 210 });
  for (const [name, mimeType, buffer] of [
    ["scan.png", "image/png", png],
    ["scan.jpg", "image/jpeg", await sharp(png).jpeg().toBuffer()],
    ["scan.pdf", "application/pdf", Buffer.from(await scan.save())],
  ]) {
    await page.locator(".top button").first().click();
    await page.setInputFiles("input[type=file]", { name, mimeType, buffer });
    const extracted = page.locator("#extracted");
    await page.locator(".transcript summary").click();
    await extracted.waitFor();
    assert.equal(await page.locator(".ocr [role=alert]").count(), 0);
    assert.match(await extracted.inputValue(), /Mira Example/);
    assert.equal(await page.locator(".ocr .field").count(), 3);
    await extracted.fill("Full Name: Test Person\nEmail: wrong\nCity:");
    assert.equal(await page.locator(".ocr .completed").count(), 1);
    assert.equal(await page.locator(".ocr .invalid").count(), 1);
    assert.equal(await page.locator(".ocr .uncertain").count(), 1);
    console.log(name, "OCR passed");
  }
  await page.locator(".top button").first().click();
  // Force a low confidence score on one real worker result, without changing the text.
  await page.evaluate(() => {
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      constructor(...args) {
        super(...args);
        this.addEventListener("message", (event) => {
          const line =
            event.data?.data?.blocks?.[0]?.paragraphs?.[0]?.lines?.[0];
          if (line) line.confidence = 20;
        });
      }
    };
    window.restoreWorker = () => {
      window.Worker = NativeWorker;
    };
  });
  await page.setInputFiles("input[type=file]", {
    name: "uncertain.png",
    mimeType: "image/png",
    buffer: png,
  });
  const firstField = page.locator(".ocr .field").first();
  await firstField.locator(".confirm-entry").waitFor({ timeout: 10000 });
  assert.ok(await firstField.locator(".uncertain").isVisible());
  await firstField.locator(".confirm-entry").click();
  await firstField.locator(".completed").waitFor();
  await page.evaluate(() => window.restoreWorker());
  await page.locator(".top button").first().click();
  const mixed = await PDFDocument.create();
  mixed
    .addPage()
    .drawText(
      "Travel request form\nTrip purpose: Conference\nDestination city: Pune",
      { x: 40, y: 700, size: 20, lineHeight: 50 },
    );
  mixed
    .addPage([600, 210])
    .drawImage(await mixed.embedPng(png), { width: 600, height: 210 });
  await page.setInputFiles("input[type=file]", {
    name: "mixed.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await mixed.save()),
  });
  await page.locator(".ocr .field").nth(4).waitFor();
  const mixedText = await page.locator("#extracted").inputValue();
  assert.match(mixedText, /Trip purpose: Conference/);
  assert.match(mixedText, /Mira Example/);
  const permit = await PDFDocument.create();
  permit
    .addPage()
    .drawText(
      "Visitor permit form\nAccess zone: North Wing\nTransport type (Rail / Bus): Bus",
      { x: 45, y: 720, size: 20, lineHeight: 50 },
    );
  const replace = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Replace file" }).click();
  await (
    await replace
  ).setFiles({
    name: "permit.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await permit.save()),
  });
  // Both documents have completed fields. Wait for the replacement itself.
  await page.getByRole("textbox", { name: "Access zone" }).waitFor();
  await page.locator(".ocr .completed").nth(1).waitFor();
  await page.getByText("Local form check", { exact: true }).first().waitFor();
  assert.doesNotMatch(
    await page.locator("#extracted").inputValue(),
    /Mira Example|Trip purpose/,
  );
  assert.equal(await page.locator(".ocr .field").count(), 2);
  await page.locator(".transcript summary").click();
  await page.locator("#extracted").fill("Access zone ___");
  await page.locator(".ocr input").pressSequentially("North Wing");
  assert.equal(await page.locator(".ocr input").inputValue(), "North Wing");
  await page.locator(".top button").first().click();
  // A scan with only the two dates punctuated used to return two fields.
  const admissionLabels = [
    "Full Name",
    "Date of Birth",
    "Gender",
    "Mobile Number",
    "Email Address",
    "Address",
    "Course",
    "Admission Type",
    "Date",
    "Signature",
  ];
  const admissionScan = await page.evaluate((labels) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1250;
    canvas.height = 1640;
    const context = canvas.getContext("2d");
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "black";
    context.font = "46px Arial";
    const lines = [
      "College Admission Form",
      ...labels.slice(0, 8),
      "Supporting Documents",
      "Birth Certificate",
      "Passport Photo",
      ...labels.slice(8),
    ];
    lines.forEach((label, i) =>
      context.fillText(
        label + (label.includes("Date") ? ":" : ""),
        60,
        85 + i * 110,
      ),
    );
    return canvas.toDataURL().split(",")[1];
  }, admissionLabels);
  await page.setInputFiles("input[type=file]", {
    name: "admission-scan.png",
    mimeType: "image/png",
    buffer: Buffer.from(admissionScan, "base64"),
  });
  await page.locator("#extracted").waitFor({ state: "attached" });
  assert.deepEqual(
    await page.locator(".ocr .field .row label").allTextContents(),
    admissionLabels,
    await page.locator("#extracted").inputValue(),
  );
  await page.locator(".ocr button.primary").click();
  assert.match(
    await page.locator(".counts").innerText(),
    /Applicable fields · 10.*Supporting documents · 2/,
  );
  assert.equal(await page.locator(".checklist a").count(), 10);
  await page.locator("#item-3").fill("7687687");
  assert.match(await page.locator(".totals").innerText(), /Invalid · 1/);
  await page.locator("#item-3").fill("9876543210");
  await page.locator("#item-7").fill("Regular");
  assert.equal(await page.locator("#item-3").inputValue(), "9876543210");
  assert.equal(await page.locator(".checklist a").count(), 10);
  assert.match(await page.locator(".totals").innerText(), /Completed · 2/);
  const scanDownload = page.waitForEvent("download");
  await page.locator(".checklist button.primary").click();
  const scanReport = await readFile(await (await scanDownload).path(), "utf8");
  for (const label of admissionLabels)
    assert.ok(scanReport.includes("- " + label), label);
  assert.doesNotMatch(scanReport, /9876543210/);
  console.log(
    "Admission PNG, 10 fields, 2 documents, edits and download passed",
  );
  await page.locator(".top button").first().click();
  const table = await PDFDocument.create();
  const tablePage = table.addPage();
  for (const [text, x, y] of [
    ["Library Registration Form", 40, 740],
    ["Full Name", 40, 665],
    ["Email Address", 300, 665],
    ["Mira Example", 40, 630],
    ["mira@example.org", 300, 630],
    ["City", 40, 550],
    ["Pune", 40, 515],
  ])
    tablePage.drawText(text, { x, y, size: 16 });
  await page.setInputFiles("input[type=file]", {
    name: "table.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await table.save()),
  });
  await page.locator("#extracted").waitFor({ state: "attached" });
  assert.deepEqual(
    await page
      .locator(".ocr .field input")
      .evaluateAll((nodes) => nodes.map((node) => node.value)),
    ["Mira Example", "mira@example.org", "Pune"],
    await page.locator("#extracted").inputValue(),
  );
  await page.locator(".top button").first().click();
  const admission = await PDFDocument.create();
  const form = admission.addPage();
  form.drawText(
    "College Admission Form\nFull Name *\nDate of Birth *\nCourse Applied For *\nEmail Address *",
    { x: 45, y: 745, size: 22, lineHeight: 54 },
  );
  await page.setInputFiles("input[type=file]", {
    name: "admission.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await admission.save()),
  });
  await page.locator("#extracted").waitFor({ state: "attached" });
  const raw = await page.locator("#extracted").inputValue();
  assert.equal(await page.locator(".ocr .field").count(), 4, raw);
  await page.evaluate(() => {
    window.SpeechRecognition = class {
      start() {
        this.onresult({ results: [[{ transcript: "Mira Example" }]] });
      }
    };
  });
  await mic.click();
  await page.locator(".dictation > button").click();
  await page.getByRole("button", { name: "Use this text" }).click();
  assert.equal(
    await page.locator(".ocr .field input").first().inputValue(),
    "Mira Example",
  );
  assert.equal(await page.locator(".ocr .completed").count(), 1);
  await page.locator(".ocr button.primary").click();
  assert.equal(await page.locator(".ocr .result li").count(), 4);
  await page.locator(".transcript summary").click();
  await page
    .locator("#extracted")
    .fill(
      "College Admission Form\nFull Name *: Mira Example\nMobile Number *:",
    );
  const mobileInput = page.getByRole("textbox", { name: /Mobile Number/ });
  const badge = page.locator(".ocr .field").nth(1).locator(".row span");
  for (const [number, status, section] of [
    ["", "Missing", "Missing required fields"],
    ["7687687", "Invalid", "Invalid"],
    ["12345", "Invalid", "Invalid"],
    ["9876543210", "Completed", "Completed"],
    ["7687687", "Invalid", "Invalid"],
    ["", "Missing", "Missing required fields"],
  ]) {
    await mobileInput.fill("");
    if (number) await mobileInput.pressSequentially(number);
    assert.equal(await badge.innerText(), status);
    assert.equal(
      await page
        .locator(".checklist section")
        .filter({ hasText: "Mobile Number" })
        .locator("h3")
        .innerText(),
      section,
    );
    assert.ok(
      await mobileInput.evaluate((input) => input === document.activeElement),
    );
  }
  await page
    .locator("#extracted")
    .fill(
      "Name: Mira Example\nEmail *:\nCity:\nPhone: ?\nSupporting documents:\n- Birth certificate\n- Passport photo",
    );
  assert.equal(await page.locator(".ocr .field").count(), 4);
  const filePromise = page.waitForEvent("download");
  await page.locator(".checklist button.primary").click();
  const fileText = await readFile(await (await filePromise).path(), "utf8");
  assert.doesNotMatch(fileText, /Mira Example/);
  for (const line of await page
    .locator(".checklist h3,.checklist strong,.checklist li")
    .allTextContents())
    assert.ok(fileText.includes(line), line);
  assert.match(fileText, /Missing required fields\r\n- Email \*/);
  assert.match(
    fileText,
    /Supporting documents\r\n- Birth certificate\r\n- Passport photo/,
  );
  await page
    .locator("#extracted")
    .fill(
      "Full name *: ra\nResidential address: sxc\nProgramme applying for: xz\nPrevious qualification: xzc\nYear of passing: 1223\nApplicant signature *: qa\nDate: zxzxcvx\nIndian mobile number: 2234\nEmail: sdfg@.org\nCourse (Arts / Science) *:",
    );
  assert.equal(await page.locator(".ocr .field .uncertain").count(), 6);
  assert.equal(await page.locator(".ocr .field .invalid").count(), 3);
  assert.equal(await page.locator(".ocr .field .missing").count(), 1);
  await page.locator(".ocr .choice").selectOption("Science");
  for (const [i, value] of [
    "Mira Example",
    "Test Street",
    "Computer Science",
    "SSC",
    "2024",
    "Acknowledged",
    "29/02/2024",
    "+91 90000 00000",
    "mira@example.org",
  ].entries()) {
    await page.locator("#item-" + i).fill(value);
  }
  assert.equal(await page.locator(".ocr .field .completed").count(), 9);
  assert.equal(await page.locator(".ocr .field .uncertain").count(), 1);
  assert.deepEqual(await page.locator(".totals strong").allTextContents(), [
    "Completed · 9",
    "Missing · 0",
    "Invalid · 0",
    "Needs review · 1",
  ]);
  const updatedDownload = page.waitForEvent("download");
  await page.locator(".checklist button.primary").click();
  const updated = await readFile(await (await updatedDownload).path(), "utf8");
  assert.match(updated, /Completed · 9/);
  assert.match(updated, /Needs review · 1/);
  assert.match(updated, /Applicant signature .*cannot verify/);
  const signing = page.getByRole("checkbox", {
    name: /original form is signed/,
  });
  await signing.focus();
  await page.keyboard.press("Space");
  assert.match(await page.locator(".totals").innerText(), /Completed · 10/);
  const signedDownload = page.waitForEvent("download");
  await page.locator(".checklist button.primary").click();
  const signedText = await readFile(
    await (await signedDownload).path(),
    "utf8",
  );
  assert.match(signedText, /Signing confirmed by you/);
  await page.locator("#item-2").fill("Science / Design");
  assert.equal(await page.locator("#item-2").inputValue(), "Science / Design");
  assert.doesNotMatch(
    await page.locator(".checklist").innerText(),
    /Science \/ Design/,
  );
  await page.locator("#item-5").fill("Changed note");
  assert.equal(await signing.isChecked(), false);
  assert.match(await page.locator(".totals").innerText(), /Needs review · 1/);
  assert.doesNotMatch(
    updated,
    /sdfg@|mira@example|Mira Example|Acknowledged|sxc/,
  );
  await page.locator(".journey button").last().click();
  await page.locator(".checklist:focus").waitFor();
  await page.locator("#extracted").fill("");
  assert.equal(await page.locator("#extracted").inputValue(), "");
  assert.equal(await page.locator(".checklist").count(), 0);
  assert.ok(await page.locator(".journey button").last().isDisabled());
  assert.equal(
    await page.locator(".journey li").nth(1).getAttribute("aria-current"),
    "step",
  );
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  assert.doesNotMatch(
    await page.locator("body").innerText(),
    /Patram|Developer|OCR|API/i,
  );
  await page.locator(".top button").first().click();
  await page.locator(".tabs button").last().click();
  await page.setInputFiles("input[type=file]", "samples/scholarship.pdf");
  await page.locator(".checklist").waitFor();
  await page.locator(".journey button").first().click();
  await page.locator(".preview:focus").waitFor();
  assert.equal(
    await page.locator(".ocr .field").count(),
    9,
    await page.locator("#extracted").inputValue(),
  );
  await page.getByRole("button", { name: "Next page" }).click();
  await page.getByText("2 / 2").waitFor();
  await page.getByRole("button", { name: "Previous page" }).click();
  await page.getByText("1 / 2").waitFor();
  assert.equal(await page.locator(".ocr .invalid").count(), 1);
  await page.getByRole("textbox", { name: /Date of Birth/ }).fill("29/02/2004");
  assert.equal(await page.locator(".ocr .invalid").count(), 0);
  await page.getByRole("textbox", { name: /Mobile Number/ }).fill("9000000000");
  await page.locator(".choice").selectOption("Arts");
  assert.match(await page.locator(".totals").innerText(), /Missing · 0/);
  for (const link of await page.locator(".checklist a").all()) {
    const target = await link.getAttribute("href");
    await link.click();
    assert.ok(
      await page
        .locator(target)
        .evaluate((el) => el === document.activeElement),
    );
  }
  assert.ok(
    await page.locator(".field input:focus,.field select:focus").count(),
  );
  for (const width of [1280, 768, 320, 375]) {
    await page.setViewportSize({ width, height: 880 });
    for (const language of ["1", "2", "0"]) {
      await page.selectOption(".lang select", language);
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
  }
  await page.locator(".journey button").last().click();
  await page.locator(".journey button").nth(1).click();
  await page.getByRole("button", { name: "Next page" }).click();
  await page.getByText("2 / 2").waitFor();
  assert.equal(await page.locator(".choice").inputValue(), "Arts");
  assert.equal(
    await page.getByRole("textbox", { name: /Mobile Number/ }).inputValue(),
    "9000000000",
  );
  const saved = page.waitForEvent("download");
  await page.locator(".result button.primary").click();
  const report = await readFile(await (await saved).path(), "utf8");
  for (const total of await page.locator(".totals strong").allTextContents())
    assert.ok(report.includes(total), total);
  assert.doesNotMatch(report, /9000000000|29\/02\/2004/);
  const picker = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Replace file" }).click();
  await (
    await picker
  ).setFiles({
    name: "bad.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("broken"),
  });
  await page.locator("[role=alert]").waitFor();
  assert.equal(
    await page.getByRole("textbox", { name: /Date of Birth/ }).inputValue(),
    "29/02/2004",
  );
  await page.evaluate(() => {
    window.createImageBitmap = async () => {
      throw new Error("test image failure");
    };
  });
  await page.setInputFiles("input[type=file]", {
    name: "ocr.png",
    mimeType: "image/png",
    buffer: png,
  });
  await page.locator(".ocr [role=alert]").waitFor();
  assert.equal(await page.locator(".field,.result").count(), 0);
  await page.locator(".top button").first().click();
  await page.route("**/api/review?*", (route) =>
    route.fulfill({ status: 503, body: "Unavailable" }),
  );
  await page.setInputFiles("input[type=file]", {
    name: "failed.png",
    mimeType: "image/png",
    buffer: png,
  });
  await page.locator("[role=alert]").waitFor();
  assert.match(
    await page.locator("[role=alert]").innerText(),
    /try again later/i,
  );
  assert.equal(await page.locator(".field,.result").count(), 0);
  assert.ok(
    writes.every((url) => new URL(url).searchParams.get("local") === "1"),
  );
  assert.deepEqual(
    await page.evaluate(() => [
      localStorage.length,
      sessionStorage.length,
      document.cookie,
    ]),
    [0, 0, ""],
  );
  assert.deepEqual(errors, []);
  console.log("Browser smoke passed");
} finally {
  await browser?.close();
  server.close();
}
