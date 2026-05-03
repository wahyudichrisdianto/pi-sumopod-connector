import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";
import { SUMOPOD_MODELS } from "./models";

/**
 * SumoPod AI provider registration for Pi coding agent.
 *
 * SumoPod (ai.sumopod.com) is an Indonesian PaaS by PT Koding Kreasi Indonesia
 * that provides OpenAI-compatible access to frontier AI models.
 *
 * Setup:
 *   1. Get API key: https://ai.sumopod.com → AI tab → API Keys
 *   2. Set env var: export SUMOPOD_API_KEY=sk-xxxx
 *   3. Install:   pi install npm:sumopod-pi
 *   4. Select "sumopod" provider in Pi
 */
export default function (pi: ExtensionAPI): void {
  pi.registerProvider("sumopod", {
    name: "SumoPod",
    baseUrl: "https://ai.sumopod.com/v1",
    apiKey: "SUMOPOD_API_KEY",
    authHeader: true,
    api: "openai-completions",
    models: SUMOPOD_MODELS,
  });
}
