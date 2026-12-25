import test from "node:test";
import assert from "node:assert/strict";
import { parseLines } from "./client/ocrFields.js";
const parse = (...lines) =>
  parseLines(lines.map((text) => ({ text, confidence: 100 })));

test("travel requests follow the printed labels and choices", () => {
  const rows = parse(
    "Travel reimbursement form",
    "Trip purpose: Conference",
    "Destination city *:",
    "Transport type (Rail / Bus): Rail",
    "Itinerary reference (optional):",
    "Please attach: receipts",
    "Page: 1",
  );
  assert.deepEqual(
    rows.map((r) => r.status),
    ["completed", "missing", "completed", "optional"],
  );
  assert.deepEqual(rows[2].options, ["Rail", "Bus"]);
  assert.equal(parse("Transport type (Rail / Bus): Car")[0].status, "invalid");
});
test("permit and service forms retain unfamiliar labels without invented requirements", () => {
  const rows = parse(
    "Preferred callback window *",
    "Access zone ____",
    "Permit type: [ ] Visitor [x] Resident",
  );
  assert.deepEqual(
    rows.map((r) => r.group),
    ["requiredFields", "needsReview", "completed"],
  );
  assert.equal(rows[2].value, "Resident");
  assert.equal(
    parseLines([{ text: "Access zone *: North", confidence: 45 }])[0].problem,
    "low",
  );
});
test("unrelated diagrams and prose do not become a form", () => {
  assert.deepEqual(
    parse(
      "Java application",
      "Step: Compile",
      "Process: Start -> Run",
      "Please enter: text",
    ),
    [],
  );
  assert.deepEqual(
    parse("Recipe", "Ingredients: rice", "Time: 30 minutes", "Note: stir"),
    [],
  );
});
