import { NextRequest, NextResponse } from "next/server";
import {
  getSessionCookieOptions,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getEnvConfig } from "@/lib/env";
import {
  checkRateLimit,
  getClientIp,
  loginSchema,
  parseJsonWithSizeLimit,
  safeErrorResponse,
  verifyCsrfAndOrigin,
} from "@/lib/security";

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: "user" | "admin";
  preferred_model: string;
  preferred_tone: string;
  target_word_count: number;
  temperature: number;
}

export async function POST(request: NextRequest) {
  try {
    if (!verifyCsrfAndOrigin(request)) {
      return NextResponse.json({ error: "Forbidden origin." }, { status: 403 });
    }

    const { rateLimitAuthMax, rateLimitWindowMs } = getEnvConfig();
    const ip = getClientIp(request);
    const rate = checkRateLimit(
      `auth:login:${ip}`,
      rateLimitAuthMax,
      rateLimitWindowMs
    );
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please try again shortly." },
        { status: 429 }
      );
    }

    const { data, error } = await parseJsonWithSizeLimit(request, 16384);
    if (error) return error;

    const parsed = loginSchema.safeParse(data);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid login input." },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;
    const db = await getDb();

    const result = await db.query<UserRow>(
      `SELECT id, name, email, password_hash, role, preferred_model, preferred_tone, target_word_count, temperature
       FROM users WHERE email = $1`,
      [email]
    );

    const user = result.rows[0];
    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(password, user.password_hash);
    if (!valid) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const token = await signSessionToken({
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    const response = NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        preferredModel: user.preferred_model,
        preferredTone: user.preferred_tone,
        targetWordCount: user.target_word_count,
        temperature: user.temperature,
      },
    });

    response.cookies.set({
      ...getSessionCookieOptions(),
      value: token,
    });

    return response;
  } catch (err) {
    return safeErrorResponse(err, "Unable to sign in.");
  }
}
