// src/platform/config.ts
// Reads configuration from environment variables once, at startup,
// and fails fast if anything required is missing or malformed.

type Environment = "development" | "staging" | "production";

export interface Config {
  env: Environment;
  port: number;
  databaseUrl: string;
  publicBaseUrl: string;
  sessionSecret: string;
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable ${name}`);
  return value;
}

function parseEnv(value: string): Environment {
  if (value === "development" || value === "staging" || value === "production") {
    return value;
  }
  throw new Error(`APP_ENV must be development, staging, or production; got "${value}"`);
}

export function loadConfig(): Config {
  const sessionSecret = required("SESSION_SECRET");
  if (sessionSecret.length < 32) {
    throw new Error("SESSION_SECRET must be at least 32 characters");
  }
  return {
    env: parseEnv(process.env.APP_ENV ?? "development"),
    port: Number(process.env.PORT ?? 3000),
    databaseUrl: required("DATABASE_URL"),
    publicBaseUrl: required("PUBLIC_BASE_URL"),
    sessionSecret,
  };
}
