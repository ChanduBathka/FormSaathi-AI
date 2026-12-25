export const categories = ["completed", "missing", "invalid", "uncertain"];

function category(label) {
  if (typeof label !== "string") return;
  const normalized = String(label)
    .trim()
    .toLowerCase()
    .replace(/[ _-]*fields?$/, "");
  return categories.find((c) => c === normalized);
}
const object = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const named = (v) =>
  object(v) &&
  ["field", "name", "field_name", "fieldName"].some(
    (k) => typeof v[k] === "string" && v[k].trim(),
  );
const clean = (s) =>
  s
    .trim()
    .replace(/^(?:#{1,6}\s+|[-*+]\s+|\d+[.)]\s+)+/, "")
    .replaceAll("**", "")
    .trim();

export function parsePatram(raw) {
  const groups = Object.fromEntries(categories.map((c) => [c, []]));
  if (typeof raw !== "string" || raw.length > 200000)
    return { groups, partial: true, found: false };
  let partial = false;
  function add(key, value) {
    if (typeof value !== "string" || !value.trim()) {
      partial = true;
      return;
    }
    const text = value.trim();
    if (
      /^(none|nil|n\/a|null|unknown|not applicable|no (?:\w+ )?fields(?: found)?|[-—]|\[\])\.?$/i.test(
        text,
      ) ||
      /^\d+$/.test(text)
    ) {
      partial = true;
      return;
    }
    groups[key].push(text);
  }
  function readGroup(key, value) {
    if (Array.isArray(value)) {
      for (const item of value) {
        if (named(item)) {
          if (item.status !== undefined && category(item.status) !== key) {
            partial = true;
            continue;
          }
          add(key, JSON.stringify(item));
        } else add(key, item);
      }
    } else if (object(value)) {
      if (
        named(value) &&
        value.status !== undefined &&
        category(value.status) !== key
      ) {
        partial = true;
        return;
      }
      if (named(value)) add(key, JSON.stringify(value));
      else
        for (const [field, detail] of Object.entries(value)) {
          if (
            !field.trim() ||
            /^(status|count|total|summary|reason|message|value)$/i.test(field)
          ) {
            partial = true;
            continue;
          }
          add(key, field + " — " + JSON.stringify(detail));
        }
    } else add(key, value);
  }
  function readJSON(value, depth = 0) {
    if (depth > 6) {
      partial = true;
      return;
    }
    if (Array.isArray(value)) {
      for (const row of value) readJSON(row, depth + 1);
      return;
    }
    if (!object(value)) {
      partial = true;
      return;
    }
    // Workflow definitions can contain example outputs and field names.
    if (
      Array.isArray(value.blocks) ||
      Array.isArray(value.nodes) ||
      object(value.workflow) ||
      object(value.blocks)
    ) {
      partial = true;
      return;
    }
    if (named(value)) {
      const key = category(value.status);
      if (key) add(key, JSON.stringify(value));
      else partial = true;
      return;
    }
    for (const [label, data] of Object.entries(value)) {
      const key = category(label);
      if (key) readGroup(key, data);
      else if (
        /^(fields|analysis|result|results|data|response|output)$/i.test(label)
      )
        readJSON(data, depth + 1);
      else partial = true;
    }
  }
  function readLines(text) {
    let current;
    let table;
    for (const original of text.split(/\r?\n/)) {
      const line = clean(original);
      if (!line) continue;
      if (line.startsWith("|") && line.endsWith("|")) {
        current = undefined;
        const cells = line
          .slice(1, -1)
          .split("|")
          .map((s) => s.trim());
        const status = cells.findIndex((s) => /^status$/i.test(s));
        const field = cells.findIndex((s) => /^field(?: name)?$/i.test(s));
        if (status >= 0 && field >= 0)
          table = { status, field, length: cells.length };
        else if (table && cells.every((s) => /^:?-+:?$/.test(s))) continue;
        else if (
          table &&
          cells.length === table.length &&
          cells[table.field] &&
          category(cells[table.status])
        )
          add(category(cells[table.status]), line);
        else partial = true;
        continue;
      }
      table = undefined;
      const colon = line.indexOf(":");
      const key = category(colon < 0 ? line : line.slice(0, colon));
      if (key) {
        const rest = colon < 0 ? "" : line.slice(colon + 1).trim();
        current = rest ? undefined : key;
        if (rest) {
          if (/^[\p{L} _-]+(?:,[\p{L} _-]+)+$/u.test(rest))
            rest.split(",").forEach((item) => add(key, item));
          else add(key, rest);
        }
      } else if (current && /^\s*(?:[-*+] |\d+[.)] )/.test(original)) {
        add(current, line);
      } else if (colon > 0 && category(line.slice(colon + 1))) {
        add(category(line.slice(colon + 1)), line.slice(0, colon));
        current = undefined;
      } else {
        current = undefined;
        partial = true;
      }
    }
  }
  const text = raw
    .trim()
    .replace(/^```(?:json|markdown|text)?\s*\n([\s\S]*?)\n```$/i, "$1")
    .trim();
  if (/^[\[{]/.test(text)) {
    try {
      readJSON(JSON.parse(text));
    } catch {
      partial = true;
    }
  } else readLines(text);
  const found = categories.some((c) => groups[c].length);
  return { groups, found, partial: partial || !found };
}

export function importedReport(t, raw, result) {
  const lines = ["FormSaathi AI — " + t.importTitle, t.source, t.importInfo];
  if (result.partial) lines.push(t.fallback);
  for (const key of categories) {
    if (result.groups[key].length)
      lines.push("", t[key], ...result.groups[key].map((s) => "- " + s));
  }
  return [...lines, "", t.original, raw].join("\n");
}
