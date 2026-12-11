import { beforeEach, describe, expect, it } from "vitest";
import {
  checkRateLimit,
  countWords,
  generateArticleSchema,
  registerSchema,
  resetRateLimitsForTests,
  sanitizeText,
  signWebhookPayload,
  verifyTimingSafeSecret,
  verifyWebhookSignature,
} from "@/lib/security";

describe("Security utilities", () => {
  beforeEach(() => {
    resetRateLimitsForTests();
  });

  it("sanitizes HTML tags and control characters", () => {
    const dirty = '  <script>alert("xss")</script>AI <b>Trends</b>\0  ';
    expect(sanitizeText(dirty)).toBe('alert("xss")AI Trends');
  });

  it("validates registration input and rejects weak passwords", () => {
    const bad = registerSchema.safeParse({
      name: "A",
      email: "not-an-email",
      password: "weak",
    });
    expect(bad.success).toBe(false);

    const good = registerSchema.safeParse({
      name: "Alex Rivera",
      email: "Alex@Example.com",
      password: "Password123",
    });
    expect(good.success).toBe(true);
    if (good.success) {
      expect(good.data.email).toBe("alex@example.com");
    }
  });

  it("validates article generation topic length", () => {
    expect(generateArticleSchema.safeParse({ topic: "AI" }).success).toBe(false);
    expect(
      generateArticleSchema.safeParse({ topic: "Zero Trust Cloud Security" })
        .success
    ).toBe(true);
  });

  it("enforces sliding-window rate limits", () => {
    expect(checkRateLimit("user:1", 2, 60000).allowed).toBe(true);
    expect(checkRateLimit("user:1", 2, 60000).allowed).toBe(true);
    expect(checkRateLimit("user:1", 2, 60000).allowed).toBe(false);
  });

  it("signs and verifies HMAC webhook payloads safely", () => {
    const payload = JSON.stringify({ articleId: "123", topic: "Cloud AI" });
    const secret = "super-secret-key";
    const ts = String(Date.now());
    const sig = signWebhookPayload(payload, secret, ts);

    expect(verifyWebhookSignature(payload, sig, ts, secret)).toBe(true);
    expect(verifyWebhookSignature(payload + "x", sig, ts, secret)).toBe(false);
    expect(verifyTimingSafeSecret(secret, secret)).toBe(true);
    expect(verifyTimingSafeSecret("wrong", secret)).toBe(false);
  });

  it("counts words accurately", () => {
    expect(countWords("One two   three\nfour")).toBe(4);
    expect(countWords("   ")).toBe(0);
  });
});
