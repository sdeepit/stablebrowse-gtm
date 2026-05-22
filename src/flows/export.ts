/**
 * Export flow — write enriched prospects to CSV or JSON.
 */
import { stringify } from "csv-stringify/sync";
import { writeFileSync } from "node:fs";
import type { EnrichedProspect } from "../types/index.js";
import type { EnrichOutput } from "./enrich.js";

export function exportProspectsToCSV(data: EnrichedProspect[], outPath: string): void {
  const rows: Record<string, string>[] = [];
  for (const ep of data) {
    for (const dm of ep.decision_makers) {
      rows.push({
        company: ep.prospect.company,
        website: ep.prospect.website ?? "",
        category: ep.prospect.category ?? "",
        name: dm.name,
        title: dm.title,
        linkedin_url: dm.linkedin_url ?? "",
        email: dm.email ?? "",
        seniority: dm.seniority ?? "",
        city: dm.city ?? "",
        state: dm.state ?? "",
        enriched_at: ep.enriched_at,
      });
    }
  }
  const csv = stringify(rows, { header: true });
  writeFileSync(outPath, csv);
  console.log(`Wrote ${rows.length} rows to ${outPath}`);
}

export function exportEnrichResultsToCSV(data: EnrichOutput[], outPath: string): void {
  const rows = data.map((d) => ({
    company: d.company,
    name: d.resolved_name ?? d.name ?? "",
    title: d.resolved_title ?? d.title ?? "",
    linkedin_url: d.linkedin_url ?? "",
    email: d.email ?? "",
    email_status: d.email_status ?? "",
    seniority: d.seniority ?? "",
    city: d.city ?? "",
    state: d.state ?? "",
    enriched: String(d.enriched),
  }));
  const csv = stringify(rows, { header: true });
  writeFileSync(outPath, csv);
  console.log(`Wrote ${rows.length} rows to ${outPath}`);
}

export function exportToJSON(data: unknown, outPath: string): void {
  writeFileSync(outPath, JSON.stringify(data, null, 2));
  console.log(`Wrote JSON to ${outPath}`);
}
