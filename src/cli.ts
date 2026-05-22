#!/usr/bin/env node
/**
 * stablebrowse-gtm CLI
 *
 * Commands:
 *   prospect  — find companies matching ICP + enrich decision makers
 *   enrich    — enrich a CSV of contacts via Apollo/Exa/StableBrowse
 *   search-people — find people across LinkedIn/Twitter/Reddit
 *   export    — convert JSON results to CSV
 */
import "dotenv/config";
import { Command } from "commander";
import { readFileSync } from "node:fs";
import { parse } from "csv-parse/sync";
import { findProspects, enrichProspects } from "./flows/prospect.js";
import { enrichBatch, type EnrichInput } from "./flows/enrich.js";
import { searchPeople } from "./flows/search-people.js";
import { exportProspectsToCSV, exportEnrichResultsToCSV, exportToJSON } from "./flows/export.js";

const program = new Command();

program
  .name("stablebrowse-gtm")
  .description("Go-to-market automation: prospecting, enrichment, people search")
  .version("0.1.0");

// ── prospect ────────────────────────────────────────────────────────────────

program
  .command("prospect")
  .description("Find companies matching ICP and enrich decision makers")
  .requiredOption("-i, --industry <industry>", "Industry to search (e.g., 'digital advertising agencies')")
  .option("-k, --keywords <words...>", "Additional search keywords")
  .option("-t, --titles <titles...>", "Decision maker titles to find", ["CEO", "Founder", "CTO"])
  .option("-l, --limit <n>", "Max companies to find", "20")
  .option("-o, --output <path>", "Output file path", "output/prospects.csv")
  .option("--json", "Output as JSON instead of CSV")
  .action(async (opts) => {
    console.log(`Searching for ${opts.industry} companies...`);

    const prospects = await findProspects({
      industry: opts.industry,
      keywords: opts.keywords,
      limit: parseInt(opts.limit),
    });
    console.log(`Found ${prospects.length} companies. Enriching decision makers...`);

    const enriched = await enrichProspects(prospects, { titles: opts.titles });
    const withDMs = enriched.filter((e) => e.decision_makers.length > 0);
    console.log(`Enriched ${withDMs.length}/${enriched.length} companies with decision makers.`);

    if (opts.json) {
      exportToJSON(enriched, opts.output.replace(".csv", ".json"));
    } else {
      exportProspectsToCSV(enriched, opts.output);
    }
  });

// ── enrich ──────────────────────────────────────────────────────────────────

program
  .command("enrich")
  .description("Enrich contacts from CSV (company, name, title, linkedin_url)")
  .requiredOption("-f, --file <path>", "Input CSV file")
  .option("-o, --output <path>", "Output file path", "output/enriched.csv")
  .option("-c, --concurrency <n>", "Concurrent requests", "3")
  .action(async (opts) => {
    const raw = readFileSync(opts.file, "utf-8");
    const records = parse(raw, { columns: true, skip_empty_lines: true }) as EnrichInput[];
    console.log(`Loaded ${records.length} contacts from ${opts.file}`);

    const results = await enrichBatch(records, {
      concurrency: parseInt(opts.concurrency),
      onProgress: (done, total) => {
        process.stdout.write(`\r  Enriching... ${done}/${total}`);
      },
    });
    console.log("");

    const enrichedCount = results.filter((r) => r.enriched).length;
    console.log(`Enriched ${enrichedCount}/${results.length} contacts.`);
    exportEnrichResultsToCSV(results, opts.output);
  });

// ── search-people ───────────────────────────────────────────────────────────

program
  .command("search-people")
  .description("Find people across LinkedIn, Twitter, Reddit matching a query")
  .requiredOption("-q, --query <query>", "Search query")
  .option("-p, --platforms <platforms...>", "Platforms to search", ["linkedin"])
  .option("-l, --limit <n>", "Max results", "15")
  .option("-o, --output <path>", "Output file path", "output/people.json")
  .action(async (opts) => {
    console.log(`Searching for: ${opts.query}`);
    console.log(`Platforms: ${opts.platforms.join(", ")}`);

    const results = await searchPeople(opts.query, {
      platforms: opts.platforms,
      limit: parseInt(opts.limit),
    });

    console.log(`Found ${results.meta.total} people across ${results.meta.platforms_searched.join(", ")}`);
    exportToJSON(results, opts.output);

    // Print summary
    for (const r of results.results.slice(0, 10)) {
      const p = r.person;
      console.log(`  ${p.name ?? "?"} | ${p.title ?? "?"} @ ${p.company ?? "?"} | ${p.linkedin_url ?? "no LI"}`);
    }
  });

// ── export ──────────────────────────────────────────────────────────────────

program
  .command("export")
  .description("Convert JSON results to CSV")
  .requiredOption("-f, --file <path>", "Input JSON file")
  .option("-o, --output <path>", "Output CSV path", "output/export.csv")
  .action(async (opts) => {
    const data = JSON.parse(readFileSync(opts.file, "utf-8"));
    if (Array.isArray(data) && data[0]?.prospect) {
      exportProspectsToCSV(data, opts.output);
    } else if (Array.isArray(data) && data[0]?.company) {
      exportEnrichResultsToCSV(data, opts.output);
    } else {
      console.error("Unknown JSON format. Expected prospect or enrich results.");
      process.exit(1);
    }
  });

program.parse();
