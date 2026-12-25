import test from "node:test";
import assert from "node:assert/strict";
import { parseDocument } from "./client/ocrFields.js";
import { buildChecklist, checklistText } from "./client/checklist.js";
import { parsePatram } from "./client/patram.js";
import { languages } from "./client/lang.js";

const t = languages[0];
function model(lines) {
  const { rows, documents } = parseDocument(
    lines.map((text) => ({ text, confidence: 100 })),
  );
  return buildChecklist(rows, documents, t);
}
for (const [id, label, value, status] of [
  [11, "Full Name", "", "Missing"],
  [12, "Full Name", "Rahul Example", "Completed"],
  [13, "Full Name", "R", "Needs review"],
  [14, "Date of Birth", "20/12/2007", "Completed"],
  [15, "Date of Birth", "20/35/2007", "Invalid"],
  [16, "Date of Birth", "29/02/2025", "Invalid"],
  [17, "Email", "rahul@example.com", "Completed"],
  [18, "Email", "rahul@.com", "Invalid"],
  [19, "Email", "", "Missing"],
  [20, "Mobile Number", "9876543210", "Completed"],
  [21, "Mobile Number", "7687687", "Invalid"],
  [22, "Mobile Number", "12345", "Invalid"],
  [23, "Mobile Number", "987654321A", "Invalid"],
  [24, "Mobile Number", "+91 98765 43210", "Completed"],
  [25, "Residential Address", "sxc", "Needs review"],
  [26, "Residential Address", "42 Example Street", "Completed"],
  [27, "Course Name", "xz", "Needs review"],
  [28, "Previous Qualification", "B.Tech", "Completed"],
  [29, "Year of Passing", "2024", "Completed"],
  [30, "Year of Passing", "1223", "Needs review"],
  [31, "Year of Passing", String(new Date().getFullYear() + 1), "Needs review"],
  [32, "Applicant Signature", "Signed", "Needs review"],
]) {
  test("T" + id + " " + label + " → " + status, () => {
    const m = model(["College Admission Form", label + " *: " + value]);
    assert.deepEqual(
      m.items.map((i) => i.status),
      [status],
    );
    assert.ok(m.totals.includes(status + " · 1"));
    assert.ok(checklistText(m, t, t.manual).includes(status + " · 1"));
  });
}
test("T33 T37 T39 T41 optional, totals, attachments and unique links", () => {
  const m = model([
    "Name *: Rahul Example",
    "Email *:",
    "City (optional):",
    "Date: abc",
    "Signature: typed",
    "Attachments:",
    "- Birth certificate",
  ]);
  assert.deepEqual(m.totals, [
    "Completed · 1",
    "Missing · 1",
    "Invalid · 1",
    "Needs review · 1",
  ]);
  assert.equal(m.counts[0], t.applicable + " · 4");
  assert.equal(m.items[2].status, t.optional);
  assert.deepEqual(m.sections.at(-1).entries, [{ label: "Birth certificate" }]);
  const ids = m.sections
    .flatMap((s) => s.entries.map((i) => i.id))
    .filter(Boolean);
  assert.equal(ids.length, 5);
  assert.equal(new Set(ids).size, 5);
});
test("T34 explicit mobile format overrides the admission default", () => {
  const m = model([
    "Admission form",
    "Mobile Number (+65) *: 81234567",
    "Course (Law / Arts): Science",
  ]);
  assert.deepEqual(
    m.items.map((i) => i.status),
    ["Completed", "Invalid"],
  );
});
test("T52 T55 empty imports and workflow objects cannot claim completed fields", () => {
  for (const text of [
    "",
    "{broken",
    JSON.stringify({
      blocks: [{ type: "document" }, { type: "ask" }],
      output: { completed: ["Email"] },
    }),
  ]) {
    const result = parsePatram(text);
    assert.equal(result.found, false);
    assert.deepEqual(Object.values(result.groups).flat(), []);
  }
});
