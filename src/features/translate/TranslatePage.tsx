import { useEffect, useState } from "react";
import { ArrowLeftRight, ArrowRight, Check, ClipboardPaste, Copy, KeyRound, Languages, LoaderCircle, Settings2, Trash2 } from "lucide-react";
import { useTranslation } from "../../i18n";
import {
  copyTranslation,
  deleteTranslationSecret,
  hasTranslationSecret,
  readClipboardText,
  saveTranslationSecret,
  translateText,
  type TranslateDirection,
} from "./api";
import "./TranslatePage.css";

export function TranslatePage({ onOpenSettings }: { onOpenSettings: () => void }) {
  const t = useTranslation();
  const [source, setSource] = useState("auto");
  const [target, setTarget] = useState("en");
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [hasSecret, setHasSecret] = useState(true);
  const [showKeyPanel, setShowKeyPanel] = useState(false);
  const [keyDraft, setKeyDraft] = useState("");
  const [keySaved, setKeySaved] = useState(false);

  useEffect(() => {
    void hasTranslationSecret().then(setHasSecret).catch(() => setHasSecret(true));
  }, []);

  const saveKey = async () => {
    const secret = keyDraft.trim();
    if (!secret) {
      return;
    }
    try {
      await saveTranslationSecret(secret);
      setHasSecret(true);
      setKeySaved(true);
      setKeyDraft("");
      setShowKeyPanel(false);
      setError("");
      window.setTimeout(() => setKeySaved(false), 1600);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  };

  const directions: { value: TranslateDirection; label: string }[] = [
    { value: "auto", label: t.translatePage.auto },
    { value: "zh", label: "简体中文" },
    { value: "zh-TW", label: "繁體中文" },
    { value: "en", label: "English" },
    { value: "ja", label: "日本語" },
    { value: "ko", label: "한국어" },
    { value: "fr", label: "Français" },
    { value: "de", label: "Deutsch" },
    { value: "es", label: "Español" },
    { value: "ru", label: "Русский" },
    { value: "pt", label: "Português" },
    { value: "it", label: "Italiano" },
    { value: "ar", label: "العربية" },
    { value: "th", label: "ไทย" },
    { value: "vi", label: "Tiếng Việt" },
  ];

  const run = async () => {
    if (!input.trim() || loading) {
      return;
    }
    setLoading(true);
    setError("");
    try {
      const result = await translateText(input, target, source === "auto" ? undefined : source);
      setOutput(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      setOutput("");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="translate-page">
      <header className="translate-page__head">
        <div className="translate-page__title">
          <h2>{t.translatePage.title}</h2>
          <Languages size={13} strokeWidth={2} aria-hidden="true" />
        </div>
        <div className="translate-lang-row">
          <select className="translate-lang" aria-label="source" value={source} onChange={(event) => setSource(event.target.value)}>
            <option value="auto">{t.translatePage.auto}</option>
            {directions.filter((item) => item.value !== "auto").map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>
          <button
            className="translate-swap"
            type="button"
            aria-label="切换语言"
            title="切换语言"
            onClick={() => {
              const nextSource = target;
              const nextTarget = source === "auto" ? (target === "en" ? "zh" : "en") : source;
              setSource(nextSource);
              setTarget(nextTarget);
            }}
          >
            <ArrowLeftRight size={12} strokeWidth={2.2} />
          </button>
          <select className="translate-lang" aria-label="target" value={target} onChange={(event) => setTarget(event.target.value)}>
            {directions.filter((item) => item.value !== "auto").map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>
        </div>
        <button
          className={`translate-chip translate-chip--icon${showKeyPanel ? " translate-chip--on" : ""}`}
          type="button"
          title={t.translatePage.keyLabel}
          aria-label={t.translatePage.keyLabel}
          aria-pressed={showKeyPanel}
          onClick={() => setShowKeyPanel((value) => !value)}
        >
          <Settings2 size={11} strokeWidth={2} />
        </button>
      </header>

      {showKeyPanel ? (
        <div className="translate-page__key-panel">
          <span className="translate-page__key-label">
            <KeyRound size={11} strokeWidth={2} aria-hidden="true" />
            {hasSecret ? t.translatePage.keyReplace : t.translatePage.needKey}
          </span>
          <div className="translate-page__key-row">
            <input
              className="translate-page__key-input"
              type="password"
              value={keyDraft}
              placeholder={t.translatePage.keyPlaceholder}
              onChange={(event) => setKeyDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  void saveKey();
                }
              }}
            />
            <button className="translate-action translate-action--primary" type="button" onClick={() => void saveKey()}>
              {t.translatePage.saveKey}
            </button>
            {hasSecret && (
              <button
                className="translate-action"
                type="button"
                title={t.translatePage.clearKey}
                aria-label={t.translatePage.clearKey}
                onClick={async () => {
                  await deleteTranslationSecret();
                  setHasSecret(false);
                }}
              >
                <Trash2 size={11} strokeWidth={2} />
              </button>
            )}
          </div>
          {keySaved && <span className="translate-page__key-saved">{t.translatePage.keySaved}</span>}
        </div>
      ) : !hasSecret ? (
        <div className="translate-page__notice">
          <span>{t.translatePage.needKey}</span>
          <button type="button" onClick={onOpenSettings}>
            {t.translatePage.openSettings}
          </button>
        </div>
      ) : null}

      <textarea
        className="translate-page__input"
        value={input}
        placeholder={t.translatePage.placeholder}
        onChange={(event) => setInput(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            void run();
          }
        }}
      />

      <div className="translate-page__actions">
        <button
          type="button"
          className="translate-action"
          onClick={async () => {
            try {
              const text = await readClipboardText();
              if (text) {
                setInput(text);
                setError("");
              }
            } catch (cause) {
              setError(cause instanceof Error ? cause.message : String(cause));
            }
          }}
        >
          <ClipboardPaste size={12} strokeWidth={2} aria-hidden="true" />
          {t.translatePage.fromClipboard}
        </button>

        <button
          type="button"
          className="translate-action translate-action--primary"
          disabled={loading || !input.trim()}
          onClick={() => void run()}
        >
          {loading ? (
            <LoaderCircle size={12} strokeWidth={2} className="translate-spin" aria-hidden="true" />
          ) : (
            <ArrowRight size={12} strokeWidth={2.2} aria-hidden="true" />
          )}
          {t.translatePage.translate}
        </button>

        <button
          type="button"
          className="translate-action"
          disabled={!output}
          onClick={async () => {
            await copyTranslation(output);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1400);
          }}
        >
          {copied ? (
            <Check size={12} strokeWidth={2.2} aria-hidden="true" />
          ) : (
            <Copy size={12} strokeWidth={2} aria-hidden="true" />
          )}
          {copied ? t.translatePage.copied : t.translatePage.copy}
        </button>
      </div>

      <div className={`translate-page__output${error ? " translate-page__output--error" : ""}`}>
        {error || output || t.translatePage.empty}
      </div>
    </section>
  );
}
