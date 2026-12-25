import test from "node:test";
import assert from "node:assert/strict";
import { parseDocument } from "./client/ocrFields.js";
import { buildChecklist, checklistText } from "./client/checklist.js";
import { languages } from "./client/lang.js";
const t = languages[0];
function checklist(text) {
  const { rows, documents } = parseDocument(
    text.split("\n").map((text) => ({ text, confidence: 95 })),
  );
  return buildChecklist(rows, documents, t);
}
test("required blanks and unknown blanks are distinct, documents never increase field totals", () => {
  const model = checklist(
    "Full Name *\nEmail (required):\nCity:\nSupporting documents:\n1. Birth certificate\n2. Class 12 mark sheet\n3. Photograph",
  );
  assert.deepEqual(model.totals, [
    "Completed · 0",
    "Missing · 2",
    "Invalid · 0",
    "Needs review · 1",
  ]);
  assert.deepEqual(
    model.sections.map((s) => s.title),
    ["Missing required fields", "Needs review", "Supporting documents"],
  );
  assert.equal(model.sections[2].entries.length, 3);
  assert.match(checklistText(model, t, t.manual), /Missing · 2/);
});
test("required subset is separate, optional labels aren't marked required", () => {
  const model = checklist(
    "Full Name: Mira\nCourse *\nPhone (mandatory):\nEmail: bad\nAddress (optional) *:\nCity:\nDOB: ?\nTransfer certificate *",
  );
  assert.deepEqual(model.totals, [
    "Completed · 1",
    "Missing · 2",
    "Invalid · 1",
    "Needs review · 2",
  ]);
  assert.deepEqual(
    model.sections[0].entries.map((x) => x.label),
    ["Course *", "Phone (mandatory)"],
  );
  assert.equal(model.sections[1].entries.length, 1);
  assert.deepEqual(model.counts, [
    "Applicable fields · 6",
    "Optional blanks · 1",
    "Supporting documents · 1",
  ]);
  assert.equal(model.sections.at(-1).title, t.documents);
});
test("unclear blanks stay under review and no supported documents are invented", () => {
  const { rows, documents } = parseDocument([
    { text: "Email *", confidence: 10 },
    { text: "Name: Example", confidence: 99 },
  ]);
  for (const lang of languages) {
    const model = buildChecklist(rows, documents, lang);
    assert.equal(model.sections[0].title, lang.needsReview);
    assert.equal(model.sections.length, 2);
    assert.doesNotMatch(
      checklistText(model, lang, lang.manual),
      /Example|undefined/,
    );
  }
});
test("inline document lists stay separate from identifier fields", () => {
  const model = checklist(
    "Supporting documents: Aadhaar card, Class 10 marksheet; Passport photo\nBirth Certificate Number *\nName: Example",
  );
  assert.equal(model.items.length, 2);
  assert.equal(model.sections.at(-1).entries.length, 3);
});
