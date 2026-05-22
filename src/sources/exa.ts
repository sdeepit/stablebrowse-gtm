/**
 * Exa search API — used for LinkedIn profile resolution, company research,
 * and content enrichment.
 */
import { Exa } from "exa-js";

let _exa: Exa | null = null;
function getExa(): Exa {
  const key = process.env.EXA_API_KEY;
  if (!key) throw new Error("EXA_API_KEY is required");
  if (!_exa) _exa = new Exa(key);
  return _exa;
}

export async function exaSearch(
  query: string,
  opts: { domain?: string; numResults?: number; maxChars?: number } = {},
): Promise<Array<{ url: string; title: string; text?: string; snippet?: string }>> {
  try {
    const searchOpts: any = {
      numResults: opts.numResults ?? 5,
      contents: { text: { maxCharacters: opts.maxChars ?? 2000 } },
    };
    if (opts.domain) searchOpts.includeDomains = [opts.domain];
    const res = await getExa().search(query, searchOpts);
    return res.results.map((r: any) => ({
      url: r.url,
      title: r.title ?? "",
      text: r.text,
      snippet: r.highlights?.[0] ?? r.text?.slice(0, 200),
    }));
  } catch {
    return [];
  }
}

export async function exaGetContents(url: string, maxChars = 8000): Promise<string | null> {
  try {
    const res = await getExa().getContents([url], { text: { maxCharacters: maxChars } } as any);
    const text = (res.results[0] as any)?.text as string | undefined;
    return text && text.trim().length > 50 ? text : null;
  } catch {
    return null;
  }
}

export async function resolveLinkedInProfile(
  name: string,
  company?: string,
  role?: string,
): Promise<string | null> {
  const q = [name, role, company].filter(Boolean).join(" ");
  if (!q) return null;
  const results = await exaSearch(q, { domain: "linkedin.com", numResults: 3 });
  const profile = results.find((r) => r.url.includes("/in/"));
  return profile ? profile.url.split("?")[0] : null;
}

export async function searchLinkedInPeople(
  query: string,
  numResults = 10,
): Promise<Array<{ url: string; title: string; snippet?: string }>> {
  return exaSearch(query, { domain: "linkedin.com", numResults });
}

export async function searchCompanyInfo(
  company: string,
  numResults = 5,
): Promise<Array<{ url: string; title: string; text?: string }>> {
  return exaSearch(`${company} company about`, { numResults });
}
