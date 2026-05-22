/**
 * Prospect flow — find companies matching ICP criteria using web search
 * and Apollo org enrichment.
 */
import { exaSearch } from "../sources/exa.js";
import { searchPeople } from "../sources/apollo.js";
import type { Prospect, DecisionMaker, EnrichedProspect } from "../types/index.js";

export interface ProspectQuery {
  industry: string;
  keywords?: string[];
  titles?: string[];
  locations?: string[];
  limit?: number;
}

export async function findProspects(query: ProspectQuery): Promise<Prospect[]> {
  const searchTerms = [
    query.industry,
    ...(query.keywords ?? []),
    "agency",
    "USA",
    "2026",
  ].join(" ");

  const results = await exaSearch(searchTerms, {
    numResults: Math.min(query.limit ?? 20, 50),
    maxChars: 500,
  });

  const prospects: Prospect[] = [];
  for (const r of results) {
    const domain = new URL(r.url).hostname.replace("www.", "");
    prospects.push({
      company: r.title.split(/[|–—-]/)[0].trim(),
      website: domain,
      category: query.industry,
    });
  }

  return dedup(prospects);
}

export async function findDecisionMakers(
  company: string,
  opts?: { titles?: string[]; seniorities?: string[] },
): Promise<DecisionMaker[]> {
  const titles = opts?.titles ?? ["CEO", "Founder", "CTO", "VP Marketing", "Head of Growth", "COO"];
  const seniorities = opts?.seniorities ?? ["founder", "c_suite", "vp", "director"];

  const res = await searchPeople({
    organization_name: company,
    person_titles: titles,
    person_seniorities: seniorities,
    per_page: 5,
  });

  return (res.people ?? []).map((p) => ({
    name: [p.first_name, p.last_name].filter(Boolean).join(" ") || p.name || "Unknown",
    title: p.title ?? "",
    company,
    linkedin_url: p.linkedin_url,
    email: p.email,
    email_status: p.email_status,
    seniority: p.seniority,
    city: p.city,
    state: p.state,
    country: p.country,
    photo_url: p.photo_url,
  }));
}

export async function enrichProspects(
  prospects: Prospect[],
  opts?: { titles?: string[]; concurrency?: number },
): Promise<EnrichedProspect[]> {
  const concurrency = opts?.concurrency ?? 3;
  const results: EnrichedProspect[] = [];

  for (let i = 0; i < prospects.length; i += concurrency) {
    const batch = prospects.slice(i, i + concurrency);
    const enriched = await Promise.all(
      batch.map(async (prospect) => {
        const dms = await findDecisionMakers(prospect.company, { titles: opts?.titles });
        return {
          prospect,
          decision_makers: dms,
          enriched_at: new Date().toISOString(),
        };
      }),
    );
    results.push(...enriched);
    if (i + concurrency < prospects.length) {
      await new Promise((r) => setTimeout(r, 1000)); // rate limit
    }
  }

  return results;
}

function dedup(prospects: Prospect[]): Prospect[] {
  const seen = new Set<string>();
  return prospects.filter((p) => {
    const key = (p.website ?? p.company).toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
