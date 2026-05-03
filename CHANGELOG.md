# Changelog

All notable changes to `pi-sumopod-connector` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

## [1.0.0] — 2026-05-03

### Added
- Initial release as `sumopod-pi` — SumoPod AI provider for Pi coding agent

## [1.1.0] — 2026-05-04

### Changed
- Renamed to `pi-sumopod-connector`
- Updated model catalogue — 52 models including new Gemini 3.1, GPT-5.1, Seed 2.0, Mimo V2.5, MiniMax M2.7, Kimi K2.6, GLM-5.1
- `/sumopod-key` command now applies immediately (no restart needed)
- Fixed API key storage to Pi's `auth.json` format
- Full SumoPod model catalogue with 24 models
- Support for Anthropic, OpenAI, Google, DeepSeek, BytePlus, Mimo, Z.ai, and Cloudeka models
- Correct cost metadata for Pi usage tracking
- Streaming support via OpenAI Chat Completions API
- Free tier models (Nemotron, GPT-OSS, Qwen3) until May 8, 2026
- Discount pricing for Claude Haiku (30%), DeepSeek V4 Pro (75%), Mimo (70%), Qwen 3.6 Plus (50%), GLM-5 (90%)

### Provider Details
- Provider ID: `sumopod`
- API Base URL: `https://ai.sumopod.com/v1`
- API Type: `openai-completions`
- Auth: Bearer token via `SUMOPOD_API_KEY` env var

### Author
- Package by [Wahyudi Chrisdianto](https://kaiyu.dev)
