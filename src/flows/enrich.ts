/**
 * Enrich flow — take a CSV of companies/contacts and enrich via Apollo + Exa.
 * Resolves LinkedIn profiles, gets emails, fills in missing data.
 */
import { matchByLinkedIn, matchByName } from "../sources/apollo.js";
import { resolveLinkedInProfile } from "../sources/exa.js";
import type { DecisionMaker } from "../types/index.js";

export interface EnrichInput {
  company: string;
  name?: string;
  title?: string;
  linkedin_url?: string;
}

export interface EnrichOutput extends EnrichInput {
  linkedin_url?: string;
  email?: string;
  email_status?: string;
  seniority?: string;
  city?: string;
  state?: string;
  resolved_name?: string;
  resolved_title?: string;
  enriched: boolean;
}

export async function enrichContact(input: EnrichInput): Promise<EnrichOutput> {
  const base: EnrichOutput = { ...input, enriched: false };

  // Step 1: If we have LinkedIn, match via Apollo
  if (input.linkedin_url) {
    const person = await matchByLinkedIn(input.linkedin_url, true);
    if (person) {
      return {
        ...base,
        resolved_name: person.name ?? input.name,
        resolved_title: person.title ?? input.title,
        email: person.email,
        email_status: person.email_status,
        seniority: person.seniority,
        city: person.city,
        state: person.state,
        enriched: true,
      };
    }
  }

  // Step 2: If we have name + company, try Apollo name match
  if (input.name && input.company) {
    const person = await matchByName(input.name, input.company, true);
    if (person) {
      return {
        ...base,
        linkedin_url: person.linkedin_url ?? input.linkedin_url,
        resolved_name: person.name ?? input.name,
        resolved_title: person.title ?? input.title,
        email: person.email,
        email_status: person.email_status,
        seniority: person.seniority,
        city: person.city,
        state: person.state,
        enriched: true,
      };
    }
  }

  // Step 3: If no LinkedIn URL, try resolving via Exa
  if (!input.linkedin_url && input.name) {
    const url = await resolveLinkedInProfile(input.name, input.company, input.title);
    if (url) {
      base.linkedin_url = url;
      const person = await matchByLinkedIn(url, true);
      if (person) {
        return {
          ...base,
          resolved_name: person.name ?? input.name,
          resolved_title: person.title ?? input.title,
          email: person.email,
          email_status: person.email_status,
          seniority: person.seniority,
          city: person.city,
          state: person.state,
          enriched: true,
        };
      }
    }
  }

  return base;
}

export async function enrichBatch(
  inputs: EnrichInput[],
  opts?: { concurrency?: number; onProgress?: (done: number, total: number) => void },
): Promise<EnrichOutput[]> {
  const concurrency = opts?.concurrency ?? 3;
  const results: EnrichOutput[] = [];
  let done = 0;

  for (let i = 0; i < inputs.length; i += concurrency) {
    const batch = inputs.slice(i, i + concurrency);
    const enriched = await Promise.all(batch.map(enrichContact));
    results.push(...enriched);
    done += batch.length;
    opts?.onProgress?.(done, inputs.length);
    if (i + concurrency < inputs.length) {
      await new Promise((r) => setTimeout(r, 500));
    }
  }

  return results;
}
