import React, { useState } from "react";
import { Download } from "lucide-react";

export default function DownloadText({ t, filename, content }) {
  const [failed, setFailed] = useState(false);
  function download() {
    let url;
    const link = document.createElement("a");
    try {
      url = URL.createObjectURL(
        new Blob(["\uFEFF", content], { type: "text/plain;charset=utf-8" }),
      );
      link.href = url;
      link.download = filename;
      document.body.append(link);
      link.click();
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      link.remove();
      if (url) setTimeout(() => URL.revokeObjectURL(url), 30000);
    }
  }
  return (
    <>
      <button className="primary" onClick={download}>
        <Download size={18} />
        {t.download}
      </button>
      {failed && <p role="alert">{t.saveFailed}</p>}
      <details className="copy" open={failed || undefined}>
        <summary>{t.saveCopy}</summary>
        <textarea
          aria-label={t.saveCopy}
          readOnly
          rows={7}
          value={content}
          onFocus={(e) => e.target.select()}
        />
      </details>
    </>
  );
}
