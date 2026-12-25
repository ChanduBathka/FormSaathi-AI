import { calendar, isSignature } from "./validation.js";

// The speech layer consumes the same validated field and localized checklist
// item as the UI. No raw values are added to the downloadable checklist.
function words(text) {
  return text
    .normalize("NFKC")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
}

function secret(text) {
  const normalized = words(text);
  return (
    /(?:password|passwd|passcode|passphrase|passkey|onetime(?:code|pin)|verificationcode|securitycode|securityanswer|accesscode|recovery(?:code|phrase)|backupcode|auth(?:entication|enticator)?code|(?:api|private|access|auth|encryption)key|securityquestion|otpcode|cardpin|atm(?:pin|code)|mpin|upipin|पासवर्ड|ओटीपी|गुप्त|పాస్వర్డ్|ఓటీపీ|రహస్య)/u.test(
      normalized.replaceAll(" ", ""),
    ) ||
    /\b(?:secrets?|pwd|otp|o t p|totp|mfa|2fa|cvv2?|cvc2?|tokens?|pin|p i n|captcha|bearer|credentials?)(?=\d|\b)/i.test(
      normalized,
    )
  );
}

export function speechAccess(row) {
  const { key, label, value } = row;
  const field = words(key + " " + label);
  // "pin" is also the parser's key for postal codes. Only use the printed
  // wording for that key, and keep ambiguous PINs locked.
  if (secret(value)) return "secret";
  if (row.sample && key === "pin") return "private";
  if (secret((key === "pin" ? "" : key + " ") + label)) return "secret";
  if (
    ["phone", "email", "confirm", "address", "pin"].includes(key) ||
    /\b(?:mobile|phone|telephone|tel|contact|whatsapp|fax|e ?mail|address|street|residence|postcode|postal|pincode|zip|id|identifier|identification|identity|uid|uidai|ssn|aadhaa?r|aadhar|pan|tin|passport|licen[cs]e|voter|registration|roll|reference|number|no|code|account|bank|ifsc|card|signature|salary|income|tax|medical|health)\b/i.test(
      field,
    ) ||
    /@/.test(value) ||
    (/(?:\d[\s().+-]*){6}/.test(value) &&
      !((key === "birth" || /\bdate\b/.test(key)) && calendar(value, label))) ||
    row.problem === "low"
  )
    return "private";
  return "public";
}

function printedName(label, t) {
  const name = label
    .replace(/[(\[].*?[)\]]/g, "")
    .replace(/[*＊∗✱✳]/g, "")
    .replace(
      /\b(?:not required|not mandatory|required|mandatory|optional|if applicable)\b/gi,
      "",
    )
    .replace(/\s*\+91\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
  return name && !secret(name) && !/@|\d{4,}/.test(name) ? name : t.voiceField;
}

const names = new Map([
  ["name", "name"],
  ["birth", "birth"],
  ["email", "email"],
  ["confirm", "confirm"],
  ["address", "address"],
  ["first name", "voiceFirst"],
  ["last name", "voiceLast"],
  ["qualification", "voiceQualification"],
  ["previous qualification", "voicePrevious"],
  ["previous educational qualification", "voicePrevious"],
  ["highest qualification", "voiceQualification"],
  ["date", "voiceDate"],
  ["city", "voiceCity"],
  ["annual family income", "voiceIncome"],
  ["percentage", "voicePercent"],
  ["national id", "voiceId"],
]);

function spokenLabel(row, t) {
  if (row.sample) return t[row.key];
  const printed = printedName(row.label, t);
  if (t.code === "en") return printed;
  const name = names.get(row.key);
  if (name) return t[name];
  if (row.key === "phone")
    return /mobile/i.test(row.label) ? t.phone : t.voicePhone;
  if (isSignature(row)) return t.voiceSignature;
  if (/^(?:year of passing|passing year)$/.test(row.key)) return t.voiceYear;
  if (
    /^(?:course|program(?:me)?)(?: name| applied for| applying for)?$/.test(
      row.key,
    )
  )
    return t.voiceCourse;
  // Keep unfamiliar source labels intact. Never guess a translation.
  return t.voiceField + " " + printed;
}

function sentences(t, ...parts) {
  return parts
    .filter(Boolean)
    .map((part) => {
      const s = part.trim();
      return /[.?!।]$/.test(s) ? s : s + (t.code === "hi" ? "।" : ".");
    })
    .join(" ");
}

export function hasEntry(row) {
  return !/^[_ .]*$/.test(row.value);
}

export function fieldSpeech({ row, item, help }, t, includePrivate = false) {
  const access = speechAccess(row);
  if (access === "secret")
    return sentences(t, t.voiceSecret, item.status, t.voiceSecretHelp);
  const label = spokenLabel(row, t);
  const hidden = hasEntry(row) && access === "private" && !includePrivate;
  const date = row.key === "birth" || /\bdate\b/.test(row.key);
  const iso = date && calendar(row.value, row.label);
  const value =
    hidden || !hasEntry(row)
      ? ""
      : iso
        ? new Intl.DateTimeFormat(t.code + "-IN", {
            day: "numeric",
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          }).format(new Date(iso + "T00:00:00Z"))
        : row.value;
  let guidance = help;
  if (item.group === "optional") guidance = t.voiceOptional;
  else if (help === t.mail)
    guidance = item.group === "completed" ? t.voiceEmailOK : t.voiceEmail;
  else if (item.group === "completed" && iso) guidance = t.voiceDateOK;
  else if (item.group === "completed" && row.key === "phone")
    guidance = t.voiceNumberOK;
  return sentences(
    t,
    value ? label + ": " + value : label,
    hidden && t.voiceHidden,
    item.status,
    item.group === "requiredFields" && item.requirement,
    row.problem === "unspecified" && t.unspecified,
    guidance,
  );
}

const documentNames = new Map([
  ["birth certificate", "voiceBirthDoc"],
  ["passport photo", "voicePhoto"],
  ["income certificate", "voiceIncomeDoc"],
  ["class 12 mark sheet", "voiceMarks"],
]);

export function documentSpeech(entries, t) {
  return sentences(
    t,
    t.documents,
    ...entries.map(({ label }) => {
      const printed = printedName(label, t);
      const name = t[documentNames.get(printed.toLowerCase())] || printed;
      const optional =
        /\b(?:optional|not required|not mandatory|if applicable)\b/i.test(
          label,
        );
      const required = /[*＊∗✱✳]|\b(?:required|mandatory)\b/i.test(label);
      return sentences(
        t,
        name,
        optional ? t.optional : required ? t.required : "",
      );
    }),
    t.checkDocs,
  );
}
