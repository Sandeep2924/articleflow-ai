const DEV_FALLBACK_JWT_SECRET =
  "articleflow-dev-only-secret-change-in-production-min-32-chars";

export function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "JWT_SECRET environment variable must be set and at least 32 characters in production."
      );
    }
    return new TextEncoder().encode(DEV_FALLBACK_JWT_SECRET);
  }
  return new TextEncoder().encode(secret);
}

export function getEnvConfig() {
  return {
    nodeEnv: process.env.NODE_ENV ?? "development",
    appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
    allowedOrigins: (process.env.ALLOWED_ORIGINS ?? "http://localhost:3000")
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean),
    databaseUrl: process.env.DATABASE_URL ?? "memory://",
    jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "7d",
    openAiApiKey: process.env.OPENAI_API_KEY ?? "",
    openAiDefaultModel: process.env.OPENAI_DEFAULT_MODEL ?? "gpt-4o-mini",
    groqApiKey: process.env.GROQ_API_KEY ?? "",
    groqDefaultModel: process.env.GROQ_DEFAULT_MODEL ?? "openai/gpt-oss-120b",
    n8nWebhookUrl: process.env.N8N_WEBHOOK_URL ?? "",
    n8nWebhookSecret: process.env.N8N_WEBHOOK_SECRET ?? "",
    generationMode: (process.env.GENERATION_MODE ?? "auto") as
      | "auto"
      | "n8n"
      | "openai"
      | "groq"
      | "mock",
    allowMockAi: process.env.ALLOW_MOCK_AI === "true",
    rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS ?? "60000"),
    rateLimitAuthMax: Number(process.env.RATE_LIMIT_AUTH_MAX ?? "10"),
    rateLimitGenerateMax: Number(process.env.RATE_LIMIT_GENERATE_MAX ?? "5"),
  };
}
