import React, { useEffect, useState, useRef } from "react";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { privateRenderOptions } from "./recognize";
export default function Preview({ file, t }) {
  const canvas = useRef();
  const [page, set] = useState(1),
    [doc, setDoc] = useState(null),
    [busy, setBusy] = useState(true),
    [bad, fail] = useState(false),
    [src, url] = useState("");
  useEffect(() => {
    if (file.type !== "application/pdf") {
      const path = URL.createObjectURL(file);
      url(path);
      return () => URL.revokeObjectURL(path);
    }
    let task,
      done = false;
    async function load() {
      const pdf = await import("pdfjs-dist");
      pdf.GlobalWorkerOptions.workerSrc = worker;
      const data = await file.arrayBuffer();
      if (done) return;
      task = pdf.getDocument({
        data,
        maxImageSize: 24000000,
        isEvalSupported: false,
        useSystemFonts: true,
      });
      const loaded = await task.promise;
      if (!done) setDoc(loaded);
    }
    load().catch(() => {
      if (!done) fail(true);
    });
    return () => {
      done = true;
      task?.destroy();
    };
  }, [file]);
  const count = doc?.numPages ?? 0;
  useEffect(() => {
    if (!doc) return;
    let done = false,
      render;
    setBusy(true);
    async function draw() {
      const p = await doc.getPage(page);
      const options = await privateRenderOptions(p);
      if (done) return;

      const size = p.getViewport({ scale: 1 });
      const viewport = p.getViewport({
        scale: 1600 / Math.max(size.width, size.height),
      });
      const c = canvas.current;
      c.width = viewport.width;
      c.height = viewport.height;
      render = p.render({
        ...options,
        canvasContext: c.getContext("2d"),
        viewport,
      });
      await render.promise;
      if (!done) setBusy(false);
    }
    draw().catch(() => {
      if (!done) fail(true);
    });
    return () => {
      done = true;
      render?.cancel();
    };
  }, [page, doc]);
  if (bad) return <p role="alert">{t.fail}</p>;
  return src ? (
    <img
      aria-busy={busy}
      onLoad={() => setBusy(false)}
      src={src}
      alt={t.preview}
      onError={() => fail(true)}
    />
  ) : (
    <>
      {count > 1 && (
        <nav aria-label={t.preview} aria-live="polite">
          <button
            aria-label={t.previous}
            disabled={page === 1}
            onClick={() => set(page - 1)}
          >
            ←
          </button>
          {page} / {count}
          <button
            aria-label={t.next}
            disabled={page === count}
            onClick={() => set(page + 1)}
          >
            →
          </button>
        </nav>
      )}
      {busy && <progress aria-label={t.reading} />}
      <canvas
        aria-busy={busy}
        style={{ visibility: busy ? "hidden" : "visible" }}
        role="img"
        aria-label={t.preview + " " + page}
        ref={canvas}
      />
    </>
  );
}
