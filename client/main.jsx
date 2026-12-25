import Checklist from "./Checklist.jsx";
import { fieldReview } from "./fieldReview";
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Languages,
  ChevronDown,
  FileCheck2,
  FileText,
  FilePenLine,
  CloudUpload,
  ShieldCheck,
  ArrowRight,
  Sparkles,
  X,
  ArrowLeft,
} from "lucide-react";
import "@fontsource-variable/manrope";
import "./style.css";
import { languages } from "./lang";
import { acceptsUpload } from "./fileType";
import { useBrowserChecks, inspectInBrowser } from "./browserUpload";
import sample from "./sample.json";
import { keys, sampleRows } from "./check";

import Preview from "./Preview";
import Voice from "./Voice";
import OcrReview from "./OcrReview";
import ManualImport from "./ManualImport";
import art from "./art.svg";

function App() {
  const [lang, language] = useState(0),
    t = languages[lang];
  const [mode, choose] = useState("blank"),
    [doc, open] = useState(null),
    [values, edit] = useState({}),
    [show, report] = useState(false);
  const [busy, loading] = useState(false),
    [error, warn] = useState(""),
    [drag, hover] = useState(false);
  const [requestedStep, setStep] = useState(1);
  const [canCheck, setCanCheck] = useState(false);
  const step = canCheck ? requestedStep : Math.min(requestedStep, 2);
  const replaceInput = useRef();
  const dialog = useRef(),
    input = useRef(),
    result = useRef();
  useEffect(() => {
    document.documentElement.lang = t.code;
  }, [t]);
  useEffect(() => {
    const clearHash = () => {
      if (location.hash)
        history.replaceState(null, "", location.pathname + location.search);
    };
    clearHash();
    return clearHash;
  }, [doc]);
  function start(file, fields, connected) {
    open({ file, connected, id: crypto.randomUUID() });
    setCanCheck(!file);
    setStep(file ? 1 : mode === "filled" ? 3 : 2);
    edit(fields);
    report(mode === "filled");
    warn("");
    window.scrollTo(0, 0);
  }
  async function upload(file) {
    if (!file || busy) return;
    if (!acceptsUpload(file.name, file.type)) return warn("unsupported");
    if (file.size > 10485760) return warn("large");
    if (!file.size) return warn("fail");
    loading(true);
    warn("");
    try {
      if (await useBrowserChecks()) {
        const fields = await inspectInBrowser(file);
        if (!fields) return warn("fail");
        return start(file, fields, false);
      }
      const form = new FormData();
      form.append("document", file, "document");
      const response = await fetch("/api/review?local=1&mode=" + mode, {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(45000),
        headers: { "X-FormSaathi": "local" },
        body: form,
      });
      if (!response.ok)
        return warn(
          response.status === 413
            ? "large"
            : [400, 422].includes(response.status)
              ? "fail"
              : "offline",
        );
      const data = await response.json();
      start(file, data.fields, data.connected);
    } catch {
      warn("offline");
    } finally {
      loading(false);
    }
  }
  function review() {
    const rows = sampleRows(values, doc && !doc.file ? keys : []).map(
      (row) => ({ ...row, label: t[row.key] }),
    );
    return fieldReview(rows, [], t, mode);
  }
  const { model, fields } = review();
  const status = doc?.file ? t.manual : t.demo;
  const developer =
    new URLSearchParams(location.search).get("mode") === "developer";
  return (
    <>
      <header>
        <div className="wrap row">
          <div className="brand">
            <i>
              <FileCheck2 size={26} />
            </i>
            FormSaathi <b>AI</b>
          </div>
          <nav>
            <button className="help" onClick={() => dialog.current.showModal()}>
              {t.how}
            </button>
            <label className="lang">
              <Languages size={18} />
              {["English", "हिन्दी", "తెలుగు"][lang]}
              <ChevronDown size={15} />
              <select
                aria-label={t.language}
                value={lang}
                onChange={(e) => language(+e.target.value)}
              >
                {["English", "हिन्दी", "తెలుగు"].map((l, i) => (
                  <option key={l} value={i}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
          </nav>
        </div>
      </header>
      <dialog ref={dialog} aria-labelledby="how-heading">
        <div className="row">
          <h2 id="how-heading">{t.how}</h2>
          <button aria-label={t.close} onClick={() => dialog.current.close()}>
            <X />
          </button>
        </div>
        <ol>
          {[t.help, t.review, t.finish].map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        <p>{t.privacy}</p>
      </dialog>
      <main className="wrap">
        {!doc ? (
          <>
            <section className="hero">
              <div>
                <strong className="badge">
                  <Sparkles size={16} fill="currentColor" />
                  {t.kicker}
                </strong>
                <h1>
                  {t.title}
                  <br />
                  <span>{t.accent}</span>
                </h1>
                <p>{t.intro}</p>
              </div>
              <img src={art} alt="" />
            </section>
            <section className="card upload">
              <div className="row">
                <h2>{t.upload}</h2>
                <div className="tabs">
                  {["blank", "filled"].map((m, i) => (
                    <button
                      disabled={busy}
                      key={m}
                      aria-pressed={mode === m}
                      onClick={() => choose(m)}
                    >
                      {i ? <FilePenLine /> : <FileText />}
                      {t[m]}
                    </button>
                  ))}
                </div>
              </div>
              <div
                className={"drop " + (drag ? "over" : "")}
                onDragOver={(e) => {
                  e.preventDefault();
                  hover(true);
                }}
                onDragLeave={() => hover(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  hover(false);
                  upload(e.dataTransfer.files[0]);
                }}
              >
                <i>
                  <CloudUpload size={32} />
                </i>
                <div>
                  <strong role="status">{busy ? t.wait : t.drop}</strong>
                  <small>{t.size}</small>
                </div>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => input.current.click()}
                >
                  {t.browse}
                </button>
                <input
                  hidden
                  ref={input}
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg"
                  onChange={(e) => {
                    upload(e.target.files[0]);
                    e.target.value = "";
                  }}
                />
              </div>
              {error && <p role="alert">{t[error]}</p>}
              <div className="row foot">
                <span>
                  <ShieldCheck size={18} />
                  {t.private}
                </span>
                <button
                  disabled={busy}
                  onClick={() =>
                    start(null, mode === "filled" ? sample : {}, false)
                  }
                >
                  {t.try}
                  <ArrowRight size={17} />
                </button>
              </div>
            </section>
            <p className="privacy">{t.privacy}</p>
          </>
        ) : (
          <>
            <div className="row top">
              <button
                disabled={busy}
                onClick={() => {
                  open(null);
                  edit({});
                  warn("");
                  setStep(1);
                  window.scrollTo(0, 0);
                }}
              >
                <ArrowLeft size={18} />
                {t.back}
              </button>
              <strong className={"badge" + (doc.file ? "" : " sample-label")}>
                {status}
              </strong>
              <button
                disabled={busy}
                onClick={() => replaceInput.current.click()}
              >
                {busy ? t.wait : t.replace}
              </button>
              <input
                hidden
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                ref={replaceInput}
                onChange={(e) => {
                  upload(e.target.files[0]);
                  e.target.value = "";
                }}
              />
            </div>
            {error && <p role="alert">{t[error]}</p>}
            <ol className="journey">
              {[t.uploadStep, t.reviewStep, t.checklistStep].map((name, i) => (
                <li
                  key={i}
                  aria-current={step === i + 1 ? "step" : undefined}
                  className={step >= i + 1 ? "active" : ""}
                >
                  <button
                    disabled={i === 2 && !canCheck}
                    onClick={() => {
                      if (i === 2 && !document.querySelector(".checklist"))
                        document.querySelector(".grid .primary")?.click();
                      const target = [
                        ".preview",
                        ".grid > section:nth-child(2)",
                        ".checklist",
                      ][i];
                      setStep(i + 1);
                      const panel = document.querySelector(target);
                      if (panel) panel.focus();
                      else
                        requestAnimationFrame(() =>
                          document.querySelector(target)?.focus(),
                        );
                    }}
                  >
                    <b>{i + 1}</b>
                    {name}
                  </button>
                </li>
              ))}
            </ol>
            <div className="grid" key={doc.id}>
              <section
                className="card preview"
                tabIndex={0}
                aria-label={t.preview}
              >
                <h2>{t.preview}</h2>
                <small>{t.refreshNote}</small>
                {doc.file ? (
                  <Preview file={doc.file} t={t} />
                ) : (
                  <article>
                    <strong>{t.sample}</strong>
                    {keys.map((k) => (
                      <div key={k}>
                        <small>{t[k]}</small>
                        {(mode === "filled" && sample[k]) || "—"}
                      </div>
                    ))}
                  </article>
                )}
              </section>
              <section className="card" tabIndex={-1} aria-label={t.fields}>
                {doc.file ? (
                  <OcrReview
                    file={doc.file}
                    structured={values}
                    mode={mode}
                    t={t}
                    onStep={setStep}
                    onAvailable={setCanCheck}
                  />
                ) : (
                  <>
                    <h2>
                      {t.fields} · {t[mode]}
                    </h2>
                    <p>{mode === "filled" ? t.review : t.guide}</p>
                    {fields.map(({ row: { key: k }, help }, i) => (
                      <div className="field" key={k}>
                        <label htmlFor={"item-" + i}>{t[k]}</label>{" "}
                        <small id={"rule-" + i} aria-live="polite">
                          {t.required} · {model.items[i].status}
                        </small>
                        <input
                          id={"item-" + i}
                          spellCheck={false}
                          maxLength={500}
                          autoComplete="off"
                          value={values[k] || ""}
                          aria-required="true"
                          aria-describedby={"rule-" + i + " hint-" + i}
                          onChange={(e) =>
                            edit({ ...values, [k]: e.target.value })
                          }
                          aria-invalid={model.items[i].group === "invalid"}
                        />
                        <small
                          id={"hint-" + i}
                          className={
                            model.items[i].group === "invalid"
                              ? "error-tip"
                              : ""
                          }
                        >
                          {help}
                        </small>
                        <Voice
                          key={t.code}
                          t={t}
                          field={fields[i]}
                          refresh={() => review().fields[i]}
                          apply={(value) => edit({ ...values, [k]: value })}
                        />
                      </div>
                    ))}
                    {!show && (
                      <button
                        className="primary"
                        onClick={() => {
                          report(true);
                          setStep(3);
                          requestAnimationFrame(() =>
                            result.current?.scrollIntoView(),
                          );
                        }}
                      >
                        {t.verify}
                      </button>
                    )}
                    {show && (
                      <div ref={result}>
                        <Checklist model={model} t={t} demo />
                      </div>
                    )}
                  </>
                )}
              </section>
            </div>
          </>
        )}
        {developer && (!doc || doc.file) && (
          <>
            <h2 className="dev-heading">Developer/Test Mode</h2>
            <ManualImport t={t} />
          </>
        )}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
