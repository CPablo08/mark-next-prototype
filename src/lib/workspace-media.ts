/** Resolve common video URLs to an embeddable src (YouTube / Vimeo) or direct file. */
export type VideoEmbed =
  | { kind: "iframe"; src: string }
  | { kind: "video"; src: string };

export function videoEmbedFromUrl(raw: string): VideoEmbed | null {
  const url = raw.trim();
  if (!url) return null;
  if (!/^https?:\/\//i.test(url)) {
    if (/\.(mp4|webm|ogg)(\?|$)/i.test(url)) return { kind: "video", src: url };
    return null;
  }
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    if (host === "youtu.be") {
      const id = u.pathname.replace(/^\//, "").split("/")[0];
      if (id && /^[\w-]{6,}$/.test(id)) {
        return { kind: "iframe", src: `https://www.youtube-nocookie.com/embed/${id}` };
      }
    }
    if (host.endsWith("youtube.com")) {
      const v = u.searchParams.get("v");
      if (v && /^[\w-]{6,}$/.test(v)) {
        return { kind: "iframe", src: `https://www.youtube-nocookie.com/embed/${v}` };
      }
      const m = u.pathname.match(/^\/embed\/([\w-]+)/);
      if (m?.[1]) return { kind: "iframe", src: `https://www.youtube-nocookie.com/embed/${m[1]}` };
    }
    if (host.endsWith("vimeo.com")) {
      const m = u.pathname.match(/\/(\d+)/);
      if (m?.[1]) {
        return { kind: "iframe", src: `https://player.vimeo.com/video/${m[1]}` };
      }
    }
  } catch {
    return null;
  }
  if (/\.(mp4|webm|ogg)(\?|$)/i.test(url)) return { kind: "video", src: url };
  return { kind: "video", src: url };
}

export function isSafeHttpUrl(url: string): boolean {
  const t = url.trim();
  if (!t) return false;
  try {
    const u = new URL(t);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}
