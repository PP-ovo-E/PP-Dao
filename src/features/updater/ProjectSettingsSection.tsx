import { useTranslation } from "../../i18n";
import { UpdatePanel } from "./UpdatePanel";
import "./ProjectSettingsSection.css";

export function ProjectSettingsSection() {
  const t = useTranslation();

  return (
    <section className="settings-section settings-section--project">
      <div className="settings-section__header">
        <span>{t.settings.project.title}</span>
      </div>
      <UpdatePanel />
    </section>
  );
}
