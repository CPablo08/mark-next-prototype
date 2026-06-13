/** Normalize API keys often broken by .env quoting or accidental spaces. */
export function normalizeElevenLabsApiKey(raw: string | undefined | null): string {
  if (raw == null) return "";
  let s = String(raw).trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    s = s.slice(1, -1).trim();
  }
  s = s.replace(/^\uFEFF/, "");
  s = s.replace(/\s+/g, "");
  return s;
}

export function elevenLabsKeyNeedsCleanup(raw: string | undefined | null): boolean {
  if (raw == null || !String(raw).trim()) return false;
  return String(raw).trim() !== normalizeElevenLabsApiKey(raw);
}
