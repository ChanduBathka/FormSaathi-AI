import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { mergePageLayers } from "./ocrFields";

// A PDF can contain a visible drawing of a password widget even though
// the structured field reader ignores its value. Exclude that drawing
// from both the preview and the pixels that Tesseract receives.
export async function privateRenderOptions(page) {
  const { OPS, AnnotationMode } = await import("pdfjs-dist");
  const annotations = await page.getAnnotations().catch(() => null);
  if (!annotations) return { annotationMode: AnnotationMode.DISABLE };
  const hidden = new Set(
    annotations.filter((a) => a.password).map((a) => a.id),
  );
  if (!hidden.size) return {};
  let skip = false;
  return {
    operationsFilter(index, { fnArray, argsArray }) {
      const op = fnArray[index];
      if (op === OPS.beginAnnotation) skip = hidden.has(argsArray[index][0]);
      const draw = !skip;
      if (op === OPS.endAnnotation) skip = false;
      return draw;
    },
  };
}

async function nativeLines(page, signal) {
  const { items } = await page.getTextContent();
  signal.throwIfAborted();
  const lines = [];
  const printed = new Set();
  let text = "",
    lastY,
    lastX;
  function flush() {
    if (text.trim()) lines.push({ text: text.trim(), confidence: 100 });
    text = "";
  }
  for (const item of items) {
    if (typeof item.str !== "string") continue;
    // PDF.js can represent the entire gap between columns as one synthetic
    // space. Measure from the last visible glyph, not the end of that gap.
    if (!item.str.trim()) {
      if (item.hasEOL) flush();
      else if (text && !text.endsWith(" ")) text += " ";
      continue;
    }
    const [, , , , x, y] = item.transform;
    // Some PDF generators draw the same glyph run twice to simulate bold.
    // Match only an exact overprint on this page, never just the field name.
    const position = JSON.stringify([item.transform, item.width, item.str]);
    if (printed.has(position)) continue;
    printed.add(position);
    if (text && Math.abs(y - lastY) > Math.max(3, item.height * 0.55)) flush();
    // Keep column boundaries while leaving normal spaces within a label intact.
    if (text && x - lastX > Math.max(20, item.height * 2))
      text = text.trimEnd() + "\t";
    else if (text && x - lastX > 2 && !text.endsWith(" ")) text += " ";
    text += item.str;
    lastY = y;
    lastX = x + item.width;
    if (item.hasEOL) flush();
  }
  flush();
  return lines;
}

function scanLine(line) {
  const text = line.text.trim();
  const words = line.words;
  // Only restore spacing when every recognized token agrees with the line.
  if (words.map((word) => word.text).join(" ") !== text) return text;
  return words
    .map(({ bbox, text }, i) => {
      if (!i) return text;
      const previous = words[i - 1].bbox;
      const gap = bbox && previous && bbox.x0 - previous.x1;
      return (
        (gap > Math.max(20, 2 * (bbox?.y1 - bbox?.y0)) ? "\t" : " ") + text
      );
    })
    .join("");
}

function imageCanvas(image) {
  const canvas = document.createElement("canvas");
  const scale = Math.min(2, 2600 / Math.max(image.width, image.height));
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export async function recognize(file, signal, progress) {
  let worker, task, render;
  function stop() {
    render?.cancel();
    task?.destroy();
    worker?.terminate();
    worker = task = render = null;
  }
  signal.addEventListener("abort", stop);
  try {
    const lines = [];
    async function read(canvas) {
      const scanned = [];
      if (!worker) {
        const { createWorker } = await import("tesseract.js");
        signal.throwIfAborted();
        const base = location.origin + "/ocr";
        worker = await createWorker("eng", 1, {
          workerPath: base + "/worker.min.js",
          workerBlobURL: false,
          corePath: base,
          langPath: base,
          cacheMethod: "none",
          errorHandler: () => {},
        });
        signal.throwIfAborted();
        await worker.setParameters({ tessedit_pageseg_mode: "6" });
      }
      signal.throwIfAborted();
      const { data } = await worker.recognize(
        canvas,
        {},
        { blocks: true, text: true },
      );
      signal.throwIfAborted();
      for (const block of data.blocks || [])
        for (const paragraph of block.paragraphs)
          for (const line of paragraph.lines) {
            const text = scanLine(line);
            if (!text) continue;
            const confidence = Math.min(
              line.confidence ?? 0,
              ...line.words.map((w) => w.confidence ?? 0),
            );
            scanned.push({ text, confidence });
          }
      if (!scanned.length && data.text.trim())
        for (const text of data.text.trim().split("\n"))
          scanned.push({ text, confidence: 0 });
      canvas.width = canvas.height = 0;
      return scanned;
    }
    if (file.type === "application/pdf") {
      const pdf = await import("pdfjs-dist");
      pdf.GlobalWorkerOptions.workerSrc = pdfWorker;
      const data = await file.arrayBuffer();
      signal.throwIfAborted();
      task = pdf.getDocument({
        data,
        maxImageSize: 24000000,
        stopAtErrors: true,
        isEvalSupported: false,
        useSystemFonts: true,
      });
      const doc = await task.promise;
      for (let n = 1; n <= doc.numPages; n++) {
        progress(n + " / " + doc.numPages);
        const page = await doc.getPage(n);
        signal.throwIfAborted();
        if (n > 1) lines.push({ text: "", confidence: 100 });
        const textLayer = await nativeLines(page, signal).catch(() => []);
        const native = textLayer.filter((line) => !line.text.includes("�"));
        signal.throwIfAborted();
        if (native.length && native.length === textLayer.length) {
          const operators = await page.getOperatorList();
          signal.throwIfAborted();
          const image = operators.fnArray.some((op) =>
            [
              pdf.OPS.paintImageXObject,
              pdf.OPS.paintInlineImageXObject,
            ].includes(op),
          );
          if (!image) {
            for (const line of native) lines.push(line);
            page.cleanup();
            continue;
          }
        }
        const size = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({
          scale: 2400 / Math.max(size.width, size.height),
        });
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const options = await privateRenderOptions(page);
        signal.throwIfAborted();
        render = page.render({
          ...options,
          canvasContext: canvas.getContext("2d"),
          viewport,
        });
        await render.promise;
        render = null;
        for (const line of mergePageLayers(native, await read(canvas)))
          lines.push(line);
        page.cleanup();
      }
    } else {
      const image = await createImageBitmap(file);
      const canvas = imageCanvas(image);
      image.close();
      signal.throwIfAborted();
      return await read(canvas);
    }
    return lines;
  } finally {
    signal.removeEventListener("abort", stop);
    stop();
  }
}
