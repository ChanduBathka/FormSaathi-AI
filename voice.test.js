import test from "node:test";
import assert from "node:assert/strict";
import { languages } from "./client/lang.js";
import { parseDocument } from "./client/ocrFields.js";
import { fieldReview } from "./client/fieldReview.js";
import { fieldSpeech, documentSpeech, speechAccess } from "./client/speech.js";
import { sampleRows } from "./client/check.js";
import { checklistText } from "./client/checklist.js";

const [en, hi, te] = languages;
function review(text, t = en, confirmed = new Set(), mode = "filled") {
  const { rows, documents } = parseDocument(
    text.split("\n").map((text) => ({ text, confidence: 100 })),
    confirmed,
  );
  return fieldReview(rows, documents, t, mode);
}
function read(text, status, t = en) {
  const { fields, model } = review(text, t);
  assert.equal(fields.length, 1);
  const message = fieldSpeech(fields[0], t);
  assert.equal(model.items[0].status, status);
  assert.ok(message.includes(status), message);
  if (status !== t.completed)
    assert.ok(!message.includes(t.completed), message);
  return message;
}
test("V01 name, current value, status and guidance", () => {
  const text = read("Full name *: Chandu", en.completed);
  assert.match(text, /Full name: Chandu\. Completed\./);
  assert.ok(text.includes(en.nameHelp));
});
test("V02 edits refresh speech even if validation did not change", () => {
  const speak = (name) =>
    fieldSpeech(
      fieldReview(sampleRows({ name }, ["name"]), [], en).fields[0],
      en,
    );
  assert.match(speak("Chandu"), /Chandu/);
  assert.match(speak("Mira"), /Mira/);
  assert.doesNotMatch(speak("Mira"), /Chandu/);
});
test("V03 required blank announces Missing and the requirement", () => {
  assert.match(read("Full name *:", en.missing), /Required/);
  const guide = review("Full name *", en, new Set(), "blank");
  assert.ok(fieldSpeech(guide.fields[0], en).includes(en.toFill));
});
test("V04 short name stays advisory", () => {
  assert.ok(read("Full name: C", en.needsReview).includes(en.shortName));
});
test("V05 date uses the calendar and the printed order", () => {
  for (const entry of [
    "Date of birth: 20/12/2007",
    "Date (MM/DD/YYYY): 12/20/2007",
    "Date of birth: 2007-12-20",
  ])
    assert.match(read(entry, en.completed), /20 December 2007/);
});
test("V06 impossible date never announces validity", () => {
  assert.ok(
    read("Date of birth: 20/35/2007", en.invalid).includes(en.calendar),
  );
});
test("V07 Gregorian leap-year boundaries", () => {
  assert.match(read("Date: 29/02/2000", en.completed), /29 February 2000/);
  read("Date: 29/02/1900", en.invalid);
  read("Date: 29/02/2025", en.invalid);
});
for (const [id, entry, status] of [
  ["V08", "Email address: rahul@example.com", en.completed],
  ["V09", "Email: rahul@.com", en.invalid],
  ["V10", "Email *:", en.missing],
  ["V11", "Mobile number (+91): 9876543210", en.completed],
  ["V12", "Indian mobile number: 7687687", en.invalid],
  ["V13", "Mobile (+91): 98765A3210", en.invalid],
  ["V14", "Residential address: abc", en.needsReview],
]) {
  test(id + " private field uses " + status, () => {
    const message = read(entry, status);
    const value = entry.split(":")[1].trim();
    if (value) assert.ok(!message.includes(value));
    assert.equal(message.includes(en.voiceHidden), !!value);
  });
}
test("V15 qualification reflects its current value", () => {
  assert.match(read("Previous qualification: B.Tech", en.completed), /B\.Tech/);
});
test("V16 implausible year includes the review guidance", () => {
  assert.ok(
    read("Year of passing: 1223", en.needsReview).includes(en.yearReview),
  );
});
test("V17 signature is never authenticated by typing or self-confirming", () => {
  assert.ok(
    read("Applicant signature *: Signed", en.needsReview).includes(
      en.signatureReview,
    ),
  );
  const confirmed = review("Applicant signature *: Signed", en, new Set([0]));
  const message = fieldSpeech(confirmed.fields[0], en);
  assert.ok(message.includes(en.signedNote));
  assert.doesNotMatch(message, /signature (is )?verified/i);
});
test("V18 blank optional field is never called missing", () => {
  const text = read("Email (optional):", en.optional);
  assert.doesNotMatch(text, /missing|required/i);
  assert.ok(text.includes(en.voiceOptional));
});
test("V19 dynamic travel fields and choices", () => {
  const { fields } = review(
    "Travel request form\nTrip purpose: Conference\nTransport type (Rail / Bus): Bus",
  );
  assert.match(
    fieldSpeech(fields[0], en),
    /Trip purpose: Conference\. Completed/,
  );
  assert.match(fieldSpeech(fields[1], en), /Transport type: Bus\. Completed/);
});
test("V20 attachments are named without claiming verification", () => {
  const { model } = review(
    "Supporting documents:\n- Birth certificate\n- Passport photo",
  );
  const text = documentSpeech(model.sections[0].entries, en);
  assert.match(text, /Birth certificate.*Passport photo/);
  assert.ok(text.includes(en.checkDocs));
  const docs = [
    { label: "Birth certificate *" },
    { label: "Passport photo (optional)" },
  ];
  for (const t of languages) {
    const translated = documentSpeech(docs, t);
    for (const part of [
      t.voiceBirthDoc,
      t.required,
      t.voicePhoto,
      t.optional,
      t.checkDocs,
    ])
      assert.ok(translated.includes(part));
  }
});
test("V21–23 cross-field corrections keep speech, labels and exports together", () => {
  for (const [value, status] of [
    ["other@example.org", en.invalid],
    ["same@example.org", en.completed],
  ]) {
    const { model, fields } = review(
      "Email: " + value + "\nConfirm email: same@example.org",
    );
    assert.equal(fields[1].item.status, status);
    assert.ok(fieldSpeech(fields[1], en).includes(status));
    assert.ok(
      model.sections
        .find((s) => s.title === status)
        .entries.includes(fields[1].item),
    );
    assert.doesNotMatch(checklistText(model, en, en.manual), /@example.org/);
  }
});
test("V34 and V35 known labels, dates and advice are localized", () => {
  for (const [t, month] of [
    [hi, "दिसंबर"],
    [te, "డిసెంబర్"],
  ]) {
    const date = read("Date of birth: 20/12/2007", t.completed, t);
    assert.ok(date.includes(t.birth) && date.includes(month), date);
    const message = read("Full name *: A", t.needsReview, t);
    assert.ok(message.includes(t.name) && message.includes(t.shortName));
    assert.doesNotMatch(message, /Full name|Needs review|This name|Completed/);
    assert.ok(read("Email *:", t.missing, t).includes(t.voiceEmail));
  }
});
test("V37 explicit disclosure is one-time, including dynamically named identifiers", () => {
  for (const [label, value] of [
    ["Mobile", "+91 98765 43210"],
    ["Email", "rahul@example.com"],
    ["Permanent address", "42 Sample Road"],
    ["Student ID", "A019"],
    ["Aadhaar number", "123456789012"],
    ["Passport No", "AB123"],
    ["Member ID", "AB123"],
    ["Contact", "9876543210"],
  ]) {
    const field = review(label + " *: " + value).fields[0];
    assert.ok(field, label);
    assert.equal(speechAccess(field.row), "private", label);
    assert.ok(!fieldSpeech(field, en).includes(value));
    assert.ok(fieldSpeech(field, en, true).includes(value));
    assert.ok(!fieldSpeech(field, en).includes(value));
  }
});
test("V37 postal sample code is private and security PINs stay locked", () => {
  for (const t of languages) {
    const field = fieldReview(sampleRows({ pin: "500001" }, ["pin"]), [], t)
      .fields[0];
    assert.equal(speechAccess(field.row), "private");
    assert.doesNotMatch(fieldSpeech(field, t), /500001/);
    assert.match(fieldSpeech(field, t, true), /500001/);
  }
  for (const value of [
    "OTP123456",
    "पासवर्ड abc",
    "ఓటీపీ 1234",
    "పాస్‌వర్డ్ abc",
    "password: abc",
  ]) {
    const field = review("Full Name: " + value).fields[0];
    assert.equal(speechAccess(field.row), "secret", value);
    assert.ok(!fieldSpeech(field, en, true).includes(value));
  }
});
test("V38 even explicit requests cannot reveal credentials", () => {
  for (const label of [
    "Password",
    "Confirm Password",
    "OTP",
    "One-time password",
    "One time code",
    "Secret key",
    "API key",
    "Security PIN",
    "Card CVV",
    "Verification code",
    "Access token",
    "Passphrase",
  ]) {
    const field = review(label + " *: dummy876").fields[0];
    assert.ok(field, label);
    assert.equal(speechAccess(field.row), "secret", label);
    for (const t of languages)
      assert.doesNotMatch(fieldSpeech(field, t, true), /dummy876/);
  }
});
