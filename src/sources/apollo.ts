/**
 * Apollo.io API client for people search, org search, and enrichment.
 *
 * Uses the v1 API: https://docs.apollo.io/reference
 * Key endpoints:
 *   - POST /people/match          — match by LinkedIn URL or name+company
 *   - POST /mixed_people/api_search — search people by org, title, etc.
 *   - POST /organizations/enrich  — enrich org by domain
 */
import type { ApolloPersonResult, ApolloSearchResponse, ApolloOrgResult } from "../types/index.js";

const BASE = "https://api.apollo.io/v1";
const TIMEOUT = 15_000;

function getKey(): string {
  const key = process.env.APOLLO_API_KEY;
  if (!key) throw new Error("APOLLO_API_KEY is required");
  return key;
}

// ── People Match ────────────────────────────────────────────────────────────

export async function matchByLinkedIn(
  linkedinUrl: string,
  includeEmail = false,
): Promise<ApolloPersonResult | null> {
  return matchPerson({ linkedin_url: linkedinUrl }, includeEmail);
}

export async function matchByName(
  name: string,
  company: string,
  includeEmail = false,
): Promise<ApolloPersonResult | null> {
  const [first_name, ...rest] = name.split(" ");
  return matchPerson(
    { first_name, last_name: rest.join(" ") || undefined, organization_name: company },
    includeEmail,
  );
}

async function matchPerson(
  params: Record<string, string | undefined>,
  includeEmail = false,
): Promise<ApolloPersonResult | null> {
  const body = { ...params, reveal_personal_emails: includeEmail };
  try {
    const res = await fetch(`${BASE}/people/match`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Api-Key": getKey() },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { person?: ApolloPersonResult };
    return data.person ?? null;
  } catch {
    return null;
  }
}

// ── People Search ───────────────────────────────────────────────────────────

export async function searchPeople(opts: {
  organization_name?: string;
  person_titles?: string[];
  person_seniorities?: string[];
  q_keywords?: string;
  person_locations?: string[];
  per_page?: number;
  page?: number;
}): Promise<ApolloSearchResponse> {
  try {
    const res = await fetch(`${BASE}/mixed_people/api_search`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Api-Key": getKey() },
      body: JSON.stringify({
        ...opts,
        per_page: opts.per_page ?? 10,
        page: opts.page ?? 1,
      }),
      signal: AbortSignal.timeout(TIMEOUT),
    });
    if (!res.ok) {
      const err = await res.text();
      console.warn(`[apollo] search failed (${res.status}): ${err.slice(0, 200)}`);
      return { people: [] };
    }
    return (await res.json()) as ApolloSearchResponse;
  } catch (e) {
    console.warn("[apollo] search error:", e instanceof Error ? e.message : e);
    return { people: [] };
  }
}

// ── Org Enrichment ──────────────────────────────────────────────────────────

export async function enrichOrg(domain: string): Promise<ApolloOrgResult | null> {
  try {
    const res = await fetch(`${BASE}/organizations/enrich?domain=${encodeURIComponent(domain)}`, {
      method: "GET",
      headers: { "X-Api-Key": getKey() },
      signal: AbortSignal.timeout(TIMEOUT),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { organization?: ApolloOrgResult };
    return data.organization ?? null;
  } catch {
    return null;
  }
}

// ── Bulk Match ──────────────────────────────────────────────────────────────

export async function bulkMatchByLinkedIn(
  urls: string[],
  includeEmail = false,
): Promise<Map<string, ApolloPersonResult>> {
  const results = new Map<string, ApolloPersonResult>();
  for (const url of urls) {
    const person = await matchByLinkedIn(url, includeEmail);
    if (person) results.set(url, person);
    await new Promise((r) => setTimeout(r, 250));
  }
  return results;
}
