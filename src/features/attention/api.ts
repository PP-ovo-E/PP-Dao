import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

export type AttentionSource = {
  id: string;
  label: string;
  executable: string;
};

export type AttentionItem = {
  id: string;
  label: string;
  pending: boolean;
  title: string | null;
  lastAt: number | null;
};

export type AttentionSnapshot = {
  revision: number;
  items: AttentionItem[];
};

export function getAttentionState() {
  return invoke<AttentionSnapshot>("get_attention_state");
}

export function setAttentionSources(sources: AttentionSource[]) {
  return invoke<AttentionSnapshot>("set_attention_sources", { sources });
}

export function clearAttentionSource(id: string) {
  return invoke<AttentionSnapshot>("clear_attention_source", { id });
}

export function activateAttentionSource(id: string) {
  return invoke<AttentionSnapshot>("activate_attention_source", { id });
}

export function listenAttention(callback: (snapshot: AttentionSnapshot) => void) {
  return listen<AttentionSnapshot>("attention-changed", (event) => callback(event.payload));
}
