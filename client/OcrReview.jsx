import Checklist from "./Checklist.jsx";
import Voice from "./Voice";
import { isSignature } from "./validation";
import { fieldReview } from "./fieldReview";
import React, { useState, useEffect } from "react";
import { ListChecks, ScanText } from "lucide-react";
import { recognize } from "./recognize";
import {
  parseDocument,
  correctedLines,
  mergeStructured,
  threshold,
  layoutLines,
} from "./ocrFields";

export default function OcrReview({
  file,
  structured,
  mode,
  t,
  onStep,
  onAvailable,
}) {
  const [source, setSource] = useState(null);
  const [text, setText] = useState("");
  const [page, progress] = useState("");
  const [failed, fail] = useState(false);
  const [show, report] = useState(mode === "filled");
  useEffect(() => {
    const controller = new AbortController();
    let timer;
    function watch(page) {
      if (controller.signal.aborted) return;
      progress(page);
      clearTimeout(timer);
      timer = setTimeout(() => {
        fail(true);
        finish([]);
        controller.abort();
      }, 90000);
    }
    function finish(lines) {
      clearTimeout(timer);
      if (controller.signal.aborted) return;
      const original = mergeStructured(lines, structured);
      setSource(original);
      setText(original.map((l) => l.text).join("\n"));
      const { rows, documents, documentSection } = parseDocument(original);
      onStep(
        mode === "filled" &&
          (rows.length || documents.length || documentSection)
          ? 3
          : 2,
      );
    }
    watch("");
    recognize(file, controller.signal, watch)
      .then(finish)
      .catch(() => {
        if (!controller.signal.aborted) {
          fail(true);
          finish([]);
        }
      });
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [file, structured]);
  const [edited, setEdited] = useState(() => new Set());
  const lines = React.useMemo(
    () =>
      source
        ? layoutLines(
            correctedLines(text, source).map((line, i) => ({
              ...line,
              edited: edited.has(i),
            })),
          )
        : [],
    [text, source, edited],
  );
  const [signed, setSigned] = useState(() => new Set());
  function review() {
    const { rows, documents, documentSection } = parseDocument(lines, signed);
    return fieldReview(rows, documents, t, mode, documentSection);
  }
  const { model, fields } = React.useMemo(review, [lines, signed, t, mode]);
  const available = model.sections.length > 0;
  const supporting = model.sections.find((section) => section.supporting);
  React.useLayoutEffect(() => {
    onAvailable(available);
  }, [available, onAvailable]);
  if (!source)
    return (
      <div role="status">
        <h2>
          {t.reading} {page}
        </h2>
        <progress aria-label={t.reading} />
        <p>{t.private}</p>
      </div>
    );
  const expanded = source;
  function confirmReading(row) {
    const confirmed = expanded.map((l, i) =>
      i === row.index ? { ...l, confidence: 100 } : l,
    );
    setSource(confirmed);
  }
  function confirmSignature(index, checked) {
    setSigned((previous) => {
      const next = new Set(previous);
      if (checked) next.add(index);
      else next.delete(index);
      return next;
    });
  }
  function changeField(row, value) {
    setEdited((old) => new Set(old).add(row.index));
    if (row.signatureConfirmed) confirmSignature(row.index, false);
    const next = lines.map((l) => l.text);
    const separator = /^[^:：_]*_{3,}/u.test(next[row.index]) ? " ___ " : ": ";
    next[row.index] = row.label + separator + value;
    setText(next.join("\n"));
  }
  return (
    <div className="ocr">
      <h2>{t.fields}</h2>
      {fields.length > 0 && <p>{t.ocrInfo}</p>}
      {failed && <p role="alert">{t.ocrFailed}</p>}
      {!failed && !text.trim() && <p role="status">{t.noText}</p>}
      {lines.some((l) => l.confidence < threshold) && (
        <p role="status" className="reading-warning">
          {t.low}
        </p>
      )}
      <details className="transcript">
        <summary>
          <ScanText size={18} />
          {t.extracted}
        </summary>
        <label htmlFor="extracted">{t.editHelp}</label>
        <textarea
          id="extracted"
          rows={8}
          spellCheck={false}
          autoComplete="off"
          value={text}
          onChange={(e) => {
            setSigned(new Set());
            setEdited(new Set());
            setText(e.target.value);
          }}
        />
      </details>
      {!available ? (
        !failed && text.trim() && <h3 role="status">{t.unidentified}</h3>
      ) : (
        <>
          {fields.map(({ row, help }, i) => (
            <div className="field" key={i}>
              <div className="row">
                <label htmlFor={"item-" + i}>{row.label}</label>
                <span
                  aria-live="polite"
                  className={
                    model.items[i].group === "needsReview"
                      ? "uncertain"
                      : row.status
                  }
                >
                  {model.items[i].status}
                </span>
              </div>
              <small className="rule" id={"rule-" + i}>
                {model.items[i].requirement}
              </small>
              {row.options.length ? (
                <select
                  className="choice"
                  id={"item-" + i}
                  value={row.value}
                  aria-required={row.required}
                  aria-invalid={row.status === "invalid"}
                  aria-describedby={"rule-" + i + " hint-" + i}
                  onChange={(e) => changeField(row, e.target.value)}
                >
                  <option value="">{t.choose}</option>
                  {row.value && !row.options.includes(row.value) && (
                    <option disabled value={row.value}>
                      {row.value}
                    </option>
                  )}
                  {row.options.map((option, j) => (
                    <option key={j} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id={"item-" + i}
                  autoComplete="off"
                  spellCheck={false}
                  type={
                    ["email", "confirm"].includes(row.key)
                      ? "email"
                      : row.key === "phone"
                        ? "tel"
                        : "text"
                  }
                  inputMode={
                    /^(age|year of passing|graduation year)$/.test(row.key)
                      ? "numeric"
                      : undefined
                  }
                  placeholder={
                    (row.problem === "signatureReview"
                      ? t.signatureNote
                      : "") ||
                    row.label.match(
                      /dd[./-]mm[./-]yyyy|yyyy[./-]mm[./-]dd|mm[./-]dd[./-]yyyy/i,
                    )?.[0] ||
                    (["email", "confirm"].includes(row.key)
                      ? "name@example.org"
                      : "")
                  }
                  aria-required={row.required}
                  aria-invalid={row.status === "invalid"}
                  aria-describedby={"rule-" + i + " hint-" + i}
                  value={
                    ["missing", "optional"].includes(row.status)
                      ? ""
                      : lines[row.index].edited
                        ? lines[row.index].text
                            .slice(row.label.length)
                            .replace(/^\s*(?:[:：]|_{3,})\s*/u, "")
                        : row.value
                  }
                  onChange={(e) => changeField(row, e.target.value)}
                />
              )}
              <small
                className={row.status === "invalid" ? "error-tip" : ""}
                id={"hint-" + i}
              >
                {help}
              </small>
              {isSignature(row) && row.problem !== "low" && !row.conflict && (
                <label className="signed-check">
                  <input
                    type="checkbox"
                    checked={row.signatureConfirmed}
                    onChange={(e) =>
                      confirmSignature(row.index, e.target.checked)
                    }
                  />
                  {t.signedCheck}
                </label>
              )}
              <Voice
                key={t.code + row.label + row.index}
                t={t}
                field={fields[i]}
                refresh={() => review().fields[i]}
                apply={
                  row.options.length ? null : (value) => changeField(row, value)
                }
              />
              {row.confidence < threshold &&
                expanded[row.index]?.text === lines[row.index].text && (
                  <button
                    className="confirm-entry"
                    onClick={() => confirmReading(row)}
                  >
                    {t.checked}
                  </button>
                )}
            </div>
          ))}
          {!show && supporting && (
            <section>
              <h3>{supporting.title}</h3>
              {supporting.entries.length > 0 && (
                <ul>
                  {supporting.entries.map(({ label }) => (
                    <li key={label}>{label}</li>
                  ))}
                </ul>
              )}
              <small>{t.checkDocs}</small>
            </section>
          )}
          {!show ? (
            <button
              className="primary"
              onClick={() => {
                report(true);
                onStep(3);
                requestAnimationFrame(() =>
                  document
                    .querySelector(".checklist")
                    ?.scrollIntoView({ block: "nearest" }),
                );
              }}
            >
              <ListChecks size={18} />
              {t.verify}
            </button>
          ) : (
            <Checklist model={model} t={t} />
          )}
        </>
      )}
    </div>
  );
}
