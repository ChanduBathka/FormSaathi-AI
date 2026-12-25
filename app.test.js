import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import sharp from "sharp";
import { PDFDocument } from "pdf-lib";
import { check, keys } from "./client/check.js";
import { languages } from "./client/lang.js";
import sample from "./client/sample.json" with { type: "json" };
import { createApp } from "./server.js";
test("sample and corrected entries", () => {
  assert.deepEqual(check(sample), {
    phone: "mobile",
    address: "missing",
    confirm: "match",
  });
  assert.deepEqual(
    check({
      ...sample,
      address: "Test Street",
      phone: "9000000000",
      confirm: sample.email,
    }),
    {},
  );
  assert.equal(check({ birth: "2001-02-29" }).birth, "date");
  assert.equal(check({ pin: "012345" }).pin, "postal");
  assert.equal(Object.keys(check({})).length, keys.length);
  for (const t of languages) assert.ok(Object.values(t).every(Boolean));
});
async function setup(t, adapter) {
  const server = createApp(adapter).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  return (
    data,
    type,
    mode = "filled",
    headers = { "X-FormSaathi": "local" },
    filename = "test",
  ) => {
    const body = new FormData();
    body.append("document", new Blob([data], { type }), filename);
    return fetch(
      "http://127.0.0.1:" + server.address().port + "/api/review?mode=" + mode,
      { method: "POST", headers, body },
    );
  };
}
const png = await sharp({
  create: { width: 10, height: 10, channels: 3, background: "white" },
})
  .png()
  .toBuffer();
test("local only preview accepts valid images and PDFs", async (t) => {
  const post = await setup(t);
  const pdf = await PDFDocument.create();
  pdf.addPage();
  assert.equal(
    (await post(await pdf.save(), "application/pdf", "blank")).status,
    200,
  );
  assert.deepEqual(await (await post(png, "image/png")).json(), {
    fields: {},
    connected: false,
  });
});
test("only recognized PDF fields participate in checks", async (t) => {
  const post = await setup(t);
  const pdf = await PDFDocument.create();
  const page = pdf.addPage();
  const form = pdf.getForm();
  const email = form.createTextField("Email Address");
  email.setText("test@example.org");
  email.addToPage(page);
  form.createTextField("DOB").addToPage(page);
  form.createTextField("unknown").addToPage(page);
  const bytes = await pdf.save();
  const { fields } = await (await post(bytes, "application/pdf")).json();
  assert.deepEqual(fields, { email: "test@example.org", birth: "" });
  assert.deepEqual(check(fields, Object.keys(fields)), { birth: "missing" });
  assert.deepEqual(
    (await (await post(bytes, "application/pdf", "blank")).json()).fields,
    { email: "", birth: "" },
  );
});
test("empty mock extraction returns no fields", async (t) => {
  const post = await setup(t, async () => ({}));
  assert.deepEqual((await (await post(png, "image/png")).json()).fields, {});
});
test("reject spoofed files, missing header, invalid mode and oversize uploads", async (t) => {
  const post = await setup(t);
  assert.equal((await post(png, "text/plain")).status, 422);
  const oversized = await PDFDocument.create();
  for (let i = 0; i < 51; i++) oversized.addPage();
  assert.equal(
    (await post(await oversized.save(), "application/pdf")).status,
    422,
  );
  assert.equal((await post(png, "image/jpeg")).status, 422);
  assert.equal((await post("garbage", "application/pdf")).status, 422);
  assert.equal((await post(png, "image/png", "filled", {})).status, 403);
  assert.equal((await post(png, "image/png", "unknown")).status, 400);
  assert.equal((await post(Buffer.alloc(10485761), "image/png")).status, 413);
});
test("T05 reject disguised uploads and T57 prevent caching", async (t) => {
  const post = await setup(t);
  const valid = await post(png, "image/png", "filled", undefined, "sample.PNG");
  assert.equal(valid.status, 200);
  assert.equal(valid.headers.get("cache-control"), "no-store");
  for (const name of ["sample.txt", "sample.png.exe", "sample.pdf"])
    assert.equal(
      (await post(png, "image/png", "filled", undefined, name)).status,
      422,
    );
});
test("mock adapter filters output", async (t) => {
  const post = await setup(t, async ({ mode }) => ({
    name: mode,
    secret: "ignore",
  }));
  assert.deepEqual(await (await post(png, "image/png")).json(), {
    fields: { name: "filled" },
    connected: true,
  });
});
