import test from "node:test";
import assert from "node:assert/strict";
import { parseDocument } from "./client/ocrFields.js";
import { sampleRows } from "./client/check.js";
import { languages } from "./client/lang.js";
import { buildChecklist, checklistText } from "./client/checklist.js";
import { validateRows } from "./client/validation.js";

const t = languages[0];
test("admission mobile edits keep sample, uploaded field and checklist in sync", () => {
  for (const [phone, status] of [
    ["", "Missing"],
    ["7687687", "Invalid"],
    ["12345", "Invalid"],
    ["9876543210", "Completed"],
    ["987654321", "Invalid"],
    ["", "Missing"],
  ]) {
    const uploaded = parseDocument(
      ["College Admission Form", "Mobile Number *: " + phone].map((text) => ({
        text,
        confidence: 100,
      })),
    ).rows;
    for (const rows of [uploaded, sampleRows({ phone }, ["phone"])]) {
      const model = buildChecklist(rows, [], t);
      assert.equal(rows[0].status, status.toLowerCase(), phone);
      assert.equal(model.items[0].status, status);
      assert.ok(model.totals.includes(status + " · 1"));
      assert.ok(checklistText(model, t, t.manual).includes(status + " · 1"));
    }
  }
  const international = inspect(
    "Admission form\nMobile number *: +44 7700 900123\nMobile (8 digits): 87654321",
  );
  assert.deepEqual(
    international.items.map((i) => i.status),
    ["Completed", "Completed"],
  );
});
test("mobile prefixes, empty values and domestic length", () => {
  cases("Indian mobile number *", [
    ["", "Missing"],
    ["12345", "Invalid"],
    ["919876543210", "Invalid"],
    ["+91-12345", "Invalid"],
    ["+91 98765 43210", "Completed"],
    ...["6", "7", "8", "9"].map((prefix) => [
      prefix + "123456789",
      "Completed",
    ]),
  ]);
  cases("Mobile number", [["12345", "Needs review"]]);
  cases("Email *", [
    ["", "Missing"],
    ["a..b@site.org", "Invalid"],
    ["a@" + "x".repeat(64) + ".org", "Invalid"],
    ["a@example.org", "Completed"],
  ]);
});
test("unclear entries stay advisory and years have plausible bounds", () => {
  for (const label of [
    "Full name",
    "Residential address",
    "Course name",
    "Qualification",
  ])
    cases(label + " *", [
      ["", "Missing"],
      ["asdf", "Needs review"],
      ["aaaa", "Needs review"],
    ]);
  cases("Course name", [
    ["IT", "Completed"],
    ["xz", "Needs review"],
  ]);
  cases("Academic year", [
    ["2025-26", "Completed"],
    ["2025-24", "Needs review"],
    ["1223", "Needs review"],
    ["20", "Invalid"],
  ]);
  cases("Expected graduation year", [["9999", "Needs review"]]);
});
test("only explicit matching length instructions apply", () => {
  const model = inspect(
    "Registration form\nPermit ID must contain exactly 6 digits.\nPermit ID: 12345\nBadge ID: A12",
  );
  assert.deepEqual(
    model.items.map((i) => i.status),
    ["Invalid", "Completed"],
  );
  assert.equal(
    inspect("Permit ID must be 6 digits.\nPermit ID (4 digits): 1234").items[0]
      .status,
    "Needs review",
  );
});
test("blank mode and partial mode use the same live checklist for download", () => {
  for (const [value, title] of [
    ["", "Fields to fill"],
    ["Mira", "Missing required fields"],
  ]) {
    const { rows } = parseDocument(
      ["Full name *: " + value, "Email *:"].map((text) => ({
        text,
        confidence: 100,
      })),
    );
    const model = buildChecklist(rows, [], t, "blank");
    assert.equal(model.sections[0].title, title);
    assert.ok(checklistText(model, t, t.manual).includes(title));
  }
});
function inspect(text, lang = t) {
  const { rows, documents } = parseDocument(
    text.split("\n").map((text) => ({ text, confidence: 98 })),
  );
  return buildChecklist(rows, documents, lang);
}
function cases(label, examples) {
  for (const [value, status] of examples) {
    const field = label + ": " + value;
    const model = inspect(field);
    assert.equal(model.items.length, 1, field);
    assert.equal(model.items[0].status, status, field);
    if (["Invalid", "Needs review"].includes(status))
      assert.ok(model.items[0].hint, field);
  }
}
test("name review is advisory, including in the sample", () => {
  cases("Full Name *", [
    ["", "Missing"],
    ["ra", "Needs review"],
    ["Li", "Needs review"],
    ["A", "Needs review"],
    ["Ravi", "Completed"],
    ["O’Neill-Singh", "Completed"],
    ["జ్యోతి", "Completed"],
    ["张伟", "Completed"],
    ["123", "Invalid"],
  ]);
  assert.equal(sampleRows({ name: "ra" }, ["name"])[0].group, "needsReview");
});
test("calendar boundaries and the purpose of the date", () => {
  cases("Date of birth (DD/MM/YYYY)", [
    ["31/02/2005", "Invalid"],
    ["20/35/2005", "Invalid"],
    ["29/02/1900", "Invalid"],
    ["29/02/2000", "Completed"],
    ["01/01/2999", "Invalid"],
    ["2004-02-29", "Invalid"],
  ]);
  cases("Date", [
    ["zxzxcvx", "Invalid"],
    ["01/01/2999", "Completed"],
    ["30/04/2025", "Completed"],
    ["31/04/2025", "Invalid"],
  ]);
  cases("Date of signature", [
    ["zxzxcvx", "Invalid"],
    ["2024-02-29", "Completed"],
  ]);
});
test("contact checks follow phone context and real email syntax", () => {
  cases("Email address", [
    ["sdfg@.org", "Invalid"],
    ["mira+forms@example.org", "Completed"],
  ]);
  cases("Indian mobile number", [
    ["2234", "Invalid"],
    ["5000000000", "Invalid"],
    ["6000000000", "Completed"],
    ["987654321", "Invalid"],
    ["98765432100", "Invalid"],
    ["09876543210", "Invalid"],
    ["+91 98765 43210", "Completed"],
    ["+91-9876543210", "Completed"],
    ["+91 2234", "Invalid"],
  ]);
  cases("Mobile number (+91)", [
    ["2234", "Invalid"],
    ["9000000000", "Completed"],
  ]);
  cases("Mobile number", [
    ["+44 7700 900123", "Completed"],
    ["+33 123456789", "Completed"],
    ["2234", "Needs review"],
  ]);
});
test("residential address avoids invented requirements", () => {
  cases("Residential address", [
    ["sxc", "Needs review"],
    ["221B Baker Street", "Completed"],
    ["Madhapur", "Completed"],
    ["12", "Needs review"],
  ]);
  assert.equal(
    sampleRows({ address: "sxc" }, ["address"])[0].group,
    "needsReview",
  );
});
test("study fields support abbreviations and printed choices", () => {
  cases("Programme applying for", [
    ["xz", "Needs review"],
    ["Computer Science", "Completed"],
    ["MBA", "Completed"],
  ]);
  cases("Previous qualification", [
    ["xzc", "Needs review"],
    ["SSC", "Completed"],
    ["HSC", "Completed"],
    ["B.Tech", "Completed"],
    ["Higher Secondary", "Completed"],
  ]);
  cases("Programme applying for (Arts / Science)", [
    ["Arts", "Completed"],
    ["Engineering", "Invalid"],
  ]);
  cases("Programme applying for (B.Tech, MBA)", [
    ["MBA", "Completed"],
    ["Other", "Invalid"],
  ]);
});
test("passing year checks are contextual, reversible, and order independent", () => {
  const year = new Date().getFullYear();
  cases("Year of passing", [
    ["1223", "Needs review"],
    ["1899", "Needs review"],
    ["1900", "Completed"],
    ["12", "Invalid"],
    ["abcd", "Invalid"],
    [String(year), "Completed"],
    [String(year + 1), "Needs review"],
  ]);
  cases("Expected graduation year", [[String(year + 1), "Completed"]]);
  for (const [birth, status] of [
    ["2004", "Needs review"],
    ["1998", "Needs review"],
    ["1980", "Completed"],
  ]) {
    const model = inspect(
      "Year of passing: 1998\nDate of birth: 01/03/" + birth,
    );
    assert.equal(model.items[0].status, status);
  }
});
test("typed acknowledgements never certify original signatures", () => {
  for (const value of ["", "qa", "Mira Example", "Signed"]) {
    const model = inspect("Applicant signature *: " + value);
    assert.equal(model.items[0].status, "Needs review");
    assert.match(
      checklistText(model, t, t.manual),
      /original form.*cannot verify/i,
    );
  }
  cases("Signature (optional)", [
    ["", "Optional"],
    ["qa", "Needs review"],
  ]);
});
test("revalidation starts from evidence and values rather than stale decisions", () => {
  let rows = [{ key: "address", label: "Residential address", required: true }];
  for (const [v, g] of [
    ["", "requiredFields"],
    ["sxc", "needsReview"],
    ["Test Street", "completed"],
    ["", "requiredFields"],
  ]) {
    rows = validateRows([{ ...rows[0], value: v }]);
    assert.equal(rows[0].group, g);
  }
});
test("all new guidance is localized and totals match the same decisions", () => {
  for (const lang of languages) {
    const model = inspect(
      "Full name: ra\nResidential address: sxc\nProgramme applying for: xz\nPrevious qualification: xzc\nYear of passing: 1223\nApplicant signature: qa\nDate: zxzxcvx\nMobile (+91): 2234\nEmail: sdfg@.org\nCity (optional):\nCourse *:",
      lang,
    );
    assert.deepEqual(model.totals, [
      lang.completed + " · 0",
      lang.missing + " · 1",
      lang.invalid + " · 3",
      lang.needsReview + " · 6",
    ]);
    assert.equal(model.items.length, 11);
    assert.ok(
      model.items.every((item) => item.status && item.hint !== undefined),
    );
  }
});
test("marked choices come from the form, while illustrative examples stay editable", () => {
  const field = "Programme applying for *: ";
  const [selected] = parseDocument([
    { text: field + "☐ Arts ☑ Science ☐ Law", confidence: 100 },
  ]).rows;
  assert.deepEqual(selected.options, ["Arts", "Science", "Law"]);
  assert.equal(selected.value, "Science");
  assert.equal(selected.status, "completed");
  assert.equal(
    inspect(field + "[x] Arts [x] Science").items[0].status,
    "Needs review",
  );
  assert.equal(
    inspect(field + "[ ] Arts [ ] Science").items[0].status,
    "Missing",
  );
  assert.equal(
    inspect("Previous qualification (e.g. SSC, HSC): B.Tech").items[0].status,
    "Completed",
  );
});
test("a single passing date and year must agree", () => {
  assert.equal(
    inspect("Year of passing: 2020\nDate of passing: 01/05/2021").items[0]
      .status,
    "Needs review",
  );
  assert.equal(
    inspect("Year of passing: 2021\nDate of passing: 01/05/2021").items[0]
      .status,
    "Completed",
  );
});
