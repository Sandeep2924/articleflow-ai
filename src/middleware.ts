import { NextRequest, NextResponse } from "next/server";
import { getEnvConfig } from "./lib/env";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Handle CORS for /api routes
  if (pathname.startsWith("/api/")) {
    const origin = request.headers.get("origin");
    const { allowedOrigins, appUrl } = getEnvConfig();
    const host = request.headers.get("host");
    const allowed = new Set([...allowedOrigins, appUrl]);
    if (host) {
      allowed.add(`http://${host}`);
      allowed.add(`https://${host}`);
    }

    if (request.method === "OPTIONS") {
      if (origin && !allowed.has(origin)) {
        return new NextResponse(null, { status: 403 });
      }
      return new NextResponse(null, {
        status: 204,
        headers: {
          ...(origin ? { "Access-Control-Allow-Origin": origin } : {}),
          "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization",
          "Access-Control-Allow-Credentials": "true",
        },
      });
    }

    const response = NextResponse.next();
    if (origin && allowed.has(origin)) {
      response.headers.set("Access-Control-Allow-Origin", origin);
      response.headers.set("Access-Control-Allow-Credentials", "true");
    }
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*"],
};
