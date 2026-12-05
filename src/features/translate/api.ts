import { invoke } from "@tauri-apps/api/core";

export type TranslateDirection = string;

export function translateText(text: string, target: string, source?: string) {
  return invoke<string>("translate_text", { text, target, source });
}

export function hasTranslationSecret() {
  return invoke<boolean>("has_translation_secret");
}

export function readClipboardText() {
  return invoke<string | null>("read_translation_clipboard");
}

export function copyTranslation(text: string) {
  return invoke("copy_translation_result", { text });
}

export function saveTranslationSecret(secret: string) {
  return invoke("save_translation_secret", { secret });
}

export function deleteTranslationSecret() {
  return invoke("delete_translation_secret");
}
