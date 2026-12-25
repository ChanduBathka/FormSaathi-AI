import React, { useState } from "react";
import { ClipboardPaste } from "lucide-react";
import DownloadText from "./DownloadText.jsx";
import { categories, parsePatram, importedReport } from "./patram";

export default function ManualImport({ t }) {
  const [raw, setRaw] = useState("");
  const [result, setResult] = useState(null);
  function update(value) {
    setRaw(value);
    setResult(null);
  }
  return (
    <section className="card manual-import" aria-labelledby="import-title">
      <h2 id="import-title">{t.importTitle}</h2>
      <p>{t.importInfo}</p>
      <label htmlFor="response">{t.paste}</label>
      <textarea
        id="response"
        rows="6"
        spellCheck={false}
        autoComplete="off"
        value={raw}
        onChange={(e) => update(e.target.value)}
      />
      <div className="import-actions">
        <button
          className="primary"
          disabled={!raw.trim()}
          onClick={() => setResult(parsePatram(raw))}
        >
          <ClipboardPaste size={18} />
          {t.importAction}
        </button>
        {raw && <button onClick={() => update("")}>{t.clear}</button>}
      </div>
      {result && (
        <div className="result">
          <strong role="status">{t.source}</strong>
          {result.partial && <p>{t.fallback}</p>}
          {categories
            .filter((key) => result.groups[key].length)
            .map((key) => (
              <div key={key}>
                <h3>{t[key]}</h3>
                <ul>
                  {result.groups[key].map((text, i) => (
                    <li key={i}>{text}</li>
                  ))}
                </ul>
              </div>
            ))}
          <details open={result.partial}>
            <summary>{t.original}</summary>
            <pre>{raw}</pre>
          </details>
          <p>{t.contains}</p>
          <DownloadText
            t={t}
            filename="FormSaathi-Patram-manual.txt"
            content={importedReport(t, raw, result)}
          />
        </div>
      )}
    </section>
  );
}
