import { useCallback, useEffect, useState } from "react";

import {
  activateAttentionSource,
  listenAttention,
  clearAttentionSource,
  getAttentionState,
  setAttentionSources,
  type AttentionItem,
  type AttentionSource,
} from "./api";
import { loadSources, saveSources } from "./storage";

export function useAttention() {
  const [sources, setSources] = useState<AttentionSource[]>(loadSources);
  const [items, setItems] = useState<AttentionItem[]>([]);

  // Push the configuration to the native watcher whenever it changes.
  useEffect(() => {
    saveSources(sources);
    void setAttentionSources(sources)
      .then((snapshot) => setItems(snapshot.items))
      .catch((error) => console.error("Failed to configure attention sources", error));
  }, [sources]);

  useEffect(() => {
    const unlisten = listenAttention((snapshot) => {
      setItems(snapshot.items);
    });
    void getAttentionState()
      .then((snapshot) => setItems(snapshot.items))
      .catch(() => undefined);
    return () => {
      void unlisten.then((off) => off());
    };
  }, []);

  const addSource = useCallback((label: string, executable: string) => {
    const trimmedLabel = label.trim();
    const trimmedExe = executable.trim();
    if (!trimmedLabel || !trimmedExe) {
      return;
    }
    setSources((current) => [
      ...current,
      {
        id: `${trimmedLabel.toLowerCase()}-${Date.now().toString(36)}`,
        label: trimmedLabel,
        executable: trimmedExe.endsWith(".exe") ? trimmedExe : `${trimmedExe}.exe`,
      },
    ]);
  }, []);

  const removeSource = useCallback((id: string) => {
    setSources((current) => current.filter((source) => source.id !== id));
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const pendingCount = items.filter((item) => item.pending).length;

  return {
    sources,
    items,
    pendingCount,
    addSource,
    removeSource,
    activate: async (id: string) => {
      try {
        const snapshot = await activateAttentionSource(id);
        setItems(snapshot.items);
      } catch (error) {
        console.error("Failed to activate the app window", error);
      }
    },
    clear: async (id: string) => {
      try {
        const snapshot = await clearAttentionSource(id);
        setItems(snapshot.items);
      } catch (error) {
        console.error("Failed to clear the attention light", error);
      }
    },
  };
}
