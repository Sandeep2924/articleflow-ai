import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { getEnvConfig, getJwtSecret } from "./env";

export const SESSION_COOKIE_NAME = "articleflow_session";
export const PUBLIC_USER_ID = "00000000-0000-0000-0000-000000000001";
export const PUBLIC_USER_EMAIL = "public@articleflow.ai";
export const PUBLIC_USER_NAME = "Public Workspace";

export interface SessionPayload {
  sub: string;
  email: string;
  name: string;
  role: "user" | "admin";
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function signSessionToken(
  payload: SessionPayload
): Promise<string> {
  const { jwtExpiresIn } = getEnvConfig();
  return new SignJWT({
    email: payload.email,
    name: payload.name,
    role: payload.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(jwtExpiresIn)
    .sign(getJwtSecret());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret(), {
      algorithms: ["HS256"],
    });
    if (!payload.sub || typeof payload.email !== "string") {
      return null;
    }
    return {
      sub: payload.sub,
      email: payload.email,
      name: typeof payload.name === "string" ? payload.name : "User",
      role: payload.role === "admin" ? "admin" : "user",
    };
  } catch {
    return null;
  }
}

export async function getSessionFromRequest(
  request?: NextRequest
): Promise<SessionPayload | null> {
  let token: string | undefined;

  if (request) {
    token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    if (!token) {
      const authHeader = request.headers.get("authorization");
      if (authHeader?.startsWith("Bearer ")) {
        token = authHeader.slice(7).trim();
      }
    }
  } else {
    const cookieStore = cookies();
    token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  }

  if (!token) return null;
  return verifySessionToken(token);
}

export async function getOrCreatePublicSession(
  request?: NextRequest
): Promise<SessionPayload> {
  const existing = await getSessionFromRequest(request);
  if (existing) {
    return existing;
  }

  const { getDb } = await import("./db");
  const db = await getDb();
  const found = await db.query<{ id: string }>(
    "SELECT id FROM users WHERE id = $1",
    [PUBLIC_USER_ID]
  );

  if (found.rows.length === 0) {
    const { groqDefaultModel } = getEnvConfig();
    await db.query(
      `INSERT INTO users (id, name, email, password_hash, role, preferred_model, preferred_tone, target_word_count, temperature)
       VALUES ($1, $2, $3, $4, 'user', $5, 'informative', 500, 0.7)
       ON CONFLICT (id) DO NOTHING`,
      [
        PUBLIC_USER_ID,
        PUBLIC_USER_NAME,
        PUBLIC_USER_EMAIL,
        "public-guest-no-login",
        groqDefaultModel,
      ]
    );
  }

  return {
    sub: PUBLIC_USER_ID,
    email: PUBLIC_USER_EMAIL,
    name: PUBLIC_USER_NAME,
    role: "user",
  };
}

export function getSessionCookieOptions(maxAgeSeconds = 60 * 60 * 24 * 7) {
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  };
}
