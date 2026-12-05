import { invoke } from "@tauri-apps/api/core";

export type QuotaSource = {
  id: string;
  name: string;
  endpoint: string;
  apiKey: string;
  jsonPath: string;
  divisor: number;
};

export type QuotaValue = {
  amount: number;
  currency: string;
};

export const QUOTA_STORAGE_KEY = "pp-dao-quota";

// Endpoints that return a machine-readable balance/quota. Everything is
// configurable per source, so any provider with a JSON endpoint works.
export const QUOTA_PRESETS: QuotaSource[] = [
  {
    id: "deepseek",
    name: "DeepSeek",
    endpoint: "https://api.deepseek.com/user/balance",
    apiKey: "",
    jsonPath: "balance_infos.0.total_balance",
    divisor: 1,
  },
  {
    id: "newapi",
    name: "NewAPI",
    endpoint: "",
    apiKey: "",
    jsonPath: "data.quota",
    divisor: 500000,
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    endpoint: "https://openrouter.ai/api/v1/credits",
    apiKey: "",
    jsonPath: "data.total_credits",
    divisor: 1,
  },
  {
    id: "siliconflow",
    name: "硅基流动",
    endpoint: "https://api.siliconflow.cn/v1/user/info",
    apiKey: "",
    jsonPath: "data.balance",
    divisor: 1,
  },
  {
    id: "custom",
    name: "自定义",
    endpoint: "",
    apiKey: "",
    jsonPath: "balance",
    divisor: 1,
  },
];

export function queryQuota(source: QuotaSource) {
  return invoke<QuotaValue>("query_balance", {
    endpoint: source.endpoint,
    apiKey: source.apiKey,
    jsonPath: source.jsonPath,
    divisor: source.divisor,
  });
}

export type CliCredential = {
  provider: string;
  key: string;
  source: string;
};

/** Reads API keys that the local Codex / Claude CLIs already stored. */
export function readCliCredentials() {
  return invoke<CliCredential[]>("read_cli_credentials");
}