import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getEnvConfig } from "./env";

export const ALLOWED_MODELS = [
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
  "qwen/qwen3.8-27b",
  "gpt-4o-mini",
  "gpt-4o",
  "gpt-4-turbo",
  "gpt-3.5-turbo",
] as const;

export const ALLOWED_TONES = [
  "informative",
  "professional",
  "conversational",
  "technical",
  "persuasive",
] as const;

export function sanitizeText(input: string): string {
  return input
    .replace(/\0/g, "")
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
}

export function sanitizeArticleBody(input: string): string {
  return input
    .replace(/\0/g, "")
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
}

export const registerSchema = z.object({
  name: z
    .string()
    .transform(sanitizeText)
    .pipe(z.string().min(2, "Name must be at least 2 characters").max(80)),
  email: z
    .string()
    .transform((v) => sanitizeText(v).toLowerCase())
    .pipe(z.string().email("Please provide a valid email address").max(160)),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long")
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/,
      "Password must include uppercase, lowercase, and a number"
    ),
});

export const loginSchema = z.object({
  email: z
    .string()
    .transform((v) => sanitizeText(v).toLowerCase())
    .pipe(z.string().email("Please provide a valid email address").max(160)),
  password: z.string().min(1, "Password is required").max(128),
});

export const generateArticleSchema = z.object({
  topic: z
    .string()
    .transform(sanitizeText)
    .pipe(
      z
        .string()
        .min(3, "Topic must be at least 3 characters")
        .max(250, "Topic must be 250 characters or fewer")
    ),
  model: z.enum(ALLOWED_MODELS).optional(),
  tone: z.enum(ALLOWED_TONES).optional(),
  targetWordCount: z.number().int().min(300).max(800).optional(),
});

export const updateArticleSchema = z.object({
  title: z
    .string()
    .transform(sanitizeText)
    .pipe(z.string().min(3).max(200))
    .optional(),
  content: z
    .string()
    .transform(sanitizeArticleBody)
    .pipe(z.string().min(50).max(20000))
    .optional(),
});

export const updateSettingsSchema = z.object({
  name: z
    .string()
    .transform(sanitizeText)
    .pipe(z.string().min(2).max(80))
    .optional(),
  preferredModel: z.enum(ALLOWED_MODELS).optional(),
  preferredTone: z.enum(ALLOWED_TONES).optional(),
  targetWordCount: z.number().int().min(350).max(700).optional(),
  temperature: z.number().min(0).max(1.2).optional(),
});

export const n8nWebhookCallbackSchema = z.object({
  articleId: z.string().min(1).max(100),
  userId: z.string().min(1).max(100),
  title: z.string().transform(sanitizeText).pipe(z.string().min(3).max(200)),
  content: z
    .string()
    .transform(sanitizeArticleBody)
    .pipe(z.string().min(50).max(20000)),
  summary: z
    .string()
    .transform(sanitizeText)
    .pipe(z.string().max(600))
    .optional(),
  model: z.string().max(80).optional(),
  workflowExecutionId: z.string().max(120).optional(),
  status: z.enum(["completed", "failed"]).default("completed"),
  errorMessage: z.string().transform(sanitizeText).pipe(z.string().max(500)).optional(),
});

// Sliding-window in-memory rate limiter
const rateLimitStore = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; remaining: number; resetInMs: number } {
  const now = Date.now();
  const windowStart = now - windowMs;
  const timestamps = (rateLimitStore.get(key) ?? []).filter(
    (t) => t > windowStart
  );

  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0] ?? now;
    return {
      allowed: false,
      remaining: 0,
      resetInMs: Math.max(0, oldest + windowMs - now),
    };
  }

  timestamps.push(now);
  rateLimitStore.set(key, timestamps);
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - timestamps.length),
    resetInMs: windowMs,
  };
}

export function resetRateLimitsForTests(): void {
  rateLimitStore.clear();
}

export function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip") ?? "127.0.0.1";
}

export function signWebhookPayload(
  payload: string,
  secret: string,
  timestamp: string
): string {
  return crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${payload}`)
    .digest("hex");
}

export function verifyWebhookSignature(
  payload: string,
  signature: string | null,
  timestamp: string | null,
  secret: string,
  maxSkewMs = 5 * 60 * 1000
): boolean {
  if (!signature || !timestamp || !secret) {
    return false;
  }

  const tsNum = Number(timestamp);
  if (!Number.isFinite(tsNum) || Math.abs(Date.now() - tsNum) > maxSkewMs) {
    return false;
  }

  const expected = signWebhookPayload(payload, secret, timestamp);
  const sigBuf = Buffer.from(signature, "utf8");
  const expBuf = Buffer.from(expected, "utf8");

  if (sigBuf.length !== expBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(sigBuf, expBuf);
}

export function verifyTimingSafeSecret(
  provided: string | null,
  expected: string
): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function verifyCsrfAndOrigin(request: NextRequest): boolean {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return true;
  }

  const origin = request.headers.get("origin");
  if (!origin) {
    // Non-browser API clients (curl, server-to-server, tests) do not send Origin
    return true;
  }

  const { allowedOrigins, appUrl } = getEnvConfig();
  const host = request.headers.get("host");
  const allowed = new Set([...allowedOrigins, appUrl]);
  if (host) {
    allowed.add(`http://${host}`);
    allowed.add(`https://${host}`);
  }

  return allowed.has(origin);
}

export async function parseJsonWithSizeLimit<T = unknown>(
  request: NextRequest,
  maxBytes = 65536
): Promise<{ data?: T; error?: NextResponse }> {
  const contentLength = request.headers.get("content-length");
  if (contentLength && Number(contentLength) > maxBytes) {
    return {
      error: NextResponse.json(
        { error: "Request payload exceeds maximum allowed size." },
        { status: 413 }
      ),
    };
  }

  let raw = "";
  try {
    raw = await request.text();
  } catch {
    return {
      error: NextResponse.json(
        { error: "Unable to read request body." },
        { status: 400 }
      ),
    };
  }

  if (Buffer.byteLength(raw, "utf8") > maxBytes) {
    return {
      error: NextResponse.json(
        { error: "Request payload exceeds maximum allowed size." },
        { status: 413 }
      ),
    };
  }

  try {
    return { data: JSON.parse(raw) as T };
  } catch {
    return {
      error: NextResponse.json(
        { error: "Invalid JSON payload." },
        { status: 400 }
      ),
    };
  }
}

export function safeErrorResponse(
  error: unknown,
  publicMessage = "An unexpected error occurred. Please try again later.",
  status = 500
): NextResponse {
  if (process.env.NODE_ENV !== "test") {
    console.error("[ArticleFlow Error]", error);
  }
  return NextResponse.json({ error: publicMessage }, { status });
}

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}
