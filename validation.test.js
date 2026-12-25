import test from "node:test";
import assert from "node:assert/strict";
import { validEmail, calendar, validPhone } from "./client/validation.js";
import { parseLines } from "./client/ocrFields.js";
import { buildChecklist } from "./client/checklist.js";
import { languages } from "./client/lang.js";
const parse = (text) =>
  parseLines(text.split("\n").map((text) => ({ text, confidence: 97 })));
test("real dates, leap year boundaries, strict printed format", () => {
  for (const value of [
    "32/15/2005",
    "31/02/2005",
    "29/02/1900",
    "29/02/2023",
    "30/02/2020",
    "2000-12-01",
    "1/2/2001",
  ])
    assert.equal(calendar(value, "DD/MM/YYYY"), null, value);
  assert.equal(calendar("29/02/2000", "DD/MM/YYYY"), "2000-02-29");
  assert.equal(calendar("2024-02-29"), "2024-02-29");
  assert.equal(calendar("12/31/2020", "MM/DD/YYYY"), "2020-12-31");
});
test("birth dates, future dates and relationships", () => {
  const rows = parse(
    "DOB: 01/01/2999\nJoining Date: 01/01/2999\nStart Date: 03/04/2026\nEnd Date: 01/04/2026",
  );
  assert.deepEqual(
    rows.map((r) => r.problem),
    ["futureBirth", null, null, "order"],
  );
});
test("email, mobile and name formats", () => {
  for (const s of [
    "a@b",
    "m@.org",
    "m..n@example.org",
    "m@n..com",
    "a b@x.com",
    "x@y@z.com",
  ])
    assert.equal(validEmail(s), false, s);
  assert.ok(validEmail("a.b+student@dept.example.org"));
  assert.ok(validPhone("+44 20 7946 0123"));
  assert.ok(validPhone("+91 90000 00000", true));
  assert.equal(validPhone("12345", true), false);
  assert.equal(validPhone("+91 1234567890"), false);
  assert.equal(validPhone("abc"), false);
  assert.deepEqual(
    parse(
      "Name: A\nFull name: D’Souza-Khan\nName: 123\nMobile (+91): 12345",
    ).map((r) => r.status),
    ["uncertain", "completed", "invalid", "invalid"],
  );
});
test("field status and totals change on correction", () => {
  for (const [date, invalid] of [
    ["31/02/2004", 1],
    ["29/02/2004", 0],
  ]) {
    const rows = parse(
      "Date of Birth (DD/MM/YYYY) *: " +
        date +
        "\nCity (optional):\nCourse *: Science",
    );
    const model = buildChecklist(rows, [], languages[0]);
    assert.equal(model.totals[2], "Invalid · " + invalid);
    assert.equal(model.totals[0], "Completed · " + (2 - invalid));
    assert.equal(model.items.length, 3);
    assert.equal(model.items[1].group, "optional");
  }
});
test("written instructions, selections, identifiers and headings", () => {
  const rows = parse(
    "Required fields: Name, Email\nName:\nEmail:\nGender: A / B\nI declare my name *\nYear of Passing: 22\nPercentage: 101\nAnnual income: foo\nPosition applied for: Clerk",
  );
  assert.deepEqual(
    rows.map((r) => r.status),
    [
      "missing",
      "missing",
      "missing",
      "invalid",
      "invalid",
      "invalid",
      "completed",
    ],
  );
  assert.ok(rows[0].required && rows[1].required && !rows[2].required);
  assert.deepEqual(rows[2].options, ["A", "B"]);
});
test("successful application and language resources", () => {
  const rows = parse(
    "Name *: Example\nEmail *: test@example.org\nDate of Birth: 31/01/2000\nMobile: +33 123456789",
  );
  assert.equal(rows.length, 4);
  for (const t of languages) {
    assert.deepEqual(Object.keys(t), Object.keys(languages[0]));
    assert.ok(Object.values(t).every((s) => s.trim()));
    assert.equal(buildChecklist(rows, [], t).totals[0], t.completed + " · 4");
  }
});
