import { NextRequest, NextResponse } from "next/server";
import { getOrCreatePublicSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getEnvConfig } from "@/lib/env";
import {
  parseJsonWithSizeLimit,
  safeErrorResponse,
  updateSettingsSchema,
  verifyCsrfAndOrigin,
} from "@/lib/security";

interface UserSettingsRow {
  id: string;
  name: string;
  email: string;
  role: string;
  preferred_model: string;
  preferred_tone: string;
  target_word_count: number;
  temperature: number;
}

export async function GET(request: NextRequest) {
  try {
    const session = await getOrCreatePublicSession(request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const db = await getDb();
    const res = await db.query<UserSettingsRow>(
      `SELECT id, name, email, role, preferred_model, preferred_tone, target_word_count, temperature
       FROM users WHERE id = $1`,
      [session.sub]
    );
    const user = res.rows[0];
    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const env = getEnvConfig();
    const n8nConfigured = Boolean(
      env.n8nWebhookUrl && !env.n8nWebhookUrl.includes("your-n8n-instance")
    );
    const openAiConfigured = Boolean(
      env.openAiApiKey && !env.openAiApiKey.includes("sk-your-openai-api-key")
    );
    const groqConfigured = Boolean(
      env.groqApiKey && !env.groqApiKey.includes("gsk_your-groq-api-key")
    );

    return NextResponse.json({
      settings: {
        name: user.name,
        email: user.email,
        role: user.role,
        preferredModel: user.preferred_model,
        preferredTone: user.preferred_tone,
        targetWordCount: user.target_word_count,
        temperature: Number(user.temperature),
      },
      integrations: {
        n8nConfigured,
        groqConfigured,
        openAiConfigured,
        generationMode: env.generationMode,
      },
    });
  } catch (err) {
    return safeErrorResponse(err, "Unable to load settings.");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    if (!verifyCsrfAndOrigin(request)) {
      return NextResponse.json({ error: "Forbidden origin." }, { status: 403 });
    }

    const session = await getOrCreatePublicSession(request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const { data, error } = await parseJsonWithSizeLimit(request, 16384);
    if (error) return error;

    const parsed = updateSettingsSchema.safeParse(data);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid settings input." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const currentRes = await db.query<UserSettingsRow>(
      `SELECT id, name, email, role, preferred_model, preferred_tone, target_word_count, temperature
       FROM users WHERE id = $1`,
      [session.sub]
    );
    const current = currentRes.rows[0];
    if (!current) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const updated = await db.query<UserSettingsRow>(
      `UPDATE users
       SET name = $1,
           preferred_model = $2,
           preferred_tone = $3,
           target_word_count = $4,
           temperature = $5,
           updated_at = NOW()
       WHERE id = $6
       RETURNING id, name, email, role, preferred_model, preferred_tone, target_word_count, temperature`,
      [
        parsed.data.name ?? current.name,
        parsed.data.preferredModel ?? current.preferred_model,
        parsed.data.preferredTone ?? current.preferred_tone,
        parsed.data.targetWordCount ?? current.target_word_count,
        parsed.data.temperature ?? current.temperature,
        session.sub,
      ]
    );

    const user = updated.rows[0];
    return NextResponse.json({
      settings: {
        name: user.name,
        email: user.email,
        role: user.role,
        preferredModel: user.preferred_model,
        preferredTone: user.preferred_tone,
        targetWordCount: user.target_word_count,
        temperature: Number(user.temperature),
      },
    });
  } catch (err) {
    return safeErrorResponse(err, "Unable to update settings.");
  }
}
