import assert from "node:assert/strict";
import { once } from "node:events";
import { chromium } from "playwright-core";
import { PDFDocument } from "pdf-lib";
import { createApp } from "./server.js";
import { languages } from "./client/lang.js";

// Installed before the app loads, so this test never opens a real microphone,
// contacts a speech service, or uses the machine's installed voices.
function installSpeechDoubles() {
  const state = (window.mockSpeech = {
    locales: ["en-IN", "hi-IN", "te-IN"],
    playing: null,
    history: [],
    events: [],
    session: null,
    active: false,
    submits: 0,
  });
  window.addEventListener("submit", (e) => {
    state.submits++;
    e.preventDefault();
  });
  class Recognition {
    start() {
      if (state.active || state.playing) throw Error("overlap");
      state.active = true;
      state.session = this;
      state.events.push("start");
    }
    stop() {
      state.active = false;
      state.events.push("stop");
      this.onend();
    }
    abort() {
      state.active = false;
      state.events.push("abort");
    }
    result(transcript) {
      this.onresult({ results: [[{ transcript }]] });
    }
  }
  const doubles = {
    SpeechRecognition: Recognition,
    webkitSpeechRecognition: undefined,
    SpeechSynthesisUtterance: class {
      constructor(text) {
        this.text = text;
      }
    },
    speechSynthesis: {
      getVoices: () =>
        state.locales.map((lang) => ({ lang, localService: true })),
      speak(message) {
        if (state.playing || state.active) state.events.push("overlap");
        state.events.push("speak");
        state.playing = message;
        state.history.push({ text: message.text, lang: message.lang });
      },
      cancel() {
        state.events.push("cancel");
        state.previous = state.playing;
        state.playing = null;
      },
    },
  };
  for (const [key, value] of Object.entries(doubles))
    Object.defineProperty(window, key, {
      value,
      configurable: true,
      writable: true,
    });
}
async function pdf(lines) {
  const doc = await PDFDocument.create();
  doc
    .addPage()
    .drawText(lines.join("\n"), { x: 50, y: 750, size: 16, lineHeight: 34 });
  return {
    name: "voice.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await doc.save()),
  };
}

const server = createApp().listen(0, "127.0.0.1");
await once(server, "listening");
let browser;
try {
  browser = await chromium.launch({
    channel: "msedge",
    headless: true,
    args: ["--disable-background-networking"],
  });
  const origin = "http://127.0.0.1:" + server.address().port;
  const page = await browser.newPage({
    viewport: { width: 360, height: 820 },
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(7000);
  const errors = [],
    posts = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route(/^https?:/, (route) => {
    const request = route.request();
    if (new URL(request.url()).origin !== origin) {
      errors.push("External request");
      return route.abort();
    }
    if (request.method() === "POST") posts.push(request.url());
    return route.continue();
  });
  await page.addInitScript(installSpeechDoubles);
  await page.goto(origin);
  await page.locator(".tabs button").last().click();
  await page.locator(".foot button").click();
  const field = (i) => page.locator(".field").nth(i);
  const input = (i) => page.locator("#item-" + i);
  const speaker = (i) =>
    field(i).getByRole("button", { name: /^Read field aloud/ });
  const mic = (i) => field(i).getByRole("button", { name: /^Voice input/ });
  const spoken = () => page.evaluate(() => window.mockSpeech.playing?.text);
  const end = () =>
    page.evaluate(() => {
      const s = window.mockSpeech;
      const message = s.playing;
      s.playing = null;
      message?.onend?.();
    });
  const play = async (i) => {
    await speaker(i).click();
    const text = await spoken();
    assert.ok(text);
    return text;
  };
  const modal = page.locator(".dictation");
  const draft = modal.locator("input");
  const start = modal.getByRole("button", { name: "Start microphone" });
  const apply = modal.getByRole("button", { name: "Use this text" });
  const escape = () => page.keyboard.press("Escape");
  const isActive = () => page.evaluate(() => window.mockSpeech.active);
  const { 0: en, 1: hi, 2: te } = languages;
  const mobileLayout = async () =>
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );

  // V21–23: listen, edit while playing, and check a dependent email field.
  await input(0).fill("Chandu");
  assert.match(await play(0), /Chandu.*Completed/);
  await input(0).fill("Mira Example");
  assert.equal(await spoken(), undefined);
  assert.match(await play(0), /Mira Example.*Completed/);
  await input(0).fill("M");
  assert.match(await play(0), /Needs review/);
  await end();
  await input(4).fill("mira@example.org");
  assert.match(await play(4), /Completed/);
  await input(3).fill("other@example.org");
  assert.equal(await spoken(), undefined);
  assert.match(await play(4), /Invalid/);
  assert.match(await field(4).locator("small").first().innerText(), /Invalid/);
  assert.equal(
    await page
      .locator(".checklist section")
      .filter({ has: page.locator('a[href="#item-4"]') })
      .locator("h3")
      .innerText(),
    en.invalid,
  );
  await end();
  console.log("V21-V23 latest state, visible status and checklist passed");

  // V24–30: only the selected field may change, after explicit acceptance.
  const before = await input(3).inputValue();
  await mic(3).click();
  assert.ok(!(await isActive()));
  await start.click();
  assert.ok(await isActive());
  assert.equal(await modal.getByRole("status").innerText(), en.voiceActive);
  assert.ok(await apply.isDisabled());
  await page.evaluate(() =>
    window.mockSpeech.session.result("demo at example"),
  );
  await page.waitForFunction(
    () =>
      document.querySelector(".dictation input").value === "demo at example",
  );
  assert.equal(await input(3).inputValue(), before);
  assert.match(await modal.innerText(), /replace the current entry/);
  await draft.fill("demo@example.org");
  assert.equal(await input(3).inputValue(), before);
  await apply.click();
  assert.equal(await input(3).inputValue(), "demo@example.org");
  assert.equal(await input(0).inputValue(), "M");
  assert.ok(!(await isActive()));
  await mic(0).click();
  for (const [error, message] of [
    ["not-allowed", en.voiceDenied],
    ["audio-capture", en.voiceHardware],
    ["no-speech", en.voiceRetry],
    ["network", en.voiceNetwork],
    ["language-not-supported", en.voiceUnavailable],
  ]) {
    await start.click();
    await page.evaluate(
      (reason) => window.mockSpeech.session.onerror({ error: reason }),
      error,
    );
    await modal.getByText(message, { exact: true }).waitFor();
    assert.ok(await draft.isEditable());
    assert.ok(!(await isActive()));
  }
  await start.click();
  await modal.getByRole("button", { name: "Stop", exact: true }).click();
  assert.ok(!(await isActive()));
  assert.ok(
    await page.evaluate(() => window.mockSpeech.events.includes("stop")),
  );
  await start.click();
  await escape();
  assert.ok(!(await isActive()));
  await page.evaluate(() =>
    window.mockSpeech.session.result("ignored late result"),
  );
  assert.equal(await input(0).inputValue(), "M");
  await mic(0).click();
  await start.click();
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await modal.waitFor({ state: "detached" });
  assert.ok(!(await isActive()));
  await page.evaluate(() => {
    window.mockSpeech.restore = window.SpeechRecognition;
    window.SpeechRecognition = undefined;
  });
  await mic(0).click();
  await modal.getByText(en.voiceUnavailable).waitFor();
  await draft.fill("Typed Example");
  await apply.click();
  assert.equal(await input(0).inputValue(), "Typed Example");
  await page.evaluate(() => {
    window.SpeechRecognition = window.mockSpeech.restore;
  });
  assert.equal(await page.evaluate(() => window.mockSpeech.submits), 0);
  assert.deepEqual(posts, []);
  console.log(
    "V24-V30 draft, consent, mic failures, cancellation and fallback passed",
  );

  // V31–36: shared player, language availability and keyboard operation.
  await play(0);
  await field(0).getByRole("button", { name: "Stop", exact: true }).click();
  assert.equal(await spoken(), undefined);
  await play(0);
  await play(1);
  assert.deepEqual(
    await page.evaluate(() => window.mockSpeech.events.slice(-3)),
    ["speak", "cancel", "speak"],
  );
  assert.match(await spoken(), /Date of birth/);
  await mic(0).click();
  assert.equal(await spoken(), undefined);
  await escape();
  await page.evaluate(() => {
    window.mockSpeech.locales = ["en-IN"];
  });
  await page.selectOption(".lang select", "1");
  await field(0)
    .getByRole("button", { name: new RegExp(hi.voiceRead) })
    .click();
  await field(0).getByText(hi.voiceSilent).waitFor();
  assert.equal(await spoken(), undefined);
  await page.evaluate(() => {
    window.mockSpeech.locales = ["hi-IN", "te-IN", "en-IN"];
  });
  for (const [index, t] of [
    ["1", hi],
    ["2", te],
  ]) {
    await page.selectOption(".lang select", index);
    await field(0)
      .getByRole("button", { name: new RegExp(t.voiceRead) })
      .click();
    const message = await spoken();
    assert.ok(
      message.includes(t.name) &&
        message.includes(t.completed) &&
        message.includes(t.nameTip),
      message,
    );
    assert.doesNotMatch(message, /Full name|Completed|Use the spelling/);
    assert.equal(
      await page.evaluate(() => window.mockSpeech.playing.lang),
      t.code + "-IN",
    );
    await field(0)
      .getByRole("button", { name: new RegExp(t.voiceMic) })
      .click();
    await modal.getByRole("button", { name: t.voiceStart }).click();
    assert.equal(
      await page.evaluate(() => window.mockSpeech.session.lang),
      t.code + "-IN",
    );
    await escape();
    await mobileLayout();
  }
  await page.selectOption(".lang select", "0");
  assert.equal(await input(0).inputValue(), "Typed Example");
  await input(0).focus();
  await page.keyboard.press("Tab");
  assert.ok(await mic(0).evaluate((node) => node.matches(":focus-visible")));
  await page.keyboard.press("Enter");
  await modal.waitFor();
  await escape();
  await page.keyboard.press("Tab");
  assert.ok(
    await speaker(0).evaluate((node) => node.matches(":focus-visible")),
  );
  await page.keyboard.press("Space");
  assert.match(await spoken(), /Typed Example/);
  await page.keyboard.press("Enter");
  assert.equal(await spoken(), undefined);
  console.log("V31-V36 stop, exclusivity, languages and keyboard passed");

  // V37–40: dynamic labels, navigation, privacy and file replacement.
  await page.locator(".top button").first().click();
  await page.setInputFiles(
    "input[type=file]",
    await pdf([
      "Travel request form",
      "Trip purpose: Conference",
      "Email *: private@example.org",
      "OTP *: 192837",
      "Password *: dummyCredential",
      "Transport type (Rail / Bus): Rail",
      "Supporting documents:",
      "- Birth certificate",
    ]),
  );
  await page.locator(".checklist").waitFor();
  assert.equal(await page.locator(".ocr .field").count(), 5);
  assert.doesNotMatch(await play(1), /private@example/);
  await field(1)
    .getByRole("button", { name: /^Hear value/ })
    .click();
  assert.match(await spoken(), /private@example.org/);
  await end();
  assert.doesNotMatch(await play(1), /private@example/);
  for (const i of [2, 3]) {
    assert.equal(await field(i).locator("button").count(), 1);
    assert.match(await play(i), /Private field/);
  }
  assert.ok(
    await page.evaluate(() =>
      window.mockSpeech.history.every(
        (m) => !/192837|dummyCredential/.test(m.text),
      ),
    ),
  );
  assert.match(await play(4), /Transport type: Rail.*Completed/);
  await input(4).selectOption("Bus");
  assert.match(await play(4), /Transport type: Bus/);
  await page.getByRole("button", { name: en.voiceDocs }).click();
  assert.match(await spoken(), /Birth certificate.*cannot check/);
  await mobileLayout();
  await input(0).fill("Workshop");
  await page.locator(".journey button").last().click();
  await page.locator(".journey button").nth(1).click();
  assert.match(await play(0), /Trip purpose: Workshop/);
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Replace file" }).click();
  await (
    await chooser
  ).setFiles(await pdf(["Permit application form", "Access zone: North Wing"]));
  await page.getByRole("textbox", { name: "Access zone" }).waitFor();
  assert.equal(await spoken(), undefined);
  assert.match(await play(0), /Access zone: North Wing.*Completed/);
  await mic(0).click();
  await start.click();
  await page.evaluate(() => window.mockSpeech.session.result("East Wing"));
  await apply.click();
  assert.match(await play(0), /Access zone: East Wing/);
  assert.equal(posts.length, 2);
  assert.ok(
    posts.every((url) => new URL(url).searchParams.get("local") === "1"),
  );
  assert.ok(
    !(await page.evaluate(() => window.mockSpeech.events.includes("overlap"))),
  );
  assert.deepEqual(errors, []);
  console.log("V37-V40 privacy, navigation and replacement passed");
} finally {
  await browser?.close();
  server.close();
}
