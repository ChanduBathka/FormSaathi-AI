import test from "node:test";
import assert from "node:assert/strict";
import {
  parseDocument,
  mergeStructured,
  correctedLines,
  layoutLines,
} from "./client/ocrFields.js";
import { fieldReview } from "./client/fieldReview.js";
import { checklistText } from "./client/checklist.js";
import { languages } from "./client/lang.js";
const t = languages[0];
test("mismatched table cells are left for review instead of filling the wrong field", () => {
  const lines = mergeStructured(
    source(
      "Registration form\nFull Name\tEmail Address\nMira Example\nEmployee ID\nAB-123\nName of supervisor\nRavi Example",
    ),
    {},
  );
  const transcript = lines.map((l) => l.text).join("\n");
  assert.match(transcript, /Mira Example/);
  for (const input of [lines, correctedLines(transcript, lines)]) {
    const { rows } = parseDocument(input);
    assert.deepEqual(
      rows.map((r) => r.value),
      ["", "", "AB-123", "Ravi Example"],
    );
    assert.deepEqual(
      rows.slice(0, 2).map((r) => r.group),
      ["needsReview", "needsReview"],
    );
  }
});
test("instructions and page footers are never used to fill blanks", () => {
  const { rows } = review(
    "Scholarship application\nAnnual Family Income:\nStudent support fund    1 of 2\n\nFull name *\nEnter your name in capitals\nEmail *:\nPage 2",
  );
  assert.deepEqual(
    rows.map((r) => r.value),
    ["", "", ""],
  );
  assert.deepEqual(
    rows.map((r) => r.group),
    ["needsReview", "requiredFields", "requiredFields"],
  );
});
const source = (text) =>
  text.split("\n").map((text) => ({ text, confidence: 100 }));
function review(text, mode = "filled", confirmed = new Set()) {
  const parsed = parseDocument(source(text), confirmed);
  const { rows, documents, documentSection } = parsed;
  const { model } = fieldReview(rows, documents, t, mode, documentSection);
  const report = checklistText(model, t, t.manual);
  assert.equal(model.items.length, rows.length);
  assert.equal(
    model.totals.reduce((n, total) => n + Number(total.split(" · ")[1]), 0),
    rows.filter((r) => r.group !== "optional").length,
  );
  for (const item of model.items) {
    assert.ok(report.includes(item.label));
    assert.equal(
      model.sections.flatMap((s) => s.entries).filter((e) => e.id === item.id)
        .length,
      1,
    );
  }
  return { ...parsed, model, report };
}
const keys = [
  "name",
  "birth",
  "gender",
  "phone",
  "email",
  "address",
  "course",
  "admission type",
  "date",
  "signature",
];
const blank = [
  "College Admission Form",
  "Full Name",
  "Date of Birth:",
  "Gender",
  "Mobile Number",
  "Email Address",
  "Address",
  "Course",
  "Admission Type",
  "Supporting Documents",
  "- Birth Certificate",
  "- Passport Photo",
  "Date:",
  "Signature",
].join("\n");
test("admission form with only two colons retains all ten visible field labels", () => {
  const { rows, model, documents } = review(blank, "blank");
  assert.deepEqual(
    rows.map((r) => r.key),
    keys,
  );
  assert.deepEqual(
    rows.map((r) => r.label),
    [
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
    ],
  );
  assert.deepEqual(documents, ["Birth Certificate", "Passport Photo"]);
  assert.equal(model.counts[0], "Applicable fields · 10");
  assert.ok(
    rows.every((r) => !r.required && !r.value && r.group === "needsReview"),
  );
  const required = review(
    blank.replace("College Admission Form", "All fields are required"),
    "blank",
  );
  assert.deepEqual(required.model.totals, [
    "Completed · 0",
    "To fill · 9",
    "Invalid · 0",
    "Needs review · 1",
  ]);
  const unnamed = review(
    blank.replace("- Birth Certificate\n- Passport Photo\n", ""),
  );
  assert.equal(unnamed.documents.length, 0);
  assert.ok(unnamed.model.sections.at(-1).supporting);
});
test("partial admission with values below labels, printed options and numbered attachments", () => {
  const { rows, documents, model, report } = review(
    [
      "COLLEGE ADMISSION FORM",
      "1. Full Name *",
      "Mira Example",
      "2. Date of Birth (DD/MM/YYYY) *",
      "20/35/2007",
      "3. Gender *   □ Male ☑ Female □ Other",
      "4. Mobile Number * 7687687",
      "5. Email Address (optional)",
      "6. Address *",
      "42 Sample Street",
      "7. Course *",
      "8. Admission Type * [ ] Regular [x] Transfer",
      "9. Supporting Documents: [ ] Identity proof [ ] Photograph",
      "10. Date *: __/__/____",
      "11. Signature *",
    ].join("\n"),
  );
  assert.deepEqual(
    rows.map((r) => r.key),
    keys,
  );
  assert.deepEqual(
    rows.map((r) => r.value),
    [
      "Mira Example",
      "20/35/2007",
      "Female",
      "7687687",
      "",
      "42 Sample Street",
      "",
      "Transfer",
      "",
      "",
    ],
  );
  assert.deepEqual(rows[2].options, ["Male", "Female", "Other"]);
  assert.deepEqual(rows[7].options, ["Regular", "Transfer"]);
  assert.equal(rows[4].group, "optional");
  assert.deepEqual(documents, ["Identity proof", "Photograph"]);
  assert.deepEqual(model.totals, [
    "Completed · 4",
    "Missing · 2",
    "Invalid · 2",
    "Needs review · 1",
  ]);
  assert.doesNotMatch(report, /Mira Example|Sample Street|7687687/);
});
test("compact filled form, confirmation and printed constraints stay connected", () => {
  const text = [
    "College Admission Form",
    "Full Name: Mira Example Date of Birth: 20/12/2007 Gender: Female",
    "Mobile Number: 9876543210  Email Address: mira@example.org",
    "Address: 42 Sample Street",
    "Course: B.Tech  Admission Type: Regular",
    "Supporting Documents: Birth Certificate, Photo",
    "Date: 20/03/2025    Signature: signed",
  ].join("\n");
  const { rows, model } = review(text);
  assert.deepEqual(
    rows.map((r) => r.key),
    keys,
  );
  assert.equal(rows[9].problem, "signatureReview");
  assert.deepEqual(model.totals, [
    "Completed · 9",
    "Missing · 0",
    "Invalid · 0",
    "Needs review · 1",
  ]);
  const confirmed = review(text, "filled", new Set([rows[9].index]));
  assert.equal(confirmed.model.totals[0], "Completed · 10");
});
test("other applications support aligned tables, empty cells, inline labels and date order", () => {
  const { rows } = review(
    [
      "Library registration form",
      "Full Name * | Email (optional) | Mobile No.",
      "Mira Example | | +44 7700 900123",
      "City\tOccupation",
      "Pune\tTeacher",
      "Start Date - 20/12/2025",
      "End Date - 19/12/2025",
      "Membership tier (Basic / Plus): Premium",
    ].join("\n"),
  );
  assert.deepEqual(
    rows.map((r) => r.value),
    [
      "Mira Example",
      "",
      "+44 7700 900123",
      "Pune",
      "Teacher",
      "20/12/2025",
      "19/12/2025",
      "Premium",
    ],
  );
  assert.deepEqual(
    rows.map((r) => r.group),
    [
      "completed",
      "optional",
      "completed",
      "completed",
      "completed",
      "completed",
      "invalid",
      "invalid",
    ],
  );
  assert.equal(rows[6].problem, "order");
});
test("low confidence follows the split field and next-line value, including after edits", () => {
  const raw = source(
    "Registration Form\nFull Name\nMira Example\nEmail *   Mobile Number *\nCity",
  );
  raw[2].confidence = 24;
  raw[3].confidence = 52;
  const combined = mergeStructured(raw, { name: "Other", email: "" });
  const parsed = parseDocument(combined);
  assert.deepEqual(
    parsed.rows.map((r) => r.key),
    ["name", "email", "phone", "city"],
  );
  assert.deepEqual(
    parsed.rows.slice(0, 3).map((r) => r.problem),
    ["low", "low", "low"],
  );
  const next = combined.map((l) => l.text);
  next[parsed.rows[1].index] = "Email *: mira@example.org";
  const { rows } = parseDocument(
    layoutLines(correctedLines(next.join("\n"), combined)),
  );
  assert.equal(rows[1].status, "completed");
  assert.equal(rows[2].problem, "low");
  assert.equal(rows[0].value, "Mira Example");
});
test("headings, unrelated text and choices are not completed entries", () => {
  assert.deepEqual(
    review(
      "Java flowchart\nInput -> Process -> Output\nDate\nPlease enter your name",
    ).rows,
    [],
  );
  const { rows } = review(
    "College admission form\nGender Male Female Other\nAdmission type * ( ) Regular ( ) Transfer\nC. Supporting documents\n[ ] Photo\nDeclaration: I agree\nSignature",
  );
  assert.deepEqual(
    rows.map((r) => r.key),
    ["gender", "admission type", "signature"],
  );
  assert.deepEqual(rows[1].options, ["Regular", "Transfer"]);
  assert.ok(rows.every((r) => !r.value && r.status !== "completed"));
});
