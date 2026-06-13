import { NextResponse } from "next/server";
import { getMarkSession } from "@/lib/get-session";
import { normalizeElevenLabsApiKey } from "@/lib/env-secret-normalize";
import { z } from "zod";

export const runtime = "nodejs";

const bodySchema = z.object({
  text: z.string().min(1).max(5000),
});

const DEFAULT_OUTPUT_FORMAT = "mp3_22050_32";
const DEFAULT_ELEVENLABS_VOICE_ID = "lUTamkMw7gOzZbFIwmq4";

function normalizeVoiceId(raw: string | undefined, fallback: string): string {
  let v = (raw?.trim() || fallback).replace(/^\uFEFF/, "");
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
    v = v.slice(1, -1).trim();
  }
  return v.replace(/\s+/g, "") || fallback;
}

type Attempt = { modelId: string; outputFormat: string };

/** Turbo first for more natural prosody when the plan supports it; flash as fallback. */
const ATTEMPTS: Attempt[] = [
  { modelId: "eleven_turbo_v2_5", outputFormat: "mp3_44100_128" },
  { modelId: "eleven_multilingual_v2", outputFormat: "mp3_44100_128" },
  { modelId: "eleven_flash_v2_5", outputFormat: DEFAULT_OUTPUT_FORMAT },
  { modelId: "eleven_multilingual_v2", outputFormat: DEFAULT_OUTPUT_FORMAT },
];

function parseElevenError(raw: string): { detail: string; code?: string } {
  let detail = raw.slice(0, 800);
  let code: string | undefined;
  try {
    const j = JSON.parse(raw) as {
      detail?: unknown;
      message?: string;
      code?: string;
    };
    code = typeof j.code === "string" ? j.code : undefined;
    if (typeof j.message === "string") {
      detail = j.message;
    } else if (Array.isArray(j.detail)) {
      detail = j.detail
        .map((d: { msg?: string }) => d?.msg)
        .filter(Boolean)
        .join("; ");
    } else if (typeof j.detail === "string") {
      detail = j.detail;
    } else if (j.detail && typeof j.detail === "object") {
      detail = JSON.stringify(j.detail).slice(0, 500);
    }
  } catch {
    /* keep */
  }
  return { detail, code };
}

export async function POST(req: Request) {
  const session = await getMarkSession();
  if (!session.isLoggedIn) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const key = normalizeElevenLabsApiKey(process.env.ELEVENLABS_API_KEY);
  if (!key) {
    return NextResponse.json(
      {
        error: "ELEVENLABS_API_KEY missing",
        detail: "Add your key to .env or the client will use the browser voice.",
        useBrowserTts: true,
      },
      { status: 503 },
    );
  }

  const voiceId = normalizeVoiceId(
    process.env.ELEVENLABS_VOICE_ID,
    DEFAULT_ELEVENLABS_VOICE_ID,
  );
  const envModel = process.env.ELEVENLABS_MODEL_ID?.trim();
  const envFormat = process.env.ELEVENLABS_OUTPUT_FORMAT?.trim();

  const attempts: Attempt[] = [];
  if (envModel) {
    attempts.push({
      modelId: envModel,
      outputFormat: envFormat || DEFAULT_OUTPUT_FORMAT,
    });
  }
  for (const a of ATTEMPTS) {
    if (!attempts.some((x) => x.modelId === a.modelId && x.outputFormat === a.outputFormat)) {
      attempts.push(a);
    }
  }

  let lastDetail = "Unknown error";
  let lastCode: string | undefined;
  let lastHttpStatus = 0;

  for (const { modelId, outputFormat } of attempts) {
    const url = new URL(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`,
    );
    url.searchParams.set("output_format", outputFormat);

    const upstream = await fetch(url.toString(), {
      method: "POST",
      headers: {
        "xi-api-key": key,
        "Content-Type": "application/json",
        Accept: "audio/mpeg,audio/*,*/*",
      },
      body: JSON.stringify({
        text: parsed.data.text,
        model_id: modelId,
      }),
    });

    if (upstream.ok) {
      const buf = Buffer.from(await upstream.arrayBuffer());
      return new NextResponse(buf, {
        headers: {
          "Content-Type": "audio/mpeg",
          "Cache-Control": "no-store",
        },
      });
    }

    const raw = await upstream.text();
    const { detail, code } = parseElevenError(raw);
    lastDetail = detail || raw.slice(0, 300);
    lastCode = code;
    lastHttpStatus = upstream.status;
  }

  const paidHint =
    lastCode === "paid_plan_required"
      ? " Try ELEVENLABS_VOICE_ID from an Instant Voice Clone you own (free API tier cannot use premade library voices)."
      : "";
  const hint401 =
    lastHttpStatus === 401
      ? " HTTP 401 = invalid or revoked API key, or wrong header. Regenerate the key in ElevenLabs and restart the server."
      : "";
  const hint403 =
    lastHttpStatus === 403
      ? " HTTP 403 = plan does not allow this model or output_format. Try ELEVENLABS_OUTPUT_FORMAT=mp3_22050_32 or set ELEVENLABS_MODEL_ID=eleven_flash_v2_5."
      : "";
  return NextResponse.json(
    {
      error: "ElevenLabs TTS failed after retries",
      detail: `${lastDetail}${paidHint}${hint401}${hint403}`.slice(0, 1200),
      useBrowserTts: true,
      elevenlabsStatus: lastHttpStatus,
      attempts: attempts.length,
    },
    { status: 502 },
  );
}
