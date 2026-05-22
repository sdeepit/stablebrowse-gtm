/**
 * Search people flow — find decision makers across social platforms
 * using StableBrowse social MCP + Exa + Apollo enrichment.
 *
 * Ported from stablebrowse-agent/src/people/search.ts
 */
import { exaSearch } from "../sources/exa.js";
import { matchByLinkedIn } from "../sources/apollo.js";
import { runTaskAndWait } from "../sources/stablebrowse.js";
import type { Signal, PersonSearchResult, SearchResult } from "../types/index.js";

export interface SearchPeopleOptions {
  platforms?: Array<"linkedin" | "twitter" | "reddit">;
  titles?: string[];
  limit?: number;
}

export async function searchPeople(
  query: string,
  opts: SearchPeopleOptions = {},
): Promise<SearchResult> {
  const platforms = opts.platforms ?? ["linkedin"];
  const limit = Math.min(opts.limit ?? 15, 50);
  const searched: string[] = [];
  const allSignals: Signal[] = [];

  // LinkedIn via Exa
  if (platforms.includes("linkedin")) {
    const results = await exaSearch(query, { domain: "linkedin.com", numResults: limit, maxChars: 500 });
    for (const r of results) {
      if (!r.url.includes("/in/")) continue;
      allSignals.push({
        platform: "linkedin",
        content: r.snippet ?? r.text ?? r.title,
        url: r.url.split("?")[0],
        posted_at: "",
        engagement: 0,
        author_handle: r.url.match(/linkedin\.com\/in\/([^/?]+)/)?.[1] ?? "",
      });
    }
    searched.push("linkedin");
  }

  // Twitter via StableBrowse cloud task
  if (platforms.includes("twitter")) {
    try {
      const task = await runTaskAndWait(
        `Search Twitter for: ${query}. Return the top 10 tweets with author names, handles, and tweet text.`,
        { timeoutMs: 60_000 },
      );
      if (task.status === "completed" && task.result) {
        searched.push("twitter");
        // Parse results — StableBrowse returns structured text
      }
    } catch (e) {
      console.warn("[search-people] twitter via StableBrowse failed:", e instanceof Error ? e.message : e);
    }
  }

  // Reddit via StableBrowse cloud task
  if (platforms.includes("reddit")) {
    try {
      const task = await runTaskAndWait(
        `Search Reddit for: ${query}. Return the top 10 posts with titles, authors, subreddits, and scores.`,
        { timeoutMs: 60_000 },
      );
      if (task.status === "completed" && task.result) {
        searched.push("reddit");
      }
    } catch (e) {
      console.warn("[search-people] reddit via StableBrowse failed:", e instanceof Error ? e.message : e);
    }
  }

  // Enrich LinkedIn signals with Apollo
  const enriched: PersonSearchResult[] = await Promise.all(
    allSignals.slice(0, limit).map(async (signal) => {
      const linkedinUrl = signal.platform === "linkedin" ? signal.url : undefined;
      const apollo = linkedinUrl ? await matchByLinkedIn(linkedinUrl).catch(() => null) : null;

      return {
        person: {
          name: apollo?.name ?? signal.author_display_name,
          title: apollo?.title,
          company: apollo?.organization?.name,
          seniority: apollo?.seniority,
          email: apollo?.email,
          linkedin_url: apollo?.linkedin_url ?? linkedinUrl,
        },
        signal,
        score: apollo ? 0.8 : 0.5,
        why: apollo ? "Apollo match found" : "LinkedIn profile found via Exa",
      };
    }),
  );

  return {
    results: enriched.sort((a, b) => b.score - a.score).slice(0, limit),
    meta: { total: enriched.length, query_used: query, platforms_searched: searched },
  };
}
