import { useState } from "react";
import { Pause, Play, RotateCcw, Timer } from "lucide-react";
import { useTranslation } from "../../i18n";
import type { useFocusTimer } from "./useFocusTimer";
import "./FocusCard.css";

type FocusState = ReturnType<typeof useFocusTimer>;

const PRESET_MINUTES = [15, 25, 45, 60];

export function FocusCard({ focus }: { focus: FocusState }) {
  const t = useTranslation();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(focus.durationMinutes));
  const degrees = Math.round(Math.min(1, Math.max(0, focus.progress)) * 360);

  const applyDraft = () => {
    const minutes = Number(draft);
    if (Number.isFinite(minutes) && minutes >= 1) {
      focus.setDuration(minutes);
      setEditing(false);
    }
  };

  return (
    <section className="home-card home-card--focus">
      <header className="home-card__head">
        <span className="home-card__title">{t.home.focus}</span>
        <div className="home-card__actions">
          <span className="home-card__meta">{t.home.focusSessions(focus.sessions)}</span>
          <button
            className={`home-icon-button${editing ? " home-icon-button--on" : ""}`}
            type="button"
            title={t.home.focusDuration}
            aria-label={t.home.focusDuration}
            aria-pressed={editing}
            onClick={() => {
              setDraft(String(focus.durationMinutes));
              setEditing((value) => !value);
            }}
          >
            <Timer size={12} strokeWidth={2} />
          </button>
        </div>
      </header>

      {editing ? (
        <div className="focus-editor">
          <div className="focus-presets">
            {PRESET_MINUTES.map((minutes) => (
              <button
                key={minutes}
                type="button"
                className={`focus-preset${focus.durationMinutes === minutes ? " focus-preset--on" : ""}`}
                onClick={() => {
                  focus.setDuration(minutes);
                  setDraft(String(minutes));
                }}
              >
                {minutes}
              </button>
            ))}
            <input
              className="focus-input"
              value={draft}
              inputMode="numeric"
              aria-label={t.home.focusDuration}
              onChange={(event) => setDraft(event.target.value.replace(/[^\d]/g, ""))}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  applyDraft();
                }
              }}
            />
          </div>
          <button className="focus-apply" type="button" onClick={applyDraft}>
            {t.home.save}
          </button>
        </div>
      ) : (
        <div className="focus-body">
          <div
            className="focus-ring"
            style={{ background: `conic-gradient(#7fe3ff ${degrees}deg, rgba(255,255,255,0.09) ${degrees}deg)` }}
            aria-hidden="true"
          >
            <div className="focus-ring__inner">
              <span className="focus-time">{focus.label}</span>
            </div>
          </div>

          <div className="focus-actions">
            <button
              className="focus-button focus-button--primary"
              type="button"
              aria-label={focus.running ? t.home.focusPause : t.home.focusStart}
              title={focus.running ? t.home.focusPause : t.home.focusStart}
              onClick={focus.running ? focus.pause : focus.start}
            >
              {focus.running ? <Pause size={15} strokeWidth={2.4} /> : <Play size={15} strokeWidth={2.4} />}
            </button>
            <button
              className="focus-button"
              type="button"
              aria-label={t.home.focusReset}
              title={t.home.focusReset}
              onClick={focus.reset}
            >
              <RotateCcw size={14} strokeWidth={2.2} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
