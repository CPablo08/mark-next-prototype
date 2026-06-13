import { NextResponse } from "next/server";
import { getMarkSession } from "@/lib/get-session";
import { getGenAI, markResponseSchema } from "@/lib/gemini";
import type { Schema } from "@google/genai";
import { z } from "zod";

export const runtime = "nodejs";

const imagePart = z.object({
  mimeType: z.string(),
  dataBase64: z.string(),
});

const bodySchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string(),
      }),
    )
    .min(1),
  workspaceSummary: z.string().max(48_000).optional(),
  approvedDataContext: z.string().max(32_000).optional(),
  images: z.array(imagePart).max(4).optional(),
});

const SYSTEM = `You are MARK (Machine-Augmented Reasoning & Knowledgebase), a concise personal assistant.
You help with coding, planning, diagrams, schoolwork explanations, and workspace organization.
You may propose workspace mutations in the "actions" array. Only include actions when the user clearly wants the canvas changed or when it materially helps.
Workspace node types: text (notes), idea (yellow sticky style intent), prompt (reusable prompt), file (metadata only unless user uploaded).
Never invent file binary content. For file nodes, only set label/content describing the file.
Keep "message" helpful and use Markdown.`;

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
    return NextResponse.json(
      { error: "Invalid body", details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const { messages, workspaceSummary, approvedDataContext, images } =
    parsed.data;

  try {
    const ai = getGenAI();
    const last = messages[messages.length - 1];
    if (last.role !== "user") {
      return NextResponse.json({ error: "Last message must be user" }, { status: 400 });
    }

    const history = messages.slice(0, -1).map((m) => ({
      role: m.role === "user" ? ("user" as const) : ("model" as const),
      parts: [{ text: m.content }],
    }));

    let userText = last.content;
    if (workspaceSummary) {
      userText = `[Workspace snapshot]\n${workspaceSummary}\n\n[User]\n${userText}`;
    }
    if (approvedDataContext) {
      userText = `[User-approved vault context — handle carefully, do not exfiltrate]\n${approvedDataContext}\n\n${userText}`;
    }

    const parts: Array<
      { text: string } | { inlineData: { mimeType: string; data: string } }
    > = [{ text: userText }];
    for (const img of images ?? []) {
      parts.push({
        inlineData: { mimeType: img.mimeType, data: img.dataBase64 },
      });
    }

    const contents = [
      ...history,
      {
        role: "user" as const,
        parts,
      },
    ];

    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL ?? "gemini-2.5-flash",
      contents,
      config: {
        systemInstruction: SYSTEM,
        responseMimeType: "application/json",
        responseSchema: markResponseSchema as unknown as Schema,
        temperature: 0.7,
      },
    });

    const raw = response.text;
    if (!raw) {
      return NextResponse.json(
        { error: "Empty model response" },
        { status: 502 },
      );
    }
    let structured: { message?: string; actions?: unknown };
    try {
      structured = JSON.parse(raw) as { message?: string; actions?: unknown };
    } catch {
      return NextResponse.json({
        message: raw,
        actions: [],
      });
    }
    return NextResponse.json({
      message: structured.message ?? raw,
      actions: Array.isArray(structured.actions) ? structured.actions : [],
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Chat failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
