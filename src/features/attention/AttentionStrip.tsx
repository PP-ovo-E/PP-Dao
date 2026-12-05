import { useState } from "react";
import { Plus, X } from "lucide-react";
import { useTranslation } from "../../i18n";
import type { useAttention } from "./useAttention";
import "./AttentionStrip.css";

type AttentionState = ReturnType<typeof useAttention>;

export function AttentionStrip({ attention }: { attention: AttentionState }) {
  const t = useTranslation();
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState("");
  const [exe, setExe] = useState("");

  const pendingById = new Map(attention.items.map((item) => [item.id, item]));
  const pendingItems = attention.items.filter((item) => item.pending && item.title);

  return (
    <section className="attention">
      <div className="attention__row">
        {attention.sources.length === 0 && !editing && (
          <span className="attention__empty">{t.attention.empty}</span>
        )}
        {!editing &&
          attention.sources.map((source) => {
            const item = pendingById.get(source.id);
            const pending = Boolean(item?.pending);
            return (
              <button
                key={source.id}
                type="button"
                className={`attention-chip${pending ? " attention-chip--pending" : ""}`}
                title={item?.title ?? source.executable}
                onClick={() => void attention.activate(source.id)}
              >
                <span className="attention-dot" aria-hidden="true" />
                {source.label}
              </button>
            );
          })}
        <button
          className={`attention-add${editing ? " attention-add--on" : ""}`}
          type="button"
          title={t.attention.configure}
          aria-label={t.attention.configure}
          aria-pressed={editing}
          onClick={() => setEditing((value) => !value)}
        >
          {editing ? <X size={11} strokeWidth={2.2} /> : <Plus size={11} strokeWidth={2.2} />}
        </button>
      </div>

      {!editing && pendingItems.length > 0 && (
        <ul className="attention-feed">
          {pendingItems.slice(0, 3).map((item) => (
            <li key={item.id}>
              <span className="attention-feed__app">{item.label}</span>
              <span className="attention-feed__text" title={item.title ?? ""}>{item.title}</span>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <div className="attention-editor">
          {attention.sources.map((source) => (
            <div className="attention-editor__item" key={source.id}>
              <span className="attention-editor__label">{source.label}</span>
              <span className="attention-editor__exe">{source.executable}</span>
              <button
                className="attention-editor__remove"
                type="button"
                aria-label={t.attention.remove}
                onClick={() => attention.removeSource(source.id)}
              >
                <X size={10} strokeWidth={2.2} />
              </button>
            </div>
          ))}
          <div className="attention-editor__add">
            <input
              className="attention-input"
              value={label}
              placeholder={t.attention.name}
              onChange={(event) => setLabel(event.target.value)}
            />
            <input
              className="attention-input"
              value={exe}
              placeholder={t.attention.exe}
              onChange={(event) => setExe(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  attention.addSource(label, exe);
                  setLabel("");
                  setExe("");
                }
              }}
            />
            <button
              className="attention-editor__save"
              type="button"
              onClick={() => {
                attention.addSource(label, exe);
                setLabel("");
                setExe("");
              }}
            >
              {t.attention.add}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
