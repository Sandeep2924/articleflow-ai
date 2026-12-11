// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { POST as registerPost } from "@/app/api/auth/register/route";
import { POST as loginPost } from "@/app/api/auth/login/route";
import { GET as meGet } from "@/app/api/auth/me/route";
import { POST as logoutPost } from "@/app/api/auth/logout/route";
import { resetDbForTests } from "@/lib/db";
import { resetRateLimitsForTests } from "@/lib/security";

function makeJsonRequest(
  url: string,
  method: string,
  body?: unknown,
  cookie?: string
): NextRequest {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (cookie) headers["Cookie"] = cookie;

  return new NextRequest(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe("Authentication API", () => {
  beforeEach(async () => {
    await resetDbForTests();
    resetRateLimitsForTests();
  });

  it("registers a user, logs in, reads /api/auth/me, and logs out", async () => {
    const regReq = makeJsonRequest("http://localhost:3000/api/auth/register", "POST", {
      name: "Jordan Lee",
      email: "jordan@example.com",
      password: "SecurePass123",
    });
    const regRes = await registerPost(regReq);
    expect(regRes.status).toBe(201);
    const regData = (await regRes.json()) as { user: { email: string } };
    expect(regData.user.email).toBe("jordan@example.com");

    const setCookie = regRes.headers.get("set-cookie");
    expect(setCookie).toContain("articleflow_session=");

    // Duplicate registration should fail with 409
    const dupRes = await registerPost(
      makeJsonRequest("http://localhost:3000/api/auth/register", "POST", {
        name: "Jordan Lee",
        email: "jordan@example.com",
        password: "SecurePass123",
      })
    );
    expect(dupRes.status).toBe(409);

    // Wrong password should fail with 401
    const badLogin = await loginPost(
      makeJsonRequest("http://localhost:3000/api/auth/login", "POST", {
        email: "jordan@example.com",
        password: "WrongPassword1",
      })
    );
    expect(badLogin.status).toBe(401);

    // Valid login
    const loginRes = await loginPost(
      makeJsonRequest("http://localhost:3000/api/auth/login", "POST", {
        email: "jordan@example.com",
        password: "SecurePass123",
      })
    );
    expect(loginRes.status).toBe(200);
    const sessionCookie = loginRes.headers.get("set-cookie")?.split(";")[0] ?? "";

    // Authenticated /api/auth/me
    const meRes = await meGet(
      makeJsonRequest("http://localhost:3000/api/auth/me", "GET", undefined, sessionCookie)
    );
    expect(meRes.status).toBe(200);

    // Unauthenticated /api/auth/me
    const unauthMe = await meGet(
      makeJsonRequest("http://localhost:3000/api/auth/me", "GET")
    );
    expect(unauthMe.status).toBe(401);

    // Logout clears cookie
    const outRes = await logoutPost(
      makeJsonRequest("http://localhost:3000/api/auth/logout", "POST")
    );
    expect(outRes.status).toBe(200);
  });
});
