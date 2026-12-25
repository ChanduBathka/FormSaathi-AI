import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { PDFDocument } from "pdf-lib";
import { createApp } from "./server.js";
import { forms } from "./audit-fixtures.js";
import { languages } from "./client/lang.js";
import { parseDocument, mergePageLayers } from "./client/ocrFields.js";
import { fieldReview } from "./client/fieldReview.js";
import { checklistText } from "./client/checklist.js";

const en = languages[0];
const line = (text) => ({ text, confidence: 100 });
const parse = (lines) => parseDocument(lines.map(line));
// One case per field type with a common check of both user-facing views.
const matrix = [
  [
    "Full Name",
    ["Zoë O’Neill-Santos", "李小明", "सा मीरा"],
    ["12345"],
    ["ra", "A".repeat(300)],
  ],
  [
    "Date of Birth",
    ["29/02/2000"],
    ["29/02/1900", "31/04/2020", "01/01/2999"],
    ["20/12/1223"],
  ],
  [
    "Application Date",
    ["2024-02-29"],
    ["zxzxcvx", "2023-02-29"],
    ["202?-02-28"],
  ],
  [
    "Appointment Time (HH:MM)",
    ["00:00", "23:59"],
    ["24:00", "12:60", "noon"],
    ["1?:30"],
  ],
  [
    "Mobile Number (+91)",
    ["6000000000", "+91 98765 43210"],
    ["7687687", "12345", "5123456789", "98765432101"],
    ["98?6543210"],
  ],
  [
    "Email Address",
    ["zoe+news@example.org"],
    ["sdfg@.org", "a..b@example.org", "a".repeat(65) + "@example.org"],
    ["zoe@?xample.org"],
  ],
  [
    "Address",
    ["3/B Rue d’Été", "42 North Road, " + "Garden ".repeat(80) + "East"],
    [],
    ["sxc", "...???", "12345"],
  ],
  ["Gender", ["Female", "Non-binary"], [], ["asdf", "?"]],
  ["Gender (Male / Female / Other)", ["Female", "Other"], ["unlisted"], ["?"]],
  ["Course", ["CS", "B.Tech", "Computer Science"], [], ["xz", "asdf"]],
  ["Previous Qualification", ["SSC", "HSC", "B.Tech"], [], ["xzc", "?"]],
  [
    "Year of Passing",
    ["2000", "2024"],
    ["24", "20000", "abcd"],
    ["1223", "2999"],
  ],
  ["Registration Number", ["REG-42", "07/42"], [], ["X", "asdf", "000000"]],
  ["Postal Code", ["SW1A 1AA", "500001"], [], ["Q", "000000"]],
  ["Postal Code (5 digits)", ["01234"], ["123", "123456", "ABCDE"], ["00000"]],
  ["Identification Number", ["A-00123"], [], ["X", "0000000"]],
  [
    "Identification Number (8 digits)",
    ["00123456"],
    ["1234", "1234a678"],
    ["00000000"],
  ],
  ["Age", ["0", "95"], ["-3", "twenty"], ["500"]],
  ["Percentage", ["0", "100%"], ["100.1", "-1"], ["?"]],
  ["Annual income", ["0", "1,00,000"], ["-100", "free"], ["?"]],
  ["Travel zone", ["North wing", "West-42"], [], ["asdf", "x", "###"]],
];
for (const [label, valid, invalid, uncertain] of matrix) {
  test("audit field, checklist and report agree for " + label, () => {
    for (const [group, values] of Object.entries({
      requiredFields: [""],
      completed: valid,
      invalid,
      needsReview: uncertain,
    })) {
      for (const value of values) {
        const { rows } = parse([
          "Community registration form",
          label + " *: " + value,
        ]);
        const context = label + " " + value;
        assert.equal(rows.length, 1, context);
        assert.equal(rows[0].label, label + " *", context);
        assert.equal(rows[0].value, value, context);
        assert.equal(rows[0].group, group, context);
        const { fields, model } = fieldReview(rows, [], en, "filled");
        assert.ok(fields[0].help, context);
        const [item] = model.items;
        assert.equal(item.group, group);
        assert.equal(
          item.status,
          group === "requiredFields" ? en.missing : en[group],
        );
        assert.equal(item.requirement, en.required);
        assert.ok(model.totals.includes(item.status + " · 1"));
        const report = checklistText(model, en, en.manual);
        assert.ok(report.includes(label + " *"));
        if (group !== "completed")
          assert.ok(item.hint && report.includes(item.hint), context);
      }
    }
  });
}
test("optional fields only count when populated, missing guidance is translated", () => {
  for (const t of languages) {
    const { rows } = parse([
      "Request form",
      "Email (optional):",
      "Full name *:",
      "Mobile Number (+91) (optional): 12345",
    ]);
    const { model } = fieldReview(rows, [], t);
    assert.deepEqual(
      model.items.map((i) => i.group),
      ["optional", "requiredFields", "invalid"],
    );
    assert.equal(model.items[1].hint, t.fillRequired);
    assert.equal(model.counts[0], t.applicable + " · 2");
    const blank = fieldReview(rows.slice(0, 2), [], t, "blank").model;
    assert.equal(blank.items[1].status, t.toFill);
    assert.equal(blank.items[1].hint, "");
    assert.ok(t.timeHelp.includes("23:59"));
  }
});
test("signature text never proves signing, attachments stay separate and deduplicated", () => {
  for (const signature of ["", "qa", "Mira Example"]) {
    const lines = [
      "Signature *: " + signature,
      "Supporting documents: Photo, Photo, Income certificate",
    ].map(line);
    const { rows, documents } = parseDocument(lines);
    assert.deepEqual(documents, ["Photo", "Income certificate"]);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].problem, "signatureReview");
    const signed = fieldReview(
      parseDocument(lines, new Set([0])).rows,
      documents,
      en,
    ).model;
    assert.equal(signed.items[0].hint, en.signedNote);
    assert.equal(signed.counts[0], "Applicable fields · 1");
    assert.ok(signed.nextSteps.includes(en.checkDocs));
  }
});
test("multiple prose prefixes are not prompt evidence", () => {
  assert.deepEqual(parse(forms.notes.flat()).rows, []);
  assert.deepEqual(
    parse([
      "Class notes",
      "Email: a method of communication",
      "Address: a location on a network",
      "Date: 01/01/2024",
    ]).rows,
    [],
  );
  assert.deepEqual(
    parse([
      "Email protocols carry messages.",
      "Address resolution maps addresses.",
      "Date formatting uses calendars.",
    ]).rows,
    [],
  );
  assert.equal(
    parse([
      "Study notes",
      "Volunteer registration form",
      "Name *: Mira Example",
    ]).rows.length,
    1,
  );
  assert.deepEqual(
    parse([
      "Email Address is a field in a database.",
      "Full Name identifies the student.",
    ]).rows,
    [],
  );
  assert.deepEqual(
    parse(["Full Name", "Date of Birth", "Email Address", "Address"]).rows.map(
      (r) => r.key,
    ),
    ["name", "birth", "email", "address"],
  );
});
test("an adjacent availability prompt is never used as an applicant name", () => {
  const { rows } = parse([
    "Volunteer registration form",
    "Name *:",
    "Availability",
    "Volunteering city *:",
  ]);
  assert.deepEqual(
    rows.map((row) => [row.label, row.value]),
    [
      ["Name *", ""],
      ["Availability", ""],
      ["Volunteering city *", ""],
    ],
  );
});
test("hybrid page retains native labels, separate occurrences and OCR uncertainty", () => {
  const native = [
    "Registration form",
    "Date: 01/01/2024",
    "City: Pune",
    "City: Chennai",
  ].map(line);
  const scan = [
    line("Registration form"),
    { text: "Full Name: M1ra", confidence: 48 },
    line("City: Punc"),
    line("City: Chennai"),
  ];
  const { rows } = parseDocument(mergePageLayers(native, scan));
  assert.deepEqual(
    rows.map((r) => [r.key, r.value, r.problem]),
    [
      ["date", "01/01/2024", null],
      ["name", "M1ra", "low"],
      ["city", "Pune", null],
      ["city", "Chennai", null],
    ],
  );
  assert.deepEqual(mergePageLayers(native, []), native);
  assert.deepEqual(mergePageLayers([], scan), scan);
});
test("editing unfamiliar fields preserves punctuation, requirement and value", () => {
  const uploaded = parse([
    "Visitor registration form",
    "Route description: Gate A -> Lobby",
    "Entry note: Pass is required",
  ]);
  assert.deepEqual(
    uploaded.rows.map((row) => row.value),
    ["Gate A -> Lobby", "Pass is required"],
  );
  for (const value of [
    "*",
    "A -> B",
    "Pass is required",
    "A => B",
    "North → South",
    "14:30",
  ]) {
    const { rows } = parseDocument([
      line("Registration form"),
      { ...line("Route description: " + value), edited: true },
    ]);
    assert.equal(rows.length, 1, value);
    assert.equal(rows[0].label, "Route description");
    assert.equal(rows[0].value, value);
    assert.equal(rows[0].required, false);
  }
});
test("no date-only filtering for bare labels, missing evidence never implies required", () => {
  const { rows, documents } = parse(forms.admission.flat());
  assert.deepEqual(
    rows.map((r) => r.label),
    [
      "Full Name",
      "Date of Birth (DD/MM/YYYY)",
      "Gender",
      "Mobile Number",
      "Email Address",
      "Address",
      "Course",
      "Admission Type",
      "Date",
      "Signature",
    ],
  );
  assert.ok(rows.every((r) => !r.required && !r.optional && !r.value));
  assert.deepEqual(documents, ["Birth certificate", "Passport photo"]);
});
test("unprinted options and formats are not invented", () => {
  assert.deepEqual(
    parse([
      "Registration form",
      "Appointment Time: afternoon",
      "Gender: Non-binary",
      "Postal Code: SW1A 1AA",
    ]).rows.map((r) => r.group),
    ["completed", "completed", "completed"],
  );
  assert.equal(
    parse(["Course: [x] Arts [x] Science"]).rows[0].group,
    "needsReview",
  );
});

async function localServer(t, adapter) {
  const server = createApp(adapter).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  return "http://127.0.0.1:" + server.address().port;
}
function post(origin, buffers, site = "same-origin") {
  const body = new FormData();
  for (const bytes of buffers)
    body.append(
      "document",
      new Blob([bytes], { type: "application/pdf" }),
      "file.pdf",
    );
  return fetch(origin + "/api/review?local=1&mode=filled", {
    method: "POST",
    headers: { "X-FormSaathi": "local", "Sec-Fetch-Site": site },
    body,
  });
}
test("local uploads bypass any adapter, skip password fields and are not cached", async (t) => {
  let calls = 0;
  const origin = await localServer(t, async () => {
    calls++;
    throw Error("Unexpected adapter call");
  });
  const pdf = await PDFDocument.create();
  const page = pdf.addPage();
  const field = pdf.getForm().createTextField("Email");
  field.setText("sensitive@example.org");
  field.enablePassword();
  field.addToPage(page);
  const response = await post(origin, [await pdf.save()]);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { fields: {}, connected: false });
  assert.equal(calls, 0);
});
test("cross-site, duplicate and empty uploads fail safely and server files stay private", async (t) => {
  const origin = await localServer(t);
  const data = "PrivateExample";
  for (const [response, status] of [
    [await post(origin, [data], "cross-site"), 403],
    [await post(origin, [data, data]), 400],
    [await post(origin, [""]), 422],
    [await post(origin, [data]), 422],
  ]) {
    assert.equal(response.status, status);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.doesNotMatch(
      await response.text(),
      /PrivateExample|stack|Error:|node_modules|server\.js/,
    );
  }
  for (const path of ["/.env", "/server.js", "/package.json"])
    assert.equal((await fetch(origin + path)).status, 404);
  const status = await fetch(origin + "/api/status");
  assert.deepEqual(await status.json(), { connected: false });
  assert.equal(status.headers.get("x-content-type-options"), "nosniff");
});
