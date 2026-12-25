export function buildChecklist(
  rows,
  documents,
  t,
  mode = "filled",
  documentSection,
) {
  const blank =
    mode === "blank" &&
    rows.every((r) => !r.signatureConfirmed && /^[_ .]*$/.test(r.value ?? ""));
  const missing = blank ? t.toFill : t.missing;
  const groups = {
    requiredFields: [],
    invalid: [],
    needsReview: [],
    optional: [],
    completed: [],
  };
  const items = rows.map((row, i) => {
    const { group } = row;
    const item = {
      id: "item-" + i,
      label: row.label,
      hint: row.problem
        ? t[row.problem]
        : row.signatureConfirmed
          ? t.signedNote
          : !blank && group === "requiredFields"
            ? t.fillRequired
            : "",
      requirement: row.optional
        ? t.optional
        : row.required
          ? t.required
          : t.unspecified,
      group,
      status: group === "requiredFields" ? missing : t[group],
    };
    groups[group].push(item);
    return item;
  });
  const totals = [
    [t.completed, groups.completed.length],
    [missing, groups.requiredFields.length],
    [t.invalid, groups.invalid.length],
    [t.needsReview, groups.needsReview.length],
  ].map(([label, n]) => label + " · " + n);
  const sections = Object.entries(groups)
    .filter(([, entries]) => entries.length)
    .map(([key, entries]) => ({
      title: blank && key === "requiredFields" ? t.fieldsToFill : t[key],
      entries,
    }));
  if (documents.length || documentSection)
    sections.push({
      title:
        documentSection &&
        /[*＊∗✱✳]|\b(?:required|mandatory|optional|if applicable)\b/i.test(
          documentSection,
        )
          ? documentSection
          : t.documents,
      supporting: true,
      entries: documents.map((label) => ({ label })),
    });
  const counts = [
    t.applicable + " · " + (rows.length - groups.optional.length),
    t.optionalBlank + " · " + groups.optional.length,
    t.documents + " · " + documents.length,
  ];
  const nextSteps = [
    groups.invalid.length || groups.needsReview.length ? t.fixIssues : "",
    groups.requiredFields.length ? t.note : "",
    groups.completed.length &&
    groups.optional.length + groups.completed.length === rows.length
      ? t.ready
      : "",
    documents.length || documentSection ? t.checkDocs : "",
    t.sourceHelp,
  ].filter(Boolean);
  return { totals, counts, sections, items, nextSteps };
}

export function checklistText(model, t, source) {
  return [
    "FormSaathi AI — " + t.report,
    source,
    t.applicationFields,
    ...model.counts,
    ...model.totals,
    ...model.sections.flatMap(({ title, entries }) => [
      "",
      title,
      ...entries.map(
        (item) => "- " + [item.label, item.hint].filter(Boolean).join(" — "),
      ),
    ]),
    "",
    ...model.nextSteps,
  ].join("\r\n");
}
