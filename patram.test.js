import test from "node:test";
import assert from "node:assert/strict";
import { parsePatram, importedReport } from "./client/patram.js";
import { languages } from "./client/lang.js";

test("explicit grouped JSON preserves supplied details and labels", () => {
  const data = {
    completed_fields: ["Full name"],
    missing: ["Date"],
    invalid: [{ field: "Phone", reason: "short" }],
    uncertain: ["Signature"],
  };
  const r = parsePatram("```json\n" + JSON.stringify(data) + "\n```");
  assert.equal(r.partial, false);
  assert.deepEqual(r.groups, {
    completed: ["Full name"],
    missing: ["Date"],
    invalid: [JSON.stringify(data.invalid[0])],
    uncertain: ["Signature"],
  });
});
test("field records preserve explicit status only", () => {
  const r = parsePatram(
    JSON.stringify({
      fields: [
        { name: "Email", status: "completed" },
        { field: "Pin", status: "unknown" },
        { field: "DOB", value: "" },
      ],
    }),
  );
  assert.equal(r.partial, true);
  assert.equal(r.groups.completed.length, 1);
  assert.deepEqual(r.groups.missing, []);
  assert.deepEqual(r.groups.uncertain, []);
});
test("headings, bullets, inline labels and tables", () => {
  const r = parsePatram(
    "### **Completed Fields:**\n- DOB\nMissing: Email, Phone\nAddress: Uncertain\n| Field | Status |\n|---|---|\n| PIN | Invalid |",
  );
  assert.deepEqual(r.groups, {
    completed: ["DOB"],
    missing: ["Email", "Phone"],
    uncertain: ["Address"],
    invalid: ["| PIN | Invalid |"],
  });
  assert.equal(r.partial, false);
});
test("unstructured, malformed and conflicting responses create no invented rows", () => {
  for (const text of [
    "The name might be missing.",
    "{bad JSON",
    "Missing: None",
    "Invalid: 0",
    '{"completed":[{"field":"Email","status":"Invalid"}]}',
    "{}",
  ]) {
    const r = parsePatram(text);
    assert.equal(r.found, false, text);
    assert.equal(r.partial, true);
  }
});
test("report identifies manual import and preserves original including unmapped text", () => {
  const text = "Missing: PIN\nOther notes are unclear.";
  const result = parsePatram(text);
  for (const t of languages) {
    const report = importedReport(t, text, result);
    assert.ok(report.includes(t.source));
    assert.ok(report.includes(t.fallback));
    assert.ok(report.endsWith(text));
    assert.ok(!report.includes("undefined"));
  }
  assert.match(
    importedReport(languages[0], text, result),
    /Manually imported from Patram Playground/,
  );
});
