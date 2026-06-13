export type BusinessArticle = {
  title: string;
  description: string | null;
  url: string;
  image: string | null;
  source: string;
  publishedAt: string | null;
};

/** Raw BBC Business RSS — thumbnails + editorial; no API key. */
export async function fetchBbcBusinessFeed(): Promise<BusinessArticle[]> {
  const res = await fetch("https://feeds.bbci.co.uk/news/business/rss.xml", {
    next: { revalidate: 0 },
    headers: { Accept: "application/rss+xml, application/xml, text/xml" },
  });
  if (!res.ok) return [];
  const xml = await res.text();
  const blocks = xml.split("<item>").slice(1);
  const out: BusinessArticle[] = [];
  for (const block of blocks) {
    if (out.length >= 28) break;
    const title =
      block.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/)?.[1]?.trim() ??
      block.match(/<title>([^<]+)<\/title>/)?.[1]?.trim();
    const link =
      block.match(/<link>([^<]+)<\/link>/)?.[1]?.trim()?.replace(/&amp;/g, "&") ??
      null;
    const description =
      block.match(/<description><!\[CDATA\[([\s\S]*?)\]\]><\/description>/)?.[1]
        ?.replace(/<[^>]+>/g, "")
        .trim() ?? null;
    const pubDate = block.match(/<pubDate>([^<]+)<\/pubDate>/)?.[1]?.trim() ?? null;
    const image =
      block.match(/<media:thumbnail[^>]*\surl="([^"]+)"/)?.[1] ?? null;
    if (!title || !link) continue;
    out.push({
      title,
      description,
      url: link,
      image,
      source: "BBC News",
      publishedAt: pubDate,
    });
  }
  return out;
}

export async function fetchNewsApiBusiness(): Promise<BusinessArticle[] | null> {
  const key = process.env.NEWSAPI_KEY?.trim();
  if (!key) return null;
  const u = new URL("https://newsapi.org/v2/top-headlines");
  u.searchParams.set("category", "business");
  u.searchParams.set("language", "en");
  u.searchParams.set("pageSize", "30");
  u.searchParams.set("apiKey", key);
  const res = await fetch(u.toString(), { next: { revalidate: 0 } });
  if (!res.ok) return [];
  const j = (await res.json()) as {
    status?: string;
    code?: string;
    message?: string;
    articles?: Array<{
      title?: string;
      description?: string | null;
      url?: string;
      urlToImage?: string | null;
      source?: { name?: string };
      publishedAt?: string | null;
    }>;
  };
  if (j.status === "error") return [];
  const list = j.articles ?? [];
  return list
    .filter((a) => a.title && a.url)
    .map((a) => ({
      title: a.title!,
      description: a.description ?? null,
      url: a.url!,
      image: a.urlToImage ?? null,
      source: a.source?.name ?? "News",
      publishedAt: a.publishedAt ?? null,
    }));
}
