import { GoogleGenAI, Type } from "@google/genai";

export function getGenAI() {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    throw new Error("GEMINI_API_KEY is not set");
  }
  return new GoogleGenAI({ apiKey: key });
}

/** Structured assistant output + optional workspace actions */
export const markResponseSchema = {
  type: Type.OBJECT,
  required: ["message", "actions"],
  properties: {
    message: { type: Type.STRING, description: "Reply to the user in Markdown." },
    actions: {
      type: Type.ARRAY,
      description: "Workspace mutations to apply after this message.",
      items: {
        type: Type.OBJECT,
        required: ["op"],
        properties: {
          op: {
            type: Type.STRING,
            enum: [
              "createNode",
              "updateNode",
              "removeNode",
              "connect",
              "removeEdge",
            ],
          },
          id: { type: Type.STRING, description: "Entity id when updating/removing." },
          nodeType: {
            type: Type.STRING,
            enum: ["text", "idea", "prompt", "file"],
          },
          x: { type: Type.NUMBER },
          y: { type: Type.NUMBER },
          content: { type: Type.STRING },
          label: { type: Type.STRING },
          source: { type: Type.STRING },
          target: { type: Type.STRING },
          edgeId: { type: Type.STRING },
        },
      },
    },
  },
} as const;
