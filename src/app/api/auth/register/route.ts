import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  getSessionCookieOptions,
  hashPassword,
  signSessionToken,
} from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getEnvConfig } from "@/lib/env";
import {
  checkRateLimit,
  getClientIp,
  parseJsonWithSizeLimit,
  registerSchema,
  safeErrorResponse,
  verifyCsrfAndOrigin,
} from "@/lib/security";

export async function POST(request: NextRequest) {
  try {
    if (!verifyCsrfAndOrigin(request)) {
      return NextResponse.json({ error: "Forbidden origin." }, { status: 403 });
    }

    const { rateLimitAuthMax, rateLimitWindowMs } = getEnvConfig();
    const ip = getClientIp(request);
    const rate = checkRateLimit(
      `auth:register:${ip}`,
      rateLimitAuthMax,
      rateLimitWindowMs
    );
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many registration attempts. Please try again shortly." },
        { status: 429 }
      );
    }

    const { data, error } = await parseJsonWithSizeLimit(request, 16384);
    if (error) return error;

    const parsed = registerSchema.safeParse(data);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Invalid registration input.",
        },
        { status: 400 }
      );
    }

    const { name, email, password } = parsed.data;
    const db = await getDb();

    const existing = await db.query<{ id: string }>(
      "SELECT id FROM users WHERE email = $1",
      [email]
    );
    if (existing.rows.length > 0) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const userId = crypto.randomUUID();
    const passwordHash = await hashPassword(password);

    await db.query(
      `INSERT INTO users (id, name, email, password_hash, role)
       VALUES ($1, $2, $3, $4, $5)`,
      [userId, name, email, passwordHash, "user"]
    );

    const token = await signSessionToken({
      sub: userId,
      email,
      name,
      role: "user",
    });

    const response = NextResponse.json(
      {
        user: {
          id: userId,
          name,
          email,
          role: "user",
          preferredModel: "gpt-4o-mini",
          preferredTone: "informative",
          targetWordCount: 500,
          temperature: 0.7,
        },
      },
      { status: 201 }
    );

    response.cookies.set({
      ...getSessionCookieOptions(),
      value: token,
    });

    return response;
  } catch (err) {
    return safeErrorResponse(err, "Unable to complete registration.");
  }
}
