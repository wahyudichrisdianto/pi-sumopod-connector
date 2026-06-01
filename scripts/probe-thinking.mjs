#!/usr/bin/env node
// One-off diagnostic: probe which SumoPod models support CONTROLLABLE thinking,
// and via which request param. NOT shipped (gitignored + .npmignored). Results are
// hand-transcribed into THINKING_CONFIG in sync-models.mjs.
//
//   node scripts/probe-thinking.mjs            # probe the default target list
//   node scripts/probe-thinking.mjs glm-5 ...  # probe specific model ids
//
// Reads key from $SUMOPOD_API_KEY or ~/.pi/agent/auth.json (sumopod.key).
// Zero deps, Node 18+ global fetch.

import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const BASE = "https://ai.sumopod.com/v1/chat/completions";

function apiKey() {
  if (process.env.SUMOPOD_API_KEY) return process.env.SUMOPOD_API_KEY;
  try {
    const d = JSON.parse(readFileSync(join(homedir(), ".pi", "agent", "auth.json"), "utf-8"));
    const k = d?.sumopod?.key;
    if (k) return k;
  } catch {}
  throw new Error("No SUMOPOD_API_KEY (env or ~/.pi/agent/auth.json)");
}
const KEY = apiKey();

// A prompt that forces visible multi-step reasoning.
const MESSAGES = [
  {
    role: "user",
    content:
      "Think step by step. A bat and a ball cost $1.10 in total. The bat costs $1.00 more than the ball. How much does the ball cost? Show your reasoning.",
  },
];

// Candidate payload variants. `expect` marks whether this variant is meant to
// turn thinking ON (true), OFF (false), or is the neutral baseline (null).
const VARIANTS = [
  { id: "V0_baseline", on: null, body: {} },
  { id: "V1_effort_high", on: true, body: { reasoning_effort: "high" } },
  { id: "V2_effort_none", on: false, body: { reasoning_effort: "none" } },
  { id: "V3_thinking_enabled", on: true, body: { thinking: { type: "enabled" } } },
  { id: "V3b_thinking_disabled", on: false, body: { thinking: { type: "disabled" } } },
  { id: "V4_enable_thinking_true", on: true, body: { enable_thinking: true } },
  { id: "V4b_enable_thinking_false", on: false, body: { enable_thinking: false } },
  { id: "V5_ctk_true", on: true, body: { chat_template_kwargs: { enable_thinking: true } } },
  { id: "V5b_ctk_false", on: false, body: { chat_template_kwargs: { enable_thinking: false } } },
  { id: "V6_reasoning_obj", on: true, body: { reasoning: { effort: "high" } } },
  { id: "V7_extrabody_thinking", on: true, body: { extra_body: { thinking: { type: "enabled" } } } },
];

const DEFAULT_TARGETS = [
  // controls (known controllable)
  "gpt-5-mini", "deepseek-v4-flash",
  // suspects
  "glm-5", "glm-5.1", "glm-5-turbo", "glm-4-7",
  "kimi-k2.6",
  "qwen3.6-flash", "qwen3.7-max", "qwen3.6-27b", "qwen3.6-plus",
  "mimo-v2.5", "mimo-v2.5-pro",
  "seed-2-0-pro", "seed-2-0-mini",
  "deepseek-v3-2",
  "gemma-4-31b-it",
  "MiniMax-M2.7-highspeed",
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(model, variant) {
  const payload = { model, messages: MESSAGES, max_tokens: 1024, temperature: 1, stream: false, ...variant.body };
  try {
    const res = await fetch(BASE, {
      method: "POST",
      headers: { authorization: `Bearer ${KEY}`, "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const text = await res.text();
    let json;
    try { json = JSON.parse(text); } catch { json = null; }
    if (!res.ok) {
      const msg = json?.error?.message ?? text;
      return { status: res.status, error: String(msg).slice(0, 160) };
    }
    const msg = json?.choices?.[0]?.message ?? {};
    const reasoning =
      msg.reasoning_content ?? msg.reasoning ?? msg.reasoning_text ?? null;
    const reasoningLen = reasoning ? String(reasoning).length : 0;
    const u = json?.usage ?? {};
    const rtok = u?.completion_tokens_details?.reasoning_tokens ?? null;
    return {
      status: res.status,
      reasoningLen,
      reasoningTokens: rtok,
      completionTokens: u?.completion_tokens ?? null,
    };
  } catch (e) {
    return { status: 0, error: String(e.message).slice(0, 160) };
  }
}

function classify(rows) {
  // rows: { variantId, on, reasoningLen, reasoningTokens, completionTokens, status, error }
  const ok = rows.filter((r) => r.status === 200);
  const anyReasoning = ok.some((r) => r.reasoningLen > 0 || (r.reasoningTokens ?? 0) > 0);
  if (!anyReasoning) return { verdict: "none", format: "-" };

  // Find an ON variant that produces reasoning, and its OFF pair that suppresses it.
  const onRows = ok.filter((r) => r.on === true && (r.reasoningLen > 0 || (r.reasoningTokens ?? 0) > 0));
  const offRows = ok.filter((r) => r.on === false);
  const offSuppressed = offRows.some(
    (r) => r.reasoningLen === 0 && (r.reasoningTokens ?? 0) === 0
  );
  // token-drop signal as fallback
  const onMaxTok = Math.max(0, ...onRows.map((r) => r.reasoningTokens ?? r.completionTokens ?? 0));
  const offMinTok = offRows.length ? Math.min(...offRows.map((r) => r.reasoningTokens ?? r.completionTokens ?? 0)) : onMaxTok;
  const tokenDrop = onMaxTok > 0 && offMinTok <= onMaxTok * 0.7;

  const VARIANT_FORMAT = {
    V1_effort_high: "openai",
    V3_thinking_enabled: "deepseek",
    V4_enable_thinking_true: "qwen",
    V5_ctk_true: "qwen-chat-template",
    V6_reasoning_obj: "openrouter",
    V7_extrabody_thinking: "extra_body(unsupported by pi)",
  };

  if (onRows.length && (offSuppressed || tokenDrop)) {
    // pick the lowest-numbered ON variant that worked → its format
    const winner = onRows
      .map((r) => r.variantId)
      .sort()
      .find((id) => VARIANT_FORMAT[id]);
    return { verdict: "controllable", format: VARIANT_FORMAT[winner] ?? "?" };
  }
  return { verdict: "always-on", format: "-" };
}

async function main() {
  const targets = process.argv.slice(2).length ? process.argv.slice(2) : DEFAULT_TARGETS;
  const results = [];
  for (const model of targets) {
    const rows = [];
    for (const v of VARIANTS) {
      const r = await call(model, v);
      rows.push({ variantId: v.id, on: v.on, ...r });
      await sleep(250);
    }
    const verdict = classify(rows);
    results.push({ model, ...verdict, rows });
    const detail = rows
      .map((r) => `${r.variantId}=${r.status === 200 ? `r${r.reasoningLen}/t${r.reasoningTokens ?? "?"}` : `E${r.status}`}`)
      .join(" ");
    console.log(`\n${model.padEnd(26)} => ${verdict.verdict.toUpperCase()} [${verdict.format}]`);
    console.log("   " + detail);
  }
  console.log("\n\n===== VERDICT TABLE =====");
  for (const r of results) {
    console.log(`${r.model.padEnd(26)} ${r.verdict.padEnd(13)} ${r.format}`);
  }
  console.log("\nJSON:\n" + JSON.stringify(results.map(({ rows, ...r }) => r), null, 0));
}

main().catch((e) => {
  console.error("probe failed:", e.message);
  process.exit(1);
});
