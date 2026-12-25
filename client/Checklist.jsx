import React from "react";
import DownloadText from "./DownloadText.jsx";
import { DocumentVoice } from "./Voice";
import { checklistText } from "./checklist";

export default function Checklist({ model, t, demo = false }) {
  const source = demo ? t.demo : t.manual;
  return (
    <div className="result checklist" tabIndex={-1} aria-label={t.report}>
      <h2>{t.report}</h2>
      <small>{source}</small>
      <h3>{t.applicationFields}</h3>
      <p className="counts">{model.counts.join("  /  ")}</p>
      <div className="totals" aria-live="polite">
        {model.totals.map((total) => (
          <strong key={total}>{total}</strong>
        ))}
      </div>
      {model.sections.map(({ title, entries, supporting }) => (
        <section key={title}>
          <h3>{title}</h3>
          {supporting && <DocumentVoice entries={entries} t={t} />}
          <ul>
            {entries.map(({ id, label, hint }, i) => (
              <li key={i}>
                {id ? <a href={"#" + id}>{label}</a> : label}
                {hint && " — " + hint}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {model.nextSteps.map((line) => (
        <p key={line}>{line}</p>
      ))}
      <DownloadText
        t={t}
        filename={demo ? "FormSaathi-demo.txt" : "FormSaathi-local-review.txt"}
        content={checklistText(model, t, source)}
      />
    </div>
  );
}
