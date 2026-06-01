#!/usr/bin/env node
// Regenerates extensions/models.ts from SumoPod's own public catalogue endpoints.
//
//   npm run sync-models
//
// Data sources (all public, no auth, GET) — these are exactly what the SumoPod
// dashboard (sumopod.com/dashboard/ai/models) consumes:
//
//   BASE  api-gate.sumopod.com/webhook/sumopod/ai/models
//         authoritative list: model_name, provider (vendor), contex_length,
//         effective input/output_cost_per_token (already discount-adjusted), type
//   DISC  api-gate.sumopod.com/webhook/sumopod/ai/model-discounts
//         { id, amount_in_percentage, expired_at } → display-name badge
//   HUB   ai.sumopod.com/public/model_hub  (LiteLLM)
//         supports_reasoning / supports_vision enrichment
//
// Zero dependencies — Node 18+ global fetch.

import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const BASE_URL = "https://api-gate.sumopod.com/webhook/sumopod/ai/models";
const DISC_URL = "https://api-gate.sumopod.com/webhook/sumopod/ai/model-discounts";
const HUB_URL = "https://ai.sumopod.com/public/model_hub";

const OUT_FILE = join(dirname(fileURLToPath(import.meta.url)), "..", "extensions", "models.ts");

// ── Tunable heuristics ───────────────────────────────────────────────────────

// contex_length is 0/null for a few models; fall back here, else DEFAULT_CTX.
const CTX_FALLBACK = {
  "glm-4-7": 200000,
};
const DEFAULT_CTX = 200000;

// Vendors whose models accept image input when model_hub has no supports_vision.
const VISION_FALLBACK_PROVIDERS = new Set(["anthropic", "gemini", "google"]);

// Per-vendor output-token cap. model_hub's max_output_tokens is sometimes
// inflated, so we keep a stable table instead. Tune as needed.
const MAXTOK_BY_PROVIDER = {
  anthropic: 8192,
  openai: 16384,
  gemini: 32768,
  google: 8192,
  deepseek: 8192,
  alibaba: 8192,
  "z.ai": 4096,
  moonshoot: 8192,
  minimax: 8192,
  mimo: 32768,
  byteplus: 8192,
  sumopod: 8192,
};
const DEFAULT_MAXTOK = 8192;

// ── Thinking / reasoning ─────────────────────────────────────────────────────
// Derived from a LIVE probe (scripts/probe-thinking.mjs) against SumoPod's
// LiteLLM proxy: for each model we sent enabled/disabled variants of every
// candidate param and watched reasoning_content / reasoning_tokens.
//
// Findings: nearly every SumoPod chat model reasons. Only the GPT-4 class and
// embeddings do not. The control param differs per upstream:
//   - default (omitted)        → OpenAI-style `reasoning_effort` (claude, gpt-5*,
//                                 gemini, deepseek-v3.2/v4, qwen3.6-plus, …)
//   - "qwen"                   → top-level `enable_thinking` boolean
//   - "qwen-chat-template"     → `chat_template_kwargs.enable_thinking`
// Some models reason ALWAYS (no off switch: deepseek-v4*, seed-2-0-*, glm-4-7,
// qwen3.6-27b, gemma-4, MiniMax) — still reasoning:true, default format (harmless).

// Models with NO thinking support (keep reasoning:false). Embeddings handled separately.
const NON_REASONING = new Set([
  "gpt-4o", "gpt-4o-mini", "gpt-4.1", "gpt-4.1-mini", "gpt-4.1-nano",
]);

// Per-model thinkingFormat override (probe-confirmed OFF lever). Absent → "openai".
const THINKING_FORMAT = {
  "glm-5": "qwen",
  "glm-5.1": "qwen",
  "glm-5-turbo": "qwen",
  "qwen3.6-flash": "qwen",
  "qwen3.7-max": "qwen",
  "kimi-k2.6": "qwen",
  "mimo-v2.5": "qwen-chat-template",
  "mimo-v2.5-pro": "qwen-chat-template",
};

// Display-name overrides (acronym casing the algorithm can't infer).
const NAME_OVERRIDES = {
  "claude-opus-4-6": "Claude Opus 4.6",
  "claude-opus-4-7": "Claude Opus 4.7",
  "claude-opus-4-8": "Claude Opus 4.8",
  "claude-sonnet-4-6": "Claude Sonnet 4.6",
  "claude-haiku-4-5": "Claude Haiku 4.5",
  "deepseek-v3-2": "DeepSeek V3.2",
  "deepseek-v4-flash": "DeepSeek V4 Flash",
  "deepseek-v4-pro": "DeepSeek V4 Pro",
  "glm-4-7": "GLM-4.7",
  "glm-5": "GLM-5",
  "glm-5-turbo": "GLM-5 Turbo",
  "glm-5.1": "GLM-5.1",
  "gpt-4o": "GPT-4o",
  "gpt-4o-mini": "GPT-4o Mini",
  "gpt-4.1": "GPT-4.1",
  "gpt-4.1-mini": "GPT-4.1 Mini",
  "gpt-4.1-nano": "GPT-4.1 Nano",
  "gpt-5": "GPT-5",
  "gpt-5-mini": "GPT-5 Mini",
  "gpt-5-nano": "GPT-5 Nano",
  "gpt-5.1": "GPT-5.1",
  "gpt-5.1-codex": "GPT-5.1 Codex",
  "gpt-5.1-codex-mini": "GPT-5.1 Codex Mini",
  "gpt-5.2": "GPT-5.2",
  "gpt-5.2-codex": "GPT-5.2 Codex",
  "gpt-5.3-codex": "GPT-5.3 Codex",
  "gpt-5.4": "GPT-5.4",
  "gpt-5.4-mini": "GPT-5.4 Mini",
  "gpt-5.4-nano": "GPT-5.4 Nano",
  "text-embedding-3-large": "Text Embedding 3 Large",
  "text-embedding-3-small": "Text Embedding 3 Small",
  "gemma-4-31b-it": "Gemma 4 31B IT",
  "qwen3.6-flash": "Qwen 3.6 Flash",
  "qwen3.6-plus": "Qwen 3.6 Plus",
  "qwen3.6-27b": "Qwen 3.6 27B",
  "qwen3.7-max": "Qwen 3.7 Max",
  "kimi-k2.6": "Kimi K2.6",
  "MiniMax-M2.7-highspeed": "MiniMax M2.7 Highspeed",
  "mimo-v2.5": "Mimo V2.5",
  "mimo-v2.5-pro": "Mimo V2.5 Pro",
  "mimo-v2-pro": "Mimo V2 Pro",
  "mimo-v2-omni": "Mimo V2 Omni",
  "mimo-v2-flash": "Mimo V2 Flash",
  "seed-2-0-pro": "Seed 2.0 Pro",
  "seed-2-0-code": "Seed 2.0 Code",
  "seed-2-0-lite": "Seed 2.0 Lite",
  "seed-2-0-mini": "Seed 2.0 Mini",
};

// Vendor section order + the comment header label for each.
const VENDOR_ORDER = [
  ["anthropic", "Anthropic"],
  ["openai", "OpenAI"],
  ["google", "Google"],
  ["gemini", "Google / Gemini"],
  ["deepseek", "DeepSeek"],
  ["alibaba", "Alibaba / Qwen"],
  ["z.ai", "Z.ai / GLM"],
  ["moonshoot", "Moonshot"],
  ["minimax", "MiniMax"],
  ["mimo", "Mimo"],
  ["byteplus", "BytePlus"],
  ["sumopod", "SumoPod"],
];

// ── Helpers ────────────────────────────────────────────────────────────────

async function getJson(url) {
  const res = await fetch(url, { headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`GET ${url} → HTTP ${res.status}`);
  const data = await res.json();
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error(`GET ${url} → empty or non-array payload`);
  }
  return data;
}

// x is cost per token; return $/1M tokens without float noise.
const per1M = (x) => Number(((Number(x) || 0) * 1e6).toFixed(4));

function displayName(id) {
  if (NAME_OVERRIDES[id]) return NAME_OVERRIDES[id];
  const bare = id.includes("/") ? id.slice(id.indexOf("/") + 1) : id;
  return bare
    .split(/[-_/]/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}

function badge(disc) {
  if (!disc) return "";
  const pct = disc.amount_in_percentage;
  const until = disc.expired_at ? ` until ${disc.expired_at}` : "";
  return ` ·${pct}% off${until}`;
}

function vendorIndex(provider) {
  const i = VENDOR_ORDER.findIndex(([key]) => key === provider);
  return i === -1 ? VENDOR_ORDER.length : i;
}

// ── Build ────────────────────────────────────────────────────────────────

async function main() {
  const [base, discounts, hub] = await Promise.all([
    getJson(BASE_URL),
    getJson(DISC_URL),
    getJson(HUB_URL),
  ]);

  const discById = new Map(discounts.map((d) => [d.id, d]));
  const hubById = new Map(hub.map((h) => [h.model_group, h]));

  const models = base.map((m) => {
    const id = m.model_name;
    const provider = m.provider;
    const h = hubById.get(id);
    const isEmbedding = m.type === "embedding";

    // reasoning: probe showed nearly all SumoPod chat models reason; only the
    // GPT-4 class + embeddings don't. thinkingFormat (per THINKING_FORMAT) selects
    // the upstream's control param; default omitted → OpenAI reasoning_effort.
    const reasoning = !isEmbedding && !NON_REASONING.has(id);
    const thinkingFormat = THINKING_FORMAT[id];
    const vision = isEmbedding
      ? false
      : h?.supports_vision ?? VISION_FALLBACK_PROVIDERS.has(provider);

    return {
      provider,
      entry: {
        id,
        name: `${displayName(id)} (SumoPod)${badge(discById.get(id))}`,
        reasoning,
        input: vision ? ["text", "image"] : ["text"],
        cost: {
          input: per1M(m.input_cost_per_token),
          output: per1M(m.output_cost_per_token),
          cacheRead: 0,
          cacheWrite: 0,
        },
        contextWindow: m.contex_length || CTX_FALLBACK[id] || DEFAULT_CTX,
        maxTokens: isEmbedding ? 1 : MAXTOK_BY_PROVIDER[provider] ?? DEFAULT_MAXTOK,
        ...(thinkingFormat ? { compat: { thinkingFormat } } : {}),
      },
    };
  });

  models.sort((a, b) => {
    const vi = vendorIndex(a.provider) - vendorIndex(b.provider);
    return vi !== 0 ? vi : a.entry.id.localeCompare(b.entry.id);
  });

  writeFileSync(OUT_FILE, render(models), "utf-8");
  console.log(`✓ wrote ${models.length} models → ${OUT_FILE}`);
}

function render(models) {
  const groups = new Map();
  for (const m of models) {
    if (!groups.has(m.provider)) groups.set(m.provider, []);
    groups.get(m.provider).push(m.entry);
  }

  const labelFor = (provider) =>
    VENDOR_ORDER.find(([key]) => key === provider)?.[1] ?? provider;

  const sections = [];
  for (const [provider, entries] of groups) {
    const header = `── ${labelFor(provider)} `;
    sections.push(`  // ${header}${"─".repeat(Math.max(0, 76 - header.length))}`);
    sections.push(entries.map(renderEntry).join("\n"));
  }

  return `// AUTO-GENERATED by scripts/sync-models.mjs — DO NOT EDIT BY HAND.
// Source: api-gate.sumopod.com/webhook/sumopod/ai/{models,model-discounts} + ai.sumopod.com/public/model_hub
// Regenerate: npm run sync-models
import type { ProviderModelConfig } from "@mariozechner/pi-coding-agent";

export const SUMOPOD_MODELS: ProviderModelConfig[] = [
${sections.join("\n\n")}
];
`;
}

function renderEntry(e) {
  const input = `[${e.input.map((s) => JSON.stringify(s)).join(", ")}]`;
  const cost = `{ input: ${e.cost.input}, output: ${e.cost.output}, cacheRead: ${e.cost.cacheRead}, cacheWrite: ${e.cost.cacheWrite} }`;
  return `  {
    id: ${JSON.stringify(e.id)},
    name: ${JSON.stringify(e.name)},
    reasoning: ${e.reasoning},
    input: ${input},
    cost: ${cost},
    contextWindow: ${e.contextWindow},
    maxTokens: ${e.maxTokens},${e.compat ? `\n    compat: { thinkingFormat: ${JSON.stringify(e.compat.thinkingFormat)} },` : ""}
  },`;
}

main().catch((err) => {
  console.error(`✗ sync-models failed: ${err.message}`);
  process.exit(1);
});
