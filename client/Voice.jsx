import React, { useState, useLayoutEffect, useRef } from "react";
import { Mic, Volume2, Square } from "lucide-react";
import { documentSpeech, fieldSpeech, hasEntry, speechAccess } from "./speech";

let stopReading;
// Prime asynchronous browser voice discovery. Recheck the list on every click.
try {
  window.speechSynthesis?.getVoices?.();
} catch {
  /* Voice is optional. */
}

function useReader(t, identity, value, status, help) {
  const [reading, setReading] = useState(false);
  const [warning, warn] = useState("");
  const active = useRef(null);
  useLayoutEffect(() => {
    warn("");
    return () => active.current?.();
  }, [t, identity, value, status, help]);

  function play(text) {
    stopReading?.();
    warn("");
    const locale = t.code + "-IN";
    try {
      const speech = window.speechSynthesis;
      const voices = (speech?.getVoices() || []).filter(
        (v) => v.lang.toLowerCase().split(/[-_]/)[0] === t.code,
      );
      if (!voices.length || !window.SpeechSynthesisUtterance)
        return warn(t.voiceSilent);
      const message = new SpeechSynthesisUtterance(text);
      message.voice =
        voices.find((v) => v.localService && v.lang === locale) ||
        voices.find((v) => v.localService) ||
        voices.find((v) => v.lang === locale) ||
        voices[0];
      message.lang = message.voice.lang;
      function finish() {
        if (active.current !== stop) return;
        message.onend = message.onerror = null;
        window.removeEventListener("pagehide", stop);
        document.removeEventListener("visibilitychange", hide);
        active.current = null;
        if (stopReading === stop) stopReading = null;
        setReading(false);
      }
      function stop() {
        finish();
        speech.cancel();
      }
      function hide() {
        if (document.hidden) stop();
      }
      active.current = stopReading = stop;
      window.addEventListener("pagehide", stop);
      document.addEventListener("visibilitychange", hide);
      message.onend = finish;
      message.onerror = (e) => {
        if (active.current !== stop) return;
        finish();
        warn(
          ["language-unavailable", "voice-unavailable"].includes(e.error)
            ? t.voiceSilent
            : t.voiceFailed,
        );
      };
      setReading(true);
      speech.speak(message);
    } catch {
      active.current?.();
      warn(t.voiceFailed);
    }
  }
  return { reading, warning, play, stop: () => active.current?.() };
}

function Speaker({ t, reader, title, onRead }) {
  const action = reader.reading ? t.voiceStop : title;
  return (
    <button
      type="button"
      title={action}
      aria-label={action}
      onClick={reader.reading ? reader.stop : onRead}
    >
      {reader.reading ? (
        <Square size={18} aria-hidden="true" />
      ) : (
        <Volume2 size={18} aria-hidden="true" />
      )}
    </button>
  );
}

export function DocumentVoice({ entries, t }) {
  const text = documentSpeech(entries, t);
  const reader = useReader(t, text);
  return (
    <div className="voice">
      <Speaker
        t={t}
        reader={reader}
        title={t.voiceDocs}
        onRead={() => reader.play(text)}
      />
      {reader.warning && <small role="status">{reader.warning}</small>}
    </div>
  );
}

export default function Voice({ t, field, refresh, apply }) {
  const [open, setOpen] = useState(false);
  const { row, item, help } = field;
  const access = speechAccess(row);
  const label = access === "secret" ? t.voiceSecret : item.label;
  const reader = useReader(t, label, row.value, item.status, help);
  const canDictate = apply && access !== "secret";
  function read(includePrivate) {
    // Re-run the full review, including checks that depend on other fields.
    const current = refresh();
    if (current) reader.play(fieldSpeech(current, t, includePrivate));
  }
  return (
    <div className="voice">
      {canDictate && (
        <button
          type="button"
          title={t.voiceMic}
          aria-label={t.voiceMic + " — " + label}
          onClick={() => {
            stopReading?.();
            setOpen(true);
          }}
        >
          <Mic size={18} aria-hidden="true" />
        </button>
      )}
      <Speaker
        t={t}
        reader={reader}
        title={t.voiceRead + " — " + label}
        onRead={() => read(false)}
      />
      {access === "private" && hasEntry(row) && (
        <button
          className="hear-value"
          type="button"
          aria-label={t.voiceHear + " — " + label}
          onClick={() => read(true)}
        >
          {t.voiceHear}
        </button>
      )}
      {reader.warning && <small role="status">{reader.warning}</small>}
      {open && canDictate && (
        <Dictation
          {...{ t, label, apply }}
          replacing={hasEntry(row)}
          close={() => setOpen(false)}
        />
      )}
    </div>
  );
}

function micError(code, t) {
  if (
    [
      "not-allowed",
      "service-not-allowed",
      "NotAllowedError",
      "SecurityError",
    ].includes(code)
  )
    return t.voiceDenied;
  if (["audio-capture", "NotFoundError", "NotReadableError"].includes(code))
    return t.voiceHardware;
  if (code === "network") return t.voiceNetwork;
  if (
    [
      "language-not-supported",
      "NotSupportedError",
      "service-unavailable",
    ].includes(code)
  )
    return t.voiceUnavailable;
  return t.voiceRetry;
}

function Dictation({ t, label, apply, replacing, close }) {
  const Recognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;
  const dialog = useRef(null),
    session = useRef(null);
  const [draft, write] = useState("");
  const [error, fail] = useState(Recognition ? "" : t.voiceUnavailable);
  const [phase, setPhase] = useState("idle");
  const busy = phase !== "idle";

  function release() {
    const current = session.current;
    if (!current) return;
    session.current = null;
    clearTimeout(current.timer);
    // Ignore callbacks from a stopped session, including delayed browser errors.
    try {
      if (current.mic.abort) current.mic.abort();
      else current.mic.stop?.();
    } catch {
      /* Already stopped. */
    }
  }
  useLayoutEffect(() => {
    const node = dialog.current;
    function leave() {
      release();
      close();
    }
    function hide() {
      if (document.hidden) leave();
    }
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", hide);
    node.showModal();
    return () => {
      window.removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", hide);
      release();
      node.close();
    };
  }, []);

  function start() {
    if (session.current) return;
    fail("");
    try {
      const mic = new Recognition();
      const current = { mic };
      session.current = current;
      mic.lang = t.code + "-IN";
      mic.continuous = false;
      mic.interimResults = false;
      function finish(reason) {
        if (session.current !== current) return;
        release();
        setPhase("idle");
        fail(reason);
      }
      mic.onresult = (e) => {
        if (session.current !== current) return;
        const result = e.results?.[e.resultIndex ?? 0];
        if (result?.isFinal === false) return;
        const words = result?.[0]?.transcript?.replace(/[\r\n]+/g, " ").trim();
        if (words) write((old) => [old, words].filter(Boolean).join(" "));
        finish(words ? "" : t.voiceRetry);
      };
      mic.onerror = (e) => finish(micError(e.error, t));
      mic.onend = () => finish(t.voiceRetry);
      current.stop = () => {
        // stop() may deliver a final result asynchronously. Do not leave the
        // draft locked indefinitely in browsers that never dispatch onend.
        setPhase("stopping");
        current.timer = setTimeout(() => finish(t.voiceRetry), 1500);
        try {
          mic.stop();
        } catch {
          finish(t.voiceRetry);
        }
      };
      setPhase("listening");
      mic.start();
    } catch (e) {
      release();
      setPhase("idle");
      fail(micError(e.name, t));
    }
  }
  return (
    <dialog
      className="dictation"
      ref={dialog}
      aria-labelledby="voice-title"
      onCancel={close}
      onClose={close}
    >
      <h3 id="voice-title">
        {t.voiceMic} · {label}
      </h3>
      {Recognition && (
        <>
          <p>{t.voiceNotice}</p>
          <button
            type="button"
            disabled={phase === "stopping"}
            onClick={busy ? () => session.current?.stop() : start}
          >
            {busy ? t.voiceStop : t.voiceStart}
          </button>
        </>
      )}
      <p role="status">
        {phase === "stopping" ? t.voiceStopping : busy ? t.voiceActive : error}
      </p>
      <label>
        {t.voiceReview}
        <input
          autoComplete="off"
          spellCheck={false}
          disabled={busy}
          value={draft}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      {draft.length > 500 && <p role="alert">{draft.length} / 500</p>}
      {replacing && <p id="voice-replace">{t.voiceReplace}</p>}
      <div className="voice">
        <button
          type="button"
          disabled={busy || !draft.trim() || draft.length > 500}
          aria-describedby={replacing ? "voice-replace" : undefined}
          onClick={() => {
            apply(draft.trim());
            close();
          }}
        >
          {t.voiceUse}
        </button>
        <button type="button" onClick={close}>
          {t.close}
        </button>
      </div>
    </dialog>
  );
}
