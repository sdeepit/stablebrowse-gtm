# stablebrowse-gtm

Go-to-market automation toolkit built on Apollo, Exa, and StableBrowse APIs.

## What it does

| Command | Description |
|---------|-------------|
| `prospect` | Find companies matching your ICP + auto-enrich decision makers via Apollo |
| `enrich` | Take a CSV of contacts and resolve LinkedIn, email, seniority via Apollo + Exa |
| `search-people` | Find people across LinkedIn/Twitter/Reddit matching a query |
| `export` | Convert JSON results to CSV for CRM import |

## Setup

```bash
npm install
cp .env.example .env   # fill in API keys
```

## Usage

```bash
# Find 20 ad agencies and their CEOs/founders
npm run prospect -- -i "digital advertising agencies" -l 20

# Enrich a CSV of contacts (company, name, title, linkedin_url columns)
npm run enrich -- -f input.csv -o output/enriched.csv

# Search for people talking about browser automation on LinkedIn
npm run search-people -- -q "browser automation agency CEO" -p linkedin

# Convert JSON results to CSV
npm run export -- -f output/prospects.json -o output/prospects.csv
```

## Architecture

```
src/
├── cli.ts                 # CLI entry point (commander)
├── sources/
│   ├── apollo.ts          # Apollo.io: people match, search, org enrichment
│   ├── exa.ts             # Exa: LinkedIn resolution, company research
│   └── stablebrowse.ts    # StableBrowse: cloud tasks + local browser agent
├── flows/
│   ├── prospect.ts        # Find companies + enrich decision makers
│   ├── enrich.ts          # Enrich contacts from CSV
│   ├── search-people.ts   # Multi-platform people search
│   └── export.ts          # CSV/JSON export
├── types/
│   └── index.ts           # Shared types
└── utils/                 # (future: rate limiting, caching)
```

## API Keys

| Key | Source | Used For |
|-----|--------|----------|
| `APOLLO_API_KEY` | [apollo.io](https://apollo.io) | People/org search, email enrichment |
| `EXA_API_KEY` | [exa.ai](https://exa.ai) | LinkedIn profile resolution, web search |
| `STABLEBROWSE_API_KEY` | StableBrowse cloud | Browser-based scraping, social MCP tools |
| `APIFY_API_KEY` | [apify.com](https://apify.com) | LinkedIn profile fallback |

## Data from initial GTM run

The `data/` directory contains the output from the first prospecting run:
- `data/ad-agency-prospects.csv` — 100 US ad agencies with decision maker LinkedIn profiles
- `data/report.md` — Full tier-by-tier report with pitch angles
