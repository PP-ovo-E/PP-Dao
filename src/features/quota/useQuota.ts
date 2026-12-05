import { useCallback, useEffect, useRef, useState } from "react";
import { QUOTA_PRESETS, QUOTA_STORAGE_KEY, queryQuota, type CliCredential, type QuotaSource, type QuotaValue } from "./api";

const REFRESH_MS = 5 * 60 * 1000;

export type QuotaEntry = {
  source: QuotaSource;
  status: "idle" | "loading" | "ready" | "error";
  value: QuotaValue | null;
  error: string;
};

function readSources(): QuotaSource[] {
  try {
    const raw = window.localStorage.getItem(QUOTA_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QuotaSource[]) : [];
  } catch {
    return [];
  }
}

export function useQuota() {
  const [sources, setSources] = useState<QuotaSource[]>(readSources);
  const [entries, setEntries] = useState<Record<string, QuotaEntry>>({});
  const inFlight = useRef(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(QUOTA_STORAGE_KEY, JSON.stringify(sources));
    } catch {
      // Storage is best-effort.
    }
  }, [sources]);

  const addSource = useCallback((presetId: string) => {
    const preset = QUOTA_PRESETS.find((item) => item.id === presetId) ?? QUOTA_PRESETS[0];
    setSources((current) => [
      ...current,
      { ...preset, id: `${presetId}-${Date.now().toString(36)}` },
    ]);
  }, []);

  const updateSource = useCallback((id: string, patch: Partial<QuotaSource>) => {
    setSources((current) =>
      current.map((source) => (source.id === id ? { ...source, ...patch } : source)),
    );
  }, []);

  const removeSource = useCallback((id: string) => {    setSources((current) => current.filter((source) => source.id !== id));
    setEntries((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });
  }, []);

  const applyCredentials = useCallback((credentials: CliCredential[]) => {
    setSources((current) => {
      const next = [...current];
      for (const credential of credentials) {
        const needle = credential.provider.toLowerCase();
        const index = next.findIndex((source) => source.name.toLowerCase().includes(needle));
        if (index >= 0) {
          next[index] = { ...next[index], apiKey: credential.key };
        } else {
          next.push({
            id: `${needle}-${Date.now().toString(36)}`,
            name: credential.provider,
            endpoint: "",
            apiKey: credential.key,
            jsonPath: "data.balance",
            divisor: 1,
          });
        }
      }
      return next;
    });
  }, []);

  const refresh = useCallback(async () => {
    if (inFlight.current) {
      return;
    }
    inFlight.current = true;

    const results = await Promise.all(
      sources.map(async (source): Promise<[string, QuotaEntry]> => {
        if (!source.endpoint.trim() || !source.apiKey.trim()) {
          return [source.id, { source, status: "idle", value: null, error: "" }];
        }
        try {
          const value = await queryQuota(source);
          return [source.id, { source, status: "ready", value, error: "" }];
        } catch (error) {
          return [
            source.id,
            {
              source,
              status: "error",
              value: null,
              error: error instanceof Error ? error.message : String(error),
            },
          ];
        }
      }),
    );

    setEntries(Object.fromEntries(results));
    inFlight.current = false;
  }, [sources]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [refresh]);

  return { sources, entries, addSource, updateSource, removeSource, applyCredentials, refresh };
}
