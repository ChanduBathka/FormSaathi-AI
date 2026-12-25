import test from "node:test";
import assert from "node:assert/strict";
import {
  parseLines,
  correctedLines,
  mergeStructured,
} from "./client/ocrFields.js";

const read = (text, confidence = 95) =>
  parseLines(text.split("\n").map((text) => ({ text, confidence })));
test("statuses follow the document without default length requirements", () => {
  const rows = read(
    "Application Form\nFull Name: Mira\nPhone: 12345\nCity: ____\nEmail: wrong\nMember ID (4 digits): 12\nDOB: ?",
  );
  assert.deepEqual(
    rows.map((r) => r.status),
    ["completed", "completed", "missing", "invalid", "invalid", "uncertain"],
  );
  assert.equal(read("Name _________")[0].status, "missing");
  assert.equal(read("Phone (5 digits): 12345")[0].status, "completed");
});
test("low confidence takes precedence over completeness and syntax", () => {
  for (const row of read("Full Name: Mira\nEmail: bad\nDOB:", 45))
    assert.equal(row.status, "uncertain");
  const source = [
    { text: "City: L0ndon", confidence: 33 },
    { text: "Phone: 123", confidence: 20 },
  ];
  const rows = parseLines(correctedLines("City: London\n Phone: 123 ", source));
  assert.deepEqual(
    rows.map((r) => r.status),
    ["completed", "uncertain"],
  );
});
test("no form inference from a flowchart or empty scan", () => {
  assert.deepEqual(read("Java flowchart: start\nCompile: Java\nRun"), []);
  assert.deepEqual(read(""), []);
});
test("recognized PDF controls supplement OCR without adding a second field", () => {
  const source = [{ text: "Full Name: Mira", confidence: 97 }];
  const rows = parseLines(mergeStructured(source, { name: "Mira", email: "" }));
  assert.deepEqual(
    rows.map((r) => r.key),
    ["name", "email"],
  );
  assert.equal(rows[1].status, "missing");
});
test("blank admission form with starred labels and no values", () => {
  const rows = read(
    "COLLEGE ADMISSION FORM\n* indicates required fields\n1. Student Name*\nFather’s Name *\nDate of Birth *\n* Gender\nMobile Number*\nEmail ID *\nCourse Applied For *\nPrevious School *\nYear of Passing *\nPercentage of Marks *",
  );
  assert.equal(rows.length, 10);
  assert.ok(rows.every((row) => row.status === "missing" && row.value === ""));
});
test("starred fields on a single line, low confidence, and corrected entries", () => {
  assert.equal(
    read(
      "College Admission Form *\n* Name *\nDate of Birth (*)\nMobile Number * (10 digits)\nCourse: *",
    ).filter((row) => row.status === "missing").length,
    4,
  );
  assert.equal(read("Full Name *   Date of Birth *   Course *").length, 3);
  assert.equal(read("Course Applied For *", 37)[0].status, "uncertain");
  assert.deepEqual(
    read("Course Applied For *: Computer Science\nEmail*: bad\nPhone＊").map(
      (row) => row.status,
    ),
    ["completed", "invalid", "missing"],
  );
  assert.deepEqual(
    read(
      "Java flowchart *\n* Please enter your name\n* Required fields\n2 * 3",
    ),
    [],
  );
});
