import { NextRequest, NextResponse } from "next/server";
import { getSessionCookieOptions, SESSION_COOKIE_NAME } from "@/lib/auth";
import { verifyCsrfAndOrigin } from "@/lib/security";

export async function POST(request: NextRequest) {
  if (!verifyCsrfAndOrigin(request)) {
    return NextResponse.json({ error: "Forbidden origin." }, { status: 403 });
  }

  const response = NextResponse.json({ success: true });
  response.cookies.set({
    ...getSessionCookieOptions(0),
    name: SESSION_COOKIE_NAME,
    value: "",
  });
  return response;
}
