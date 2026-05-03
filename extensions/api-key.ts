import { writeFileSync, readFileSync, existsSync, mkdirSync } from "fs";
import { homedir } from "os";
import { join } from "path";

const ENV_FILE = join(homedir(), ".pi", "agent", ".env");

/**
 * Save SumoPod API key to Pi's .env file.
 * The key will be available as SUMOPOD_API_KEY environment variable.
 */
export async function setSumopodApiKey(apiKey: string): Promise<void> {
  // Ensure directory exists
  const dir = join(homedir(), ".pi", "agent");
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }

  let envContent = "";
  if (existsSync(ENV_FILE)) {
    envContent = readFileSync(ENV_FILE, "utf-8");
  }

  // Remove existing SUMOPOD_API_KEY line(s)
  envContent = envContent
    .split("\n")
    .filter((line) => !line.startsWith("SUMOPOD_API_KEY="))
    .join("\n")
    .trim();

  // Append new key
  envContent += `\nSUMOPOD_API_KEY=${apiKey}\n`;

  writeFileSync(ENV_FILE, envContent, "utf-8");
}
