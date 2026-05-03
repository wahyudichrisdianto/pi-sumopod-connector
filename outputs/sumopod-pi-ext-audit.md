# Audit: sumopod-pi-ext

**Date**: 2026-05-04  
**Scope**: PRD v1.0 vs. extension source code  
**Status**: 4 bugs fixed, package ready for local test

---

## Bug 1 — CRITICAL: `api-key.ts` wrote to wrong path (FIXED)

**Claim**: `/sumopod-key` saves API key and Pi picks it up.  
**Found**: `setSumopodApiKey()` wrote to `~/.pi/agent/.env`. Pi never reads this file.

**Evidence**:  
- `resolve-config-value.ts:18`: `const envValue = process.env[config]` — reads `process.env` only, no `.env` loader anywhere in `src/`
- `auth-storage.ts:53`: Pi reads credentials from `~/.pi/agent/auth.json`
- `model-registry.ts:675`: `await this.authStorage.getApiKey(model.provider)` — uses AuthStorage for all providers

**Fix**: `setSumopodApiKey()` now writes to `auth.json` with Pi's `AuthCredential` format:
```json
{ "sumopod": { "type": "api_key", "key": "sk-xxx" } }
```
Preserves all existing entries. Sets `chmod 600`. Throws on malformed JSON (same behavior as Pi's AuthStorage).

---

## Bug 2 — `"main"` field wrong, missing `"type":"module"` (FIXED)

**Found**: `package.json` had `"main": "extensions/sumopod.js"` — Pi doesn't use `main`; it uses `pi.extensions`. The compiled `.js` didn't exist. Extensions use ESM imports but there was no `"type":"module"`.

**Fix**: Replaced `"main"` with `"type": "module"`. Pi loads `.ts` extensions directly.

---

## Bug 3 — `.npmignore` missing (FIXED)

**Found**: `.github/workflows/` was being bundled into the npm tarball (confirmed in user's `npm publish` output). Unnecessary 1.4 KB and CI secrets risk.

**Fix**: Added `.npmignore` excluding `.github/`, `outputs/`, `tsconfig.json`.

---

## Bug 4 — `qwen3.6-plus` context window missing (FIXED)

**Found**: PRD shows `—` (unspecified) for qwen3.6-plus context. Code had `128000` but this is unverified. Pi requires `contextWindow > 0`.

**Fix**: Set to `32768` (conservative) with a comment. Should be updated when SumoPod publishes the spec.

---

## Minor: `deepseek-v4-pro` discount may be expired

**Found**: Discount label says "75% off until May 2026". Current date is 2026-05-04. Discount may have ended.  
**Action needed**: Verify at https://ai.sumopod.com and update model name + price if expired.

---

## Local Test Instructions

```bash
# Install locally
pi install /Users/yu/Spaces/pi-sumopod-connector

# Inside Pi — set API key
/sumopod-key sk-xxxx

# Verify written to auth.json
cat ~/.pi/agent/auth.json | grep sumopod

# Restart Pi, then switch provider
/provider sumopod

# Test a model
/model gpt-4o-mini
Hello!
```

---

## Model Catalogue — Validation

| Check | Result |
|-------|--------|
| 24 models present | ✓ |
| All have `id`, `name`, `reasoning`, `input`, `cost`, `contextWindow`, `maxTokens` | ✓ (after fix) |
| Free models (cost 0) | ✓ nvidia, gpt-oss, qwen3-30b |
| Reasoning models | ✓ claude-opus-4-6, gemini-3-pro-preview, deepseek-v4-pro |
| Image input | ✓ Anthropic, OpenAI, Google, Kimi, Mimo |

---

## Sources

- Extension code: `/Users/yu/Spaces/pi-sumopod-connector/extensions/`
- Pi source (auth resolution): `packages/coding-agent/src/core/resolve-config-value.ts`
- Pi source (auth storage): `packages/coding-agent/src/core/auth-storage.ts`
- Pi source (model registry): `packages/coding-agent/src/core/model-registry.ts`
- Pi docs (packages): https://pi.dev/docs/latest/packages
- Pi docs (custom providers): https://pi.dev/docs/latest/custom-provider
- Pi monorepo: https://github.com/badlogic/pi-mono
