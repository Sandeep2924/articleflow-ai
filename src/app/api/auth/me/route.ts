import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { safeErrorResponse } from "@/lib/security";

interface UserProfileRow {
  id: string;
  name: string;
  email: string;
  role: string;
  preferred_model: string;
  preferred_tone: string;
  target_word_count: number;
  temperature: number;
  created_at: string;
}

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const db = await getDb();
    const result = await db.query<UserProfileRow>(
      `SELECT id, name, email, role, preferred_model, preferred_tone, target_word_count, temperature, created_at
       FROM users WHERE id = $1`,
      [session.sub]
    );

    const user = result.rows[0];
    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        preferredModel: user.preferred_model,
        preferredTone: user.preferred_tone,
        targetWordCount: user.target_word_count,
        temperature: user.temperature,
        createdAt: user.created_at,
      },
    });
  } catch (err) {
    return safeErrorResponse(err, "Unable to fetch user profile.");
  }
}
