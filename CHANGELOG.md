# Changelog

All notable changes to `sumopod-pi` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

## [1.0.0] — 2026-05-03

### Added
- Initial release — SumoPod AI provider for Pi coding agent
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
