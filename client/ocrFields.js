import { validateRows, threshold } from "./validation.js";
const aliases = {
  name: [
    "name",
    "full name",
    "applicant name",
    "name of applicant",
    "name of the applicant",
    "applicant's name",
    "student name",
    "name of student",
    "name of the student",
    "student's name",
    "candidate name",
    "name of candidate",
    "name of the candidate",
    "student full name",
    "full name of student",
    "full name of the student",
  ],
  phone: [
    "mobile",
    "mobile number",
    "mobile no",
    "phone",
    "phone number",
    "contact number",
    "contact no",
    "phone no",
    "contact mobile number",
    "telephone",
  ],
  birth: [
    "dob",
    "date of birth",
    "birth date",
    "d.o.b",
    "applicant date of birth",
  ],
  email: [
    "email",
    "email address",
    "e-mail",
    "e-mail address",
    "email id",
    "e-mail id",
  ],
  confirm: ["confirm email", "confirm email address", "re-enter email"],
  address: [
    "address",
    "residential address",
    "permanent address",
    "postal address",
  ],
  pin: ["pin code", "pincode", "postal code", "zip code"],
};
const extra = [
  "admission type",
  "type of admission",
  "programme applying for",
  "program applying for",
  "course applying for",
  "programme of study",
  "previous qualification",
  "previous educational qualification",
  "year of graduation",
  "year of completion",
  "expected year of passing",
  "expected graduation year",
  "signature of applicant",
  "signature of the applicant",
  "applicant's signature",
  "general date",
  "date of signature",
  "submission date",
  "date of submission",
  "date of declaration",
  "date of signing",
  "admission date",
  "registration date",
  "education",
  "highest qualification",
  "educational qualification",
  "degree",
  "programme",
  "program",
  "year of passing",
  "graduation year",
  "passing year",
  "percentage",
  "marks obtained",
  "annual income",
  "family income",
  "annual family income",
  "income",
  "years of experience",
  "experience",
  "employer",
  "current employer",
  "position applied for",
  "job title",
  "salary",
  "scheme name",
  "beneficiary name",
  "scholarship name",
  "applicant signature",
  "start date",
  "end date",
  "application date",
  "date of joining",
  "joining date",
  "date of application",
  "expiry date",
  "issue date",
  "place",
  "national id",
  "bank name",
  "account number",
  "ifsc code",
  "country code",
  "category",
  "board",
  "university",
  "major",
  "preferred course",
  "course selection",
  "employment status",
  "availability",
  "first name",
  "last name",
  "middle name",
  "father's name",
  "mother's name",
  "gender",
  "city",
  "state",
  "country",
  "district",
  "nationality",
  "occupation",
  "application number",
  "registration number",
  "father name",
  "mother name",
  "guardian name",
  "guardian's name",
  "parent name",
  "course applied for",
  "course name",
  "programme applied for",
  "program applied for",
  "previous school",
  "last school attended",
  "academic year",
  "stream",
  "course",
  "date",
  "signature date",
  "date of issue",
  "date of admission",
  "date of registration",
  "date of application submission",
  "date of completion",
  "date of passing",
  "date of expiry",
  "signature of student",
  "student signature",
  "signature",
  "age",
  "qualification",
  "marital status",
  "student id",
  "roll number",
  "school",
  "department",
];
const lookup = new Map(
  Object.entries(aliases).flatMap(([key, list]) =>
    list.map((label) => [label, key]),
  ),
);
for (const label of extra) lookup.set(label, label);
export { threshold };
function normalizedLabel(label) {
  return label
    .toLowerCase()
    .replace(
      /\s*\b(?:not required|not mandatory|required|mandatory|optional)\b\s*$/i,
      "",
    )
    .replace(/[‘’]/g, "'")
    .replace(/[\\*＊∗✱✳]/gu, "")
    .trim()
    .replace(/[.* ]+$/, "")
    .replace(/\s*\([^()]*\)/g, "")
    .replace(/\s*\[[^\]]+\]/g, "")
    .replace(
      /\s+(?:dd[/.-]mm[/.-]yyyy|mm[/.-]dd[/.-]yyyy|yyyy[/.-]mm[/.-]dd)$/i,
      "",
    )
    .replace(/\s+(?:not required|not mandatory|if applicable)$/i, "")
    .replace(/\s*\+91$/, "")
    .replace(/^indian\s+(?=mobile|phone)/, "")
    .replace(/[.* ]+$/, "")
    .replace(/\s+/g, " ");
}
const marker = /[*＊∗✱✳]/u;
const requirement = /\b(?:required|mandatory)\b/i;
const optional = /\b(?:optional|not required|not mandatory|if applicable)\b/i;
const formTitle =
  /^[\p{L}\p{M}\d &'()./-]{0,70}\b(?:form|application|registration|enrolment|enrollment|questionnaire|service request|claim)\s*:?$/iu;
const numbering = /^(?:\d{1,3}|[A-Za-z])[.)]\s+/;
const box = /(?:\[[ xX]?\]|\([ xX]?\)|[☐☑☒□○◯●])/u;
const checkedBox = /[xX☑☒●]/u;
function choicesIn(text) {
  const tokens = text.split(new RegExp("(" + box.source + ")", "u"));
  const items = [];
  for (let i = 1; i < tokens.length; i += 2) {
    const name = tokens[i + 1].trim();
    if (name) items.push({ name, checked: checkedBox.test(tokens[i]) });
  }
  return items;
}
const documentHeading =
  /^(?:supporting documents?|required documents?|documents required|documents to (?:attach|submit|be attached|be submitted)|attachments?|enclosures?|document checklist)(?:\s*\((?:optional|required|mandatory|if applicable)\))?\s*[*＊∗✱✳]?\s*[:：-]?\s*$/iu;
const documentName =
  /\b(?:certificates?|marks?[ -]?sheets?|marks memos?|transcripts?|photographs?|photos?|proof of (?:identity|address|residence|age|birth|income)|(?:address|id|identity|age|income|residence) proof|(?:aadhaar|aadhar|pan|id|identity) card|passport copy|fee receipt|migration letter|recommendation letter|admit card)\b/i;
function documentLabel(text, inList) {
  const clean = text
    .trim()
    .replace(numbering, "")
    .replace(/^(?:[-•▪]|[☐☑☒□]|\[[ xX]?\])\s*/u, "");
  const label = clean.split(/[:：]/)[0].trim();
  if (
    !label ||
    /\b(?:number|no\.?|date|issued by|id number|percentage|name|expiry|year|marks obtained)\b/i.test(
      label,
    )
  )
    return null;
  if (documentName.test(label) && !/(?:\bform|\binstructions)$/i.test(label))
    return label;
  if (
    inList &&
    clean !== text.trim() &&
    !/[:：]/.test(clean) &&
    !lookup.has(normalizedLabel(label))
  )
    return label;
  return null;
}
// Standalone prompts can have a descriptive subject outside the alias list.
// Only accept these short noun phrases inside a form, never arbitrary prose.
function barePrompt(text) {
  const name = normalizedLabel(text);
  return (
    lookup.has(name) ||
    /^(?:(?:name|place|date|year) of (?:the )?[\p{L}'-]+(?: [\p{L}'-]+){0,2}|(?:[\p{L}'-]+ ){1,3}(?:id|number|address|name|code|type|date))$/u.test(
      name,
    )
  );
}
function fieldParts(text, contextual = false, edited = false) {
  const line = text
    .trim()
    .replace(numbering, "")
    .replace(/^\d{1,3}[.)]\s*/, "")
    .replace(/\(\s*([*＊∗✱✳])\s*\)/gu, "$1");
  // A colon inside a format hint such as (HH:MM) belongs to the label.
  const separated = line.match(
    /^((?:[^:：()]|\([^()]{1,90}\)){2,90}?)\s*(?:[:：]|_{3,}|\.{3,}|\s+[–—-]\s+)\s*(.*)$/u,
  );
  if (separated) {
    const value = separated[2].trim();
    if (!edited && /^[*＊∗✱✳]$/u.test(value))
      return [separated[1].trim() + " " + value, ""];
    return [separated[1].trim(), value];
  }
  if (contextual && barePrompt(line)) return [line, ""];
  if ((requirement.test(line) || optional.test(line)) && !marker.test(line))
    return [line, ""];
  if (!marker.test(line)) return null;
  if (/[*＊∗✱✳](?:\s*\([^()]+\))?$/u.test(line) || marker.test(line[0]))
    return [line, ""];
  return null;
}
function starredLabels(text) {
  const trimmed = text.trim();
  if (
    !/[*＊∗✱✳]$/.test(trimmed) ||
    /[:：]/.test(trimmed) ||
    marker.test(trimmed[0])
  )
    return [text];
  return trimmed.split(/(?<=[*＊∗✱✳])\s+(?=[A-Za-z0-9])/u);
}

// Match the longest printed label first, so "Email Address" is one field
// and "Date of Birth" is never shortened to "Date".
const labelNames = [...lookup.keys()]
  .sort((a, b) => b.length - a.length)
  .map((name) =>
    name.replaceAll(".", "\\.").replaceAll(" ", " +").replaceAll("'", "['’]"),
  )
  .join("|");
const labelPattern = new RegExp(
  String.raw`(?:^|(?<=[\s|]))(?:[*＊∗✱✳]\s*)?(?:${labelNames})(?:(?<=no)\.(?!\.))?(?=$|[\s:：*＊∗✱✳_(.|\[])(?:\s*(?:\((?![ xX]?\))[^()]{1,60}\)|[*＊∗✱✳]|(?:dd[/.-]mm[/.-]yyyy|mm[/.-]dd[/.-]yyyy|yyyy[/.-]mm[/.-]dd)\b))*`,
  "giu",
);
function labelMatches(text) {
  return [...text.matchAll(labelPattern)];
}
function knownStart(text) {
  const line = text.trim().replace(numbering, "");
  const match = line.match(labelStart);
  return match?.[0];
}
// Two prose sentences starting with words like "Email" and "Date" do
// not establish form context. Look for evidence of printed prompts.
function printedPrompt({ text }) {
  const line = text.trim().replace(numbering, "");
  const label = knownStart(line);
  if (!label) return;
  const rest = line.slice(label.length);
  if (
    !rest ||
    marker.test(label) ||
    /^\s*(?:[:：]|_{3,}|\.{3,}|\[|☐|□)/u.test(rest) ||
    /^\s{2,}/.test(rest) ||
    (label.includes(" ") && !/[.!?]$/.test(rest))
  )
    return normalizedLabel(label);
}
const labelStart = new RegExp("^(?:" + labelPattern.source + ")", "iu");

export function splitLabels(text) {
  const line = text.trim().replace(numbering, "");
  if (!knownStart(line)) return starredLabels(text);
  const labels = labelMatches(line);
  const parts = [];
  let start = 0;
  for (let i = 1; i < labels.length; i++) {
    const current = labels[i],
      previous = labels[i - 1];
    const between = line.slice(
      previous.index + previous[0].length,
      current.index,
    );
    const tail = line.slice(current.index + current[0].length);
    if (
      (previous.index === start && !between.trim()) ||
      /(?:\s{2,}|\t|\||_{3,}|\.{3,})\s*$/.test(between) ||
      /^\s*(?:[:：]|_{3,}|\.{3,})/.test(tail) ||
      marker.test(current[0])
    ) {
      parts.push(
        line
          .slice(start, current.index)
          .trim()
          .replace(/\s*\|$/, ""),
      );
      start = current.index;
    }
  }
  if (!parts.length) return starredLabels(text);
  return [...parts, line.slice(start)];
}

function looksLikeValue(text) {
  return (
    text &&
    !knownStart(text) &&
    !barePrompt(text) &&
    !fieldParts(text) &&
    !documentHeading.test(text.replace(numbering, "")) &&
    !documentName.test(text) &&
    !formTitle.test(text) &&
    !numbering.test(text) &&
    !/^(?:[-•▪]|(?:instructions?|note|please|declaration|section|all fields|fields marked|i (?:agree|declare|confirm)|for office use|page|enter|provide|select|attach|choose|tick|submit|by signing|copyright)\b)/i.test(
      text,
    ) &&
    !/(?:\b\d+\s+of\s+\d+\s*$|©|https?:\/\/|www\.)/i.test(text) &&
    !/\b(?:information|details|instructions|declaration|documents|mandatory|required)\s*$/i.test(
      text,
    ) &&
    !/[:：]|->|=>|→/.test(text) &&
    /[\p{L}\d]/u.test(text)
  );
}

// Preserve table columns when a row of labels is immediately followed by
// equally many value cells. Do not shift entries across missing cells.
function cells(text) {
  if (text.includes("|"))
    return text
      .trim()
      .replace(/^\||\|$/g, "")
      .split("|")
      .map((s) => s.trim());
  if (text.includes("\t")) return text.split("\t").map((s) => s.trim());
  return text.trim().split(/ {2,}/);
}
function expandRows(lines) {
  const output = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i],
      next = lines[i + 1];
    if (line.edited || line.prepared) {
      output.push(line);
      continue;
    }
    const labels = cells(line.text);
    if (labels.length > 1 && next && !next.edited && labels.every(barePrompt)) {
      const values = cells(next.text);
      if (
        values.length === labels.length &&
        values.every((s) => !s || looksLikeValue(s) || /^_+$/.test(s))
      ) {
        labels.forEach((label, j) =>
          output.push({
            text: label + ": " + values[j],
            confidence: Math.min(line.confidence, next.confidence),
          }),
        );
        i++;
        continue;
      }
      if (looksLikeValue(next.text.trim())) {
        // The source lost an empty cell. Keep the unassigned text available
        // for editing instead of guessing which column it belongs to.
        for (const text of labels)
          output.push({ text, confidence: 0, column: true });
        continue;
      }
    }
    const fields = splitLabels(line.text);
    for (const text of fields) output.push({ ...line, text });
  }
  return output;
}

// Give OCR, text PDFs, structured controls and transcript corrections the
// same editable line indices. Never split a value typed into a field card.
export function layoutLines(lines) {
  if (lines.every((line) => line.prepared)) return lines;
  const expanded = expandRows(lines);
  const contextual =
    expanded.some((l) => formTitle.test(l.text.trim())) ||
    new Set(expanded.map(printedPrompt).filter(Boolean)).size >= 2;
  const output = [];
  for (let i = 0; i < expanded.length; i++) {
    const line = expanded[i];
    let text = line.text,
      confidence = line.confidence;
    const plain = text.trim().replace(numbering, "");
    const label =
      barePrompt(plain) && !/[:：]|\s{2,}/.test(plain) && !box.test(plain)
        ? plain
        : knownStart(text);
    if (label && !line.edited && (contextual || marker.test(label))) {
      const rest = text
        .trim()
        .replace(numbering, "")
        .slice(label.length)
        .trim();
      const next = expanded[i + 1];
      if (
        /^(?:[:：]|_{3,}|\.{3,})?$/.test(rest) &&
        !line.column &&
        next &&
        !next.edited &&
        looksLikeValue(next.text.trim()) &&
        (!next.text.includes("\t") || box.test(next.text))
      ) {
        text = label + ": " + next.text.trim();
        confidence = Math.min(confidence, next.confidence);
        i++;
      } else if (
        rest &&
        (!fieldParts(text) ||
          box.test(rest) ||
          marker.test(label[0]) ||
          requirement.test(label) ||
          optional.test(label)) &&
        !documentName.test(text) &&
        !/^(?:is|must|should|of|for|to|and|or|as|if|optional|required|mandatory|not|indicates?)\b/i.test(
          rest,
        ) &&
        !/[:：]|->|=>|→/.test(rest)
      ) {
        text = label + ": " + rest.replace(/^\|\s*/, "");
      }
    }
    output.push({ ...line, text, confidence, prepared: true, contextual });
  }
  return output;
}
export function parseLines(lines) {
  return parseDocument(lines).rows;
}
export function parseDocument(lines, confirmed = new Set()) {
  const expanded = layoutLines(lines);
  const result = [];
  const documents = new Set();
  let documentSection;
  const rules = expanded
    .filter((l) => l.confidence >= threshold)
    .map((l) => l.text.trim());
  const allRequired = rules.some((s) =>
    /^all fields (?:are )?(?:mandatory|required)[.!]?$/i.test(s),
  );
  const admission = rules.some((s) =>
    /^[^:：]*\badmission\s+(?:application\s+)?form\b/i.test(s),
  );
  const requiredLabels = new Set(),
    optionalLabels = new Set();
  const lengths = new Map();
  for (const rule of rules) {
    const length = rule.match(
      /^([a-z][a-z0-9 .'-]{1,70}?) must (?:be|contain|have) (?:exactly )?([1-9]\d?) digits?\.?$/i,
    );
    if (length) {
      const name = length[1].trim().toLowerCase();
      if (!lengths.has(name)) lengths.set(name, new Set());
      lengths.get(name).add(+length[2]);
      continue;
    }
    const list = rule.match(
      /^(mandatory|required|optional) fields\s*:\s*(.+)$/i,
    );
    const one = rule.match(
      /^([a-z ']+) is (mandatory|required|optional|not required|not mandatory)[.]?$/i,
    );
    if (!list && !one) continue;
    const target = optional.test(list?.[1] ?? one[2])
      ? optionalLabels
      : requiredLabels;
    for (const name of (list?.[2] ?? one[1]).split(/,|;|\band\b/i))
      target.add(name.trim().replace(/\.$/, "").toLowerCase());
  }
  // A titled form gives context to unfamiliar label/value pairs.
  const formContext = allRequired || rules.some((line) => formTitle.test(line));
  const explicitForm = rules.some(
    (line) => formTitle.test(line) && /\bform\s*:?$/i.test(line),
  );
  // A glossary can contain "Email: ..." or "Address: ..." definitions.
  // Keep its text editable, but require actual form evidence before review.
  const title = rules.find(Boolean) || "";
  if (
    !formContext &&
    /\b(?:(?:study|class|lecture|revision) notes|glossary|flowchart)\s*$/i.test(
      title,
    ) &&
    !expanded.some(
      ({ text }) =>
        marker.test(text) ||
        /_{3,}/.test(text) ||
        box.test(text) ||
        /[:：]\s*$/.test(text),
    ) &&
    !requiredLabels.size &&
    !optionalLabels.size
  )
    return { rows: [], documents: [], documentSection };
  let inList = false;
  for (const [index, { text, confidence, edited }] of expanded.entries()) {
    if (
      /^\s*(?:i (?:hereby|declare|agree|certify|confirm)|we (?:declare|agree)|declaration\b|instructions?\b|please\b|note\b|(?:required|mandatory|optional) fields\b|enter\b|provide\b|fill\b|all fields\b|by signing\b|for office use\b)/i.test(
        text,
      ) ||
      (!edited &&
        !/[:：]/.test(text) &&
        /\bis (?:mandatory|required|optional|not required|not mandatory)\.?$/i.test(
          text,
        ))
    )
      continue;
    const clean = text.trim().replace(numbering, "");
    const heading = clean.split(/[:：]/)[0].split(box)[0].trim();
    if (documentHeading.test(heading)) {
      documentSection = heading;
      const rest = clean.slice(heading.length).replace(/^[:：]\s*/, "");
      for (const part of rest
        .split(box)
        .flatMap((s) => s.split(/[,;]|\s+[|/]\s+/))) {
        const entry = documentLabel("- " + part.trim(), true);
        if (entry) documents.add(entry);
      }
      inList = true;
      continue;
    }
    if (
      box.test(clean) &&
      !clean.split(box)[0].trim() &&
      (inList || documentName.test(clean))
    ) {
      for (const { name } of choicesIn(clean)) {
        const entry = documentLabel("- " + name, true);
        if (entry) documents.add(entry);
      }
      continue;
    }
    const doc = documentLabel(text, inList);
    if (doc) {
      documents.add(doc);
      continue;
    }
    inList = false;
    const parts = fieldParts(
      text,
      formContext || expanded[index].contextual,
      edited,
    );
    if (!parts) continue;
    let [label, value] = parts;
    if (
      !edited &&
      /\b(?:date|dob)\b/i.test(label) &&
      /^(?:dd[/.-]mm[/.-]yyyy|mm[/.-]dd[/.-]yyyy|yyyy[/.-]mm[/.-]dd)$/i.test(
        value,
      )
    ) {
      label += " (" + value + ")";
      value = "";
    }
    if (!edited && /^[_. \-/]+$/.test(value) && /[_.]{2}/.test(value))
      value = "";
    let options = [];
    if (
      /\([^()]*?(?:\s\/\s|\|)[^()]*\)/.test(label) ||
      box.test(value) ||
      /\b(?:gender|course|program(?:me)?|type|category|status|stream|sex|department|qualification)\b/i.test(
        label,
      )
    ) {
      const boxes = choicesIn(value);
      if (!edited && boxes.length > 1) {
        const marked = boxes.filter((item) => item.checked);
        const names = boxes.map((item) => item.name);
        label += " (" + names.join(" | ") + ")";
        value = marked.length > 1 ? "?" : (marked[0]?.name ?? "");
      } else if (
        !edited &&
        /\b(?:gender|sex)\b/i.test(label) &&
        /^(?:male|female|other)(?:[\s,]+(?:male|female|other)){1,2}$/i.test(
          value,
        )
      ) {
        label += " (" + value.split(/[\s,]+/).join(" | ") + ")";
        value = "";
      }
      const printed = label.match(/[(\[]([^()[\]]*[,|/;][^()[\]]*)[)\]]/)?.[1];
      const choices =
        (printed && !/^(?:e\.?g\.?|examples?|such as)\b/i.test(printed.trim())
          ? printed
          : "") ||
        (!edited &&
        /^(?:[^/|]+[|/]){1,8}[^/|]+$/.test(value) &&
        (/\s\/\s|\|/.test(value) || /\b(?:gender|sex|type)\b/i.test(label))
          ? value
          : "");
      if (choices) {
        options = [
          ...new Set(
            choices
              .split(choices.includes("|") ? /\|/ : /[,;/]/)
              .map((o) => o.trim())
              .filter(Boolean),
          ),
        ];
        if (!edited && choices === value && options.length > 1) {
          label += " (" + choices + ")";
          value = "";
        }
      }
    }
    if (
      /\b(?:application form|admission form|instructions|mandatory fields|fields marked|declaration|hereby|details|information|section|must|please|ensure|should|agree|confirm that)\b/i.test(
        label,
      )
    )
      continue;
    const normalized = normalizedLabel(label);
    const fieldEvidence =
      formContext ||
      expanded[index].contextual ||
      marker.test(label) ||
      requirement.test(label) ||
      optional.test(label) ||
      options.length > 1 ||
      /_{3,}/.test(text) ||
      requiredLabels.has(normalized) ||
      optionalLabels.has(normalized);
    const descriptiveLabel =
      /^[\p{L}\p{N}][\p{L}\p{M}\p{N} &.'/#-]{1,84}$/u.test(normalized) &&
      /\p{L}/u.test(normalized) &&
      normalized.split(" ").length <= 9 &&
      !/\b(?:required|mandatory|must|please|indicates?|marked|enter|fill|attach|provide|submit|example|instructions?|section|page|step|form|flowchart|disclaimer|copyright|read|tick|select)\b/i.test(
        normalized,
      ) &&
      (edited || explicitForm || !/(?:->|=>|\u2192)/.test(text));
    const key =
      lookup.get(normalized) ??
      ((fieldEvidence || lengths.has(normalized)) && descriptiveLabel
        ? normalized
        : undefined);
    const digits = label.match(/\((\d{1,2})[ -]digits?\)/i);
    if (!key && !digits) continue;
    const isOptional = optional.test(label) || optionalLabels.has(normalized);
    const required =
      !isOptional &&
      (marker.test(label) ||
        requirement.test(label) ||
        allRequired ||
        requiredLabels.has(normalized));

    const digitCounts = new Set(lengths.get(normalized));
    const inline = label.match(/\b([1-9]\d?)[ -]digits?\b/i);
    if (
      inline &&
      !/(?:\b(?:at least|up to|minimum|maximum|between|min|max)\b|\d\s*(?:[-–]|to|or)\s*\d)/i.test(
        label,
      )
    )
      digitCounts.add(+inline[1]);
    result.push({
      label,
      key: key || normalized,
      admission,
      signatureConfirmed: confirmed.has(index),
      value,
      digitCount: [...digitCounts][0],
      conflict:
        digitCounts.size > 1 || (isOptional && requiredLabels.has(normalized)),
      confidence,
      index,
      required,
      optional: isOptional,
      options,
    });
  }
  return {
    rows: validateRows(result),
    documents: [...documents],
    documentSection,
  };
}
// On a hybrid PDF page OCR sees the selectable text too. Pair occurrences
// once each, preserving the native spelling and the OCR order and scores
// for fields that only appear in the image.
export function mergePageLayers(native, scan) {
  if (!native.length) return scan;
  if (!scan.length) return native;
  const original = layoutLines(native);
  const printed = layoutLines(scan);
  function markers(lines) {
    const keys = new Map(
      parseLines(lines).map((row) => [row.index, normalizedLabel(row.label)]),
    );
    return lines.map(({ text }, index) =>
      keys.has(index)
        ? "field:" + keys.get(index)
        : "text:" + text.trim().toLowerCase(),
    );
  }
  const available = new Map();
  markers(original).forEach((key, index) => {
    if (!available.has(key)) available.set(key, []);
    available.get(key).push(index);
  });
  const used = new Set();
  const combined = markers(printed).map((key, index) => {
    const match = available.get(key)?.shift();
    if (match === undefined) return printed[index];
    used.add(match);
    return original[match];
  });
  // Recompute context across page boundaries during the normal layout pass.
  return [...original.filter((_, i) => !used.has(i)), ...combined].map(
    ({ text, confidence, column }) => ({ text, confidence, column }),
  );
}
export function mergeStructured(lines, structured) {
  const combined = layoutLines(lines);
  const parsed = parseLines(combined);
  const seen = new Set(parsed.map((row) => row.key));
  for (const row of parsed) {
    if (
      ["missing", "optional"].includes(row.status) &&
      Object.hasOwn(structured, row.key) &&
      typeof structured[row.key] === "string" &&
      structured[row.key] &&
      parsed.filter((other) => other.key === row.key).length === 1 &&
      combined[row.index]?.text.includes(row.label)
    ) {
      combined[row.index] = {
        text: row.label + ": " + structured[row.key].replace(/[\r\n]+/g, " "),
        confidence: 100,
      };
    }
  }
  return [
    ...combined,
    ...Object.entries(structured)
      .filter(([key]) => aliases[key] && !seen.has(key))
      .map(([key, value]) => ({
        text: aliases[key][0] + ": " + value.replace(/[\r\n]+/g, " "),
        confidence: 100,
      })),
  ];
}
export function correctedLines(text, original) {
  const scores = new Map();
  for (const line of original)
    scores.set(
      line.text.trim(),
      Math.min(scores.get(line.text.trim()) ?? 100, line.confidence),
    );
  return text.split("\n").map((text, index) => ({
    text,
    column:
      original[index]?.column && original[index].text.trim() === text.trim(),
    confidence:
      original[index]?.text.trim() === text.trim()
        ? original[index].confidence
        : (scores.get(text.trim()) ?? 100),
  }));
}
