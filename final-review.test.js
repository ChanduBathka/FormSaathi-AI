import test from "node:test";
import assert from "node:assert/strict";
import { check } from "./client/check.js";
import { parseDocument } from "./client/ocrFields.js";
import { buildChecklist, checklistText } from "./client/checklist.js";
import { languages } from "./client/lang.js";
import { parsePatram } from "./client/patram.js";
const t = languages[0];
function read(text) {
  const { rows, documents } = parseDocument(
    text.split("\n").map((text) => ({ text, confidence: 98 })),
  );
  return { ...buildChecklist(rows, documents, t), rows, documents };
}
test("single grapheme prompts review consistently in the sample and uploaded forms", () => {
  for (const name of ["A", "李", "కా", "e\u0301"]) {
    const model = read("Full name *: " + name);
    assert.equal(model.items[0].status, t.needsReview);
    assert.equal(check({ name }, ["name"]).name, "shortName");
    assert.ok(checklistText(model, t, t.manual).includes(t.shortName));
  }
  for (const name of [
    "A. D’Souza",
    "Mary-Jane O'Neill",
    "చందు కుమార్",
    "张伟",
    "किरण शर्मा",
  ]) {
    assert.equal(read("Name: " + name).items[0].status, t.completed);
  }
});
test("live corrections preserve applicable-field counts across all transitions", () => {
  for (const [value, expected] of [
    ["", "Missing"],
    ["A", "Needs review"],
    ["1234", "Invalid"],
    ["Mira Example", "Completed"],
  ]) {
    const model = read(
      "Name *: " +
        value +
        "\nEmail (optional):\nPhone:\nAttachments:\n☐ Birth certificate",
    );
    assert.equal(model.items[0].status, expected);
    assert.equal(model.items[1].status, "Optional");
    assert.equal(model.items[2].status, "Needs review");
    assert.equal(model.counts[0], "Applicable fields · 2");
    assert.equal(
      model.totals.reduce((n, v) => n + Number(v.split(" · ")[1]), 0),
      2,
    );
    assert.deepEqual(model.documents, ["Birth certificate"]);
  }
});
test("separate optional instructions, declarations, conflicting information and explicit values", () => {
  const model = read(
    "Optional fields: City\nCity:\nName *:\nEmail is required.\nEmail (optional):\nStudent Information *\nI declare that my name is correct *\nEnter phone number *",
  );
  assert.deepEqual(
    model.items.map((i) => i.status),
    ["Optional", "Missing", "Needs review"],
  );
  assert.equal(read("Course: B.Tech/IT").rows[0].value, "B.Tech/IT");
});
test("date and phone rules respect printed context", () => {
  for (const d of ["20/35/2005", "31/02/2005", "29/02/2100", "29-02-2000"])
    assert.equal(
      read("Date of Birth DD/MM/YYYY: " + d).items[0].status,
      "Invalid",
    );
  assert.equal(
    read("Start Date (DD/MM/YYYY): 29/02/2096").items[0].status,
    "Completed",
  );
  assert.equal(read("Phone: +91 11 2345 6789").items[0].status, "Completed");
  assert.equal(read("Mobile: +91 11 2345 6789").items[0].status, "Invalid");
  assert.equal(read("Mobile: +44 7700 900123").items[0].status, "Completed");
});
test("bad and oversized imports preserve uncertainty without guessed categories", () => {
  for (const input of [null, {}, "{broken", "Missing: " + "z".repeat(200001)])
    assert.equal(parsePatram(input).found, false);
});
