const graphemes =
  typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;
export function nameProblem(value) {
  const v = value.trim();
  if (!v) return "missing";
  if (!/\p{L}/u.test(v)) return "nameHelp";
  const compact = v.normalize("NFC").replace(/[\p{Z}\p{P}]/gu, "");
  const letters = (graphemes ? graphemes.segment(compact) : compact)[
    Symbol.iterator
  ]();
  letters.next();
  if (letters.next().done || /^\p{Script=Latin}{2}$/u.test(compact))
    return "shortName";
  if (
    /[\p{N}\p{S}\p{Cc}]/u.test(v) ||
    placeholder.test(v) ||
    unclear(compact) ||
    /^[bcdfghjklmnpqrstvwxyz]{3,}$/i.test(compact)
  )
    return "reviewValue";
  return null;
}

export function validEmail(v) {
  const parts = v.split("@");
  if (parts.length !== 2) return false;
  const [local, host] = parts;
  return (
    !!local &&
    local.length <= 64 &&
    v.length <= 254 &&
    !/[\x00-\x1f\x7f]/.test(v) &&
    !/^[.]|[.]$|\.\.|[\s<>(),:;"\\[\]]/.test(local) &&
    host.includes(".") &&
    !/^\d+$/.test(host.split(".").at(-1)) &&
    host
      .split(".")
      .every(
        (p) =>
          p.length <= 63 && /^[\p{L}\d](?:[\p{L}\d-]*[\p{L}\d])?$/u.test(p),
      )
  );
}
export function validPhone(v, indian = false, mobile = true) {
  if (mobile && (indian || v.startsWith("+91")))
    return /^(?:\+91[ -]?)?[6-9](?:[ -]?\d){9}$/.test(v);
  if (!/^\+?[\d(). -]+$/.test(v)) return false;
  if (/^[.-]|[.-]$|[.-]{2}/.test(v)) return false;
  if (/[()]/.test(v) && !/^[^()]*\(\d+\)[^()]*$/.test(v)) return false;
  const n = v.replace(/[(). -]/g, "");
  if (mobile && n.startsWith("+91")) return false;
  if (indian || n.startsWith("+91")) return /^(?:\+91|0)?[1-9]\d{9}$/.test(n);
  if (n.startsWith("+0")) return false;
  return /^\+?[0-9]{3,15}$/.test(n);
}
export function calendar(value, label = "") {
  const format = label
    .match(/(?:dd[/.-]mm[/.-]yyyy|mm[/.-]dd[/.-]yyyy|yyyy[/.-]mm[/.-]dd)/i)?.[0]
    .toLowerCase();
  const match = value.match(/^(\d{1,4})([./-])(\d{1,2})\2(\d{1,4})$/);
  if (!match) return null;
  const [, a, sep, b, c] = match;
  if (
    format &&
    format
      .split(sep)
      .map((s) => s.length)
      .join() !== [a.length, b.length, c.length].join()
  )
    return null;
  const [year, month, day] =
    a.length === 4
      ? [a, b, c]
      : format?.startsWith("mm")
        ? [c, a, b]
        : [c, b, a];
  if (year.length !== 4 || +year === 0 || day.length > 2) return null;
  const iso = year + "-" + month.padStart(2, "0") + "-" + day.padStart(2, "0");
  const d = new Date(iso + "T00:00:00Z");
  if (!Number.isFinite(+d) || d.toISOString().slice(0, 10) !== iso) return null;
  return iso;
}

export const threshold = 75;
const review = new Set([
  "reviewValue",
  "shortName",
  "addressReview",
  "studyReview",
  "passingReview",
  "signatureReview",
  "phoneReview",
  "yearReview",
  "low",
  "unspecified",
  "conflict",
]);
const placeholder =
  /^(?:unknown|tbd|select(?: an option)?|choose|none|not applicable|n\/?a|not provided|x{3,}|[-–—]+)$/i;
const qualification =
  /^(?:ssc|hsc|sslc|hs[cse]|cbse|icse|isc|iti|ged|10th|12th|10\+2|[bm](?:a|s|sc|com|tech|ed|ca|ba|pharm|e|fa|arch)|phd|llb|bba|mba|mbbs|diploma|inter|pg|ug|cs|it|ai|ece|eee|cse)$/i;
const birthKey = (row) =>
  row.key === "birth" ||
  /\b(?:date of birth|birth date|dob)\b/i.test(row.label);
const passingKey = (key) =>
  /\b(?:passing|graduation|completion|passed)\b/.test(key) &&
  /\byear\b/.test(key);

function unclear(v) {
  return /^(?:(.)\1{2,}|asdf\w*|qwerty\w*|abc|xyz|test|sample)$/iu.test(v);
}
function studyProblem(v) {
  const compact = v.replace(/[.\s]/g, "");
  if (qualification.test(compact)) return null;
  if (
    unclear(compact) ||
    !/\p{L}/u.test(v) ||
    /^[a-z]{1,3}$/i.test(compact) ||
    /^[bcdfghjklmnpqrstvwxyz]{4,}$/i.test(compact)
  )
    return "studyReview";
  return null;
}

function formatProblem(row) {
  const { key, label, value: v, options } = row;
  const digits = row.digitCount;
  if (options?.length && !options.includes(v)) return "choose";
  if (birthKey(row) || /\bdate\b/.test(key)) {
    const date = calendar(v, label);
    if (!date) return row.sample ? "date" : "calendar";
    const now = new Date();
    const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10);
    if (birthKey(row)) {
      if (date > today) return "futureBirth";
      if (+today.slice(0, 4) - +date.slice(0, 4) > 130) return "reviewValue";
    }
    return null;
  }
  if (/\btime\b/.test(key) && /\(hh:mm\)/i.test(label))
    return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v) ? null : "timeHelp";
  if (key === "email" || key === "confirm" || /\be-?mail\b/.test(key))
    return validEmail(v) ? null : "mail";
  if (key === "phone" || /\b(mobile|phone)\b/.test(key)) {
    const mobile = /\bmobile\b/i.test(label) || row.sample === true;
    // Admission forms can omit +91 from the domestic mobile label.
    // Preserve explicit international numbers and other printed formats.
    const domesticAdmission =
      row.admission &&
      mobile &&
      !v.startsWith("+") &&
      (!digits || digits === 10) &&
      !/\+\d|\binternational\b/i.test(label);
    const indian =
      row.indian || /\+91\b|\bindia[n]?\b/i.test(label) || domesticAdmission;
    if (!validPhone(v, indian, mobile))
      return mobile && (indian || v.startsWith("+91"))
        ? "mobile"
        : "phoneFormat";
    const n = v.replace(/[(). -]/g, "");
    if (digits && n.replace(/^\+91/, "").length !== digits) return "digitsHelp";
    if (
      !digits &&
      !indian &&
      !n.startsWith("+91") &&
      n.replace("+", "").length < (mobile ? 7 : 5)
    )
      return "phoneReview";
    return null;
  }
  if (row.sample && key === "pin")
    return /^[1-9]\d{5}$/.test(v) ? null : "postal";
  if (digits && (!/^\d+$/.test(v) || v.length !== digits)) return "digitsHelp";
  if (placeholder.test(v) || /[?�]|\b\w+:\s/.test(v)) return "reviewValue";
  const study =
    /\b(?:program(?:me)?|course|education|qualification|degree)\b/.test(key);
  if (/\bname\b/.test(key) && !study) return nameProblem(v);
  if (/\baddress\b/.test(key)) {
    const content = v.replace(/[^\p{L}\p{N}]/gu, "");
    return unclear(content) ||
      !/\p{L}/u.test(content) ||
      /^[a-z0-9]{1,3}$/i.test(content) ||
      /^[bcdfghjklmnpqrstvwxyz]+$/i.test(content)
      ? "addressReview"
      : null;
  }
  if (key === "academic year") {
    const years = v.match(/^([1-9]\d{3})(?:\s*[-/]\s*(\d{2}|\d{4}))?$/);
    if (!years) return "yearHelp";
    const start = +years[1];
    const end =
      years[2]?.length === 2
        ? start + ((+years[2] - (start % 100) + 100) % 100)
        : +(years[2] ?? start);
    if (end < start) return "order";
    if (start < 1900 || end > new Date().getFullYear() + 10 || end - start > 1)
      return "yearReview";
    return null;
  }
  if (/\byear\b/.test(key)) {
    if (!/^[1-9]\d{3}$/.test(v)) return "yearHelp";
    if (
      +v < 1900 ||
      +v > new Date().getFullYear() + 10 ||
      (/\bbirth\b/.test(key) && +v > new Date().getFullYear())
    )
      return "yearReview";
    if (
      passingKey(key) &&
      (+v < 1900 ||
        (+v > new Date().getFullYear() &&
          !/\b(expected|anticipated|projected)\b/i.test(label)))
    )
      return "passingReview";
    return null;
  }
  if (study && !options?.length) return studyProblem(v);
  if (key === "age") {
    if (!/^\d+$/.test(v)) return "numeric";
    return +v > 130 ? "reviewValue" : null;
  }
  if (/percentage/.test(key))
    return /^\d+(\.\d+)?%?$/.test(v) && parseFloat(v) <= 100
      ? null
      : "percentHelp";
  if (/income|salary|marks obtained|years of experience/.test(key))
    return /^(?:\d+|\d{1,3}(?:,\d{2,3})+)(?:\.\d+)?$/.test(v)
      ? null
      : "numeric";
  if (options?.length) return null;
  if (
    /\b(?:id|number|code|pin|roll)\b/.test(key) &&
    (unclear(v) || (!digits && [...v].length < 2))
  )
    return "reviewValue";
  if (digits) return null;
  if (/\b(?:id|number|code|pin|grade|roll)\b/.test(key))
    return /^[\p{L}\p{M}\p{N} ./+#_-]+$/u.test(v) && /[\p{L}\p{N}]/u.test(v)
      ? null
      : "reviewValue";
  // Free text with no reliable format must still look like meaningful text.
  if (
    !/\p{L}/u.test(v) ||
    /^[a-z]{1,2}$/i.test(v) ||
    /^[bcdfghjklmnpqrstvwxyz]{3,}$/i.test(v) ||
    unclear(v)
  )
    return "reviewValue";
  return null;
}

export function isSignature(row) {
  return /\bsignature\b/i.test(row.key) && !/\bdate\b/i.test(row.key);
}
function assess(row) {
  const v = row.value;
  if (row.conflict) return "conflict";
  if (
    row.confidence !== undefined &&
    (!Number.isFinite(row.confidence) || row.confidence < threshold)
  )
    return "low";
  if (isSignature(row) && row.signatureConfirmed === true) return null;
  if (row.optional && (!v || /^[_ .]+$/.test(v))) return "optional";
  if (isSignature(row)) return "signatureReview";
  if (!v || /^[_ .]+$/.test(v)) return "missing";
  if (/[?�]/.test(v)) return "reviewValue";
  return formatProblem(row);
}

function decision(row, problem) {
  const status =
    problem === "missing" || problem === "optional"
      ? problem
      : review.has(problem)
        ? "uncertain"
        : problem
          ? "invalid"
          : "completed";
  const group =
    status === "missing"
      ? row.required
        ? "requiredFields"
        : "needsReview"
      : status === "uncertain"
        ? "needsReview"
        : status;
  return {
    ...row,
    status,
    group,
    problem:
      status === "missing"
        ? row.required
          ? null
          : "unspecified"
        : status === "optional"
          ? null
          : problem,
  };
}

// Two passes keep dependent checks independent of field order and stale edits.
export function validateRows(rows) {
  const checked = rows.map((input) => {
    const row = { ...input, value: (input.value ?? "").trim() };
    return decision(row, assess(row));
  });
  const single = (predicate) => {
    const found = checked.filter(predicate);
    return found.length === 1 && found[0].status === "completed"
      ? found[0]
      : null;
  };
  const birth = single((row) => row.key === "birth");
  const passingDate = single((row) => row.key === "date of passing");
  const passingYear = single((row) => row.key === "year of passing");
  const start = single((row) => row.key === "start date");
  const email = single((row) => row.key === "email");
  return checked.map((row) => {
    if (row.status !== "completed") return row;
    if (
      row === passingYear &&
      passingDate &&
      calendar(passingDate.value, passingDate.label).slice(0, 4) !== row.value
    )
      return decision(row, "passingReview");
    if (row.key === "confirm" && email && email.value !== row.value)
      return decision(row, "match");
    if (
      row.key === "end date" &&
      start &&
      calendar(row.value, row.label) < calendar(start.value, start.label)
    )
      return decision(row, "order");
    if (
      passingKey(row.key) &&
      birth &&
      +row.value <= +calendar(birth.value, birth.label).slice(0, 4)
    )
      return decision(row, "passingReview");
    return row;
  });
}
