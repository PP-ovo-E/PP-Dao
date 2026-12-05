import { useState } from "react";
import { KeyRound, Plus, RefreshCw, Settings2, Trash2, Wallet } from "lucide-react";
import { useTranslation } from "../../i18n";
import { QUOTA_PRESETS, readCliCredentials } from "./api";
import type { useQuota } from "./useQuota";
import "./QuotaCard.css";

type QuotaState = ReturnType<typeof useQuota>;

function formatValue(entry: QuotaState["entries"][string] | undefined) {
  if (!entry) {
    return "—";
  }
  if (entry.status === "loading") {
    return "…";
  }
  if (entry.status === "error") {
    return "!";
  }
  if (!entry.value) {
    return "—";
  }
  const symbol =
    entry.value.currency === "USD" ? "$" : entry.value.currency === "CNY" ? "¥" : "";
  return `${symbol}${entry.value.amount.toFixed(2)}`;
}

export function QuotaCard({ quota }: { quota: QuotaState }) {
  const t = useTranslation();
  const [editing, setEditing] = useState(false);

  return (
    <section className="home-card home-card--quota">
      <header className="home-card__head">
        <span className="home-card__title">
          <Wallet size={12} strokeWidth={2} aria-hidden="true" />
          {t.home.quota}
        </span>
        <div className="home-card__actions">
          <button
            className="home-icon-button"
            type="button"
            title={t.home.refresh}
            aria-label={t.home.refresh}
            onClick={() => void quota.refresh()}
          >
            <RefreshCw size={12} strokeWidth={2} />
          </button>
          <button
            className={`home-icon-button${editing ? " home-icon-button--on" : ""}`}
            type="button"
            title={t.home.quotaConfigure}
            aria-label={t.home.quotaConfigure}
            aria-pressed={editing}
            onClick={() => setEditing((value) => !value)}
          >
            <Settings2 size={12} strokeWidth={2} />
          </button>
        </div>
      </header>

      {editing ? (
        <div className="quota-editor">
          {quota.sources.map((source) => (
            <div className="quota-editor__item" key={source.id}>
              <div className="quota-editor__row">
                <input
                  className="quota-input quota-input--name"
                  value={source.name}
                  aria-label={t.home.quotaName}
                  onChange={(event) => quota.updateSource(source.id, { name: event.target.value })}
                />
                <button
                  className="home-icon-button"
                  type="button"
                  aria-label={t.home.quotaRemove}
                  onClick={() => quota.removeSource(source.id)}
                >
                  <Trash2 size={11} strokeWidth={2} />
                </button>
              </div>
              <input
                className="quota-input"
                value={source.endpoint}
                placeholder={t.home.endpoint}
                onChange={(event) => quota.updateSource(source.id, { endpoint: event.target.value })}
              />
              <input
                className="quota-input"
                value={source.apiKey}
                placeholder={t.home.apiKey}
                type="password"
                onChange={(event) => quota.updateSource(source.id, { apiKey: event.target.value })}
              />
              <div className="quota-editor__row">
                <input
                  className="quota-input"
                  value={source.jsonPath}
                  placeholder={t.home.jsonPath}
                  onChange={(event) => quota.updateSource(source.id, { jsonPath: event.target.value })}
                />
                <input
                  className="quota-input quota-input--narrow"
                  value={String(source.divisor)}
                  inputMode="decimal"
                  aria-label={t.home.quotaDivisor}
                  onChange={(event) =>
                    quota.updateSource(source.id, { divisor: Number(event.target.value) || 1 })
                  }
                />
              </div>
            </div>
          ))}

          <div className="quota-presets">
            {QUOTA_PRESETS.map((preset) => (
              <button
                className="quota-preset"
                key={preset.id}
                type="button"
                onClick={() => quota.addSource(preset.id)}
              >
                <Plus size={9} strokeWidth={2.4} aria-hidden="true" />
                {preset.name}
              </button>
            ))}
            <button
              className="quota-preset quota-preset--cli"
              type="button"
              onClick={async () => {
                try {
                  const credentials = await readCliCredentials();
                  quota.applyCredentials(credentials);
                } catch (error) {
                  console.error("Failed to read CLI credentials", error);
                }
              }}
            >
              <KeyRound size={9} strokeWidth={2.4} aria-hidden="true" />
              {t.home.quotaFromCli}
            </button>
          </div>
        </div>
      ) : quota.sources.length === 0 ? (
        <p className="quota-empty">{t.home.quotaEmpty}</p>
      ) : (
        <ul className="quota-list">
          {quota.sources.map((source) => {
            const entry = quota.entries[source.id];
            const isError = entry?.status === "error";
            return (
              <li className="quota-row" key={source.id} title={isError ? entry?.error : undefined}>
                <span className="quota-row__name">{source.name}</span>
                <span className={`quota-row__value${isError ? " quota-row__value--error" : ""}`}>
                  {formatValue(entry)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
