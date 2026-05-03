# Audit Plan: sumopod-pi-ext

**Target**: PRD vs. extension code in `/Users/yu/Spaces/pi-sumopod-connector/extensions/`
**Repo**: local, no published paper — PRD is spec

## Claims to Check
1. `/sumopod-key` command correctly persists the API key
2. Pi can resolve the API key at runtime for requests
3. Extension loads cleanly as a local Pi package (`pi install .`)
4. All 24 models have valid config (no missing required fields)
5. Package structure matches Pi's expected layout

## Evidence Sources
- `packages/coding-agent/src/core/resolve-config-value.ts` — how Pi resolves apiKey strings
- `packages/coding-agent/src/core/auth-storage.ts` — auth.json schema + read path
- `packages/coding-agent/src/core/model-registry.ts` — how registerProvider + apiKey wires together
- `packages/coding-agent/src/core/extensions/types.ts` — ExtensionAPI surface

## Checks
- [ ] `setSumopodApiKey()` writes to the correct path Pi reads
- [ ] auth.json format matches `AuthCredential` schema
- [ ] ESM / `.js` import paths for Pi's loader
- [ ] `package.json` has `"type": "module"` (Pi extensions use ESM)
- [ ] `npmignore` excludes `.github/`
- [ ] All models have `contextWindow > 0` (qwen3.6-plus has "—" in PRD)
- [ ] Discount expiry notes (deepseek-v4-pro "75% off until May 2026")
