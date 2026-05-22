// ── Core GTM types ──────────────────────────────────────────────────────────

export interface Prospect {
  company: string;
  website?: string;
  category?: string;
  employee_count?: number;
}

export interface DecisionMaker {
  name: string;
  title: string;
  company: string;
  linkedin_url?: string;
  email?: string;
  email_status?: string;
  seniority?: string;
  city?: string;
  state?: string;
  country?: string;
  photo_url?: string;
}

export interface EnrichedProspect {
  prospect: Prospect;
  decision_makers: DecisionMaker[];
  enriched_at: string;
}

// ── Apollo types ────────────────────────────────────────────────────────────

export interface ApolloPersonResult {
  id?: string;
  name?: string;
  first_name?: string;
  last_name?: string;
  title?: string;
  headline?: string;
  photo_url?: string;
  linkedin_url?: string;
  twitter_url?: string;
  github_url?: string;
  email?: string;
  email_status?: string;
  city?: string;
  state?: string;
  country?: string;
  seniority?: string;
  departments?: string[];
  employment_history?: Array<{
    title?: string;
    organization_name?: string;
    start_date?: string;
    end_date?: string | null;
    current?: boolean;
  }>;
  organization?: {
    name?: string;
    website_url?: string;
    estimated_num_employees?: number;
    industry?: string;
    city?: string;
    state?: string;
    country?: string;
  };
}

export interface ApolloOrgResult {
  id?: string;
  name?: string;
  website_url?: string;
  estimated_num_employees?: number;
  industry?: string;
  city?: string;
  state?: string;
  country?: string;
  linkedin_url?: string;
  phone?: string;
  founded_year?: number;
}

export interface ApolloSearchResponse {
  people?: ApolloPersonResult[];
  organizations?: ApolloOrgResult[];
  pagination?: { page: number; per_page: number; total_entries: number };
}

// ── StableBrowse types ──────────────────────────────────────────────────────

export interface StableBrowseTask {
  taskId: string;
  status: "pending" | "running" | "completed" | "failed";
  result?: string;
  structured_content?: Record<string, unknown>;
  error?: string;
}

// ── Search / Signal types ───────────────────────────────────────────────────

export interface Signal {
  platform: "twitter" | "reddit" | "hackernews" | "linkedin";
  content: string;
  url: string;
  posted_at: string;
  engagement: number;
  author_handle: string;
  author_display_name?: string;
  author_bio?: string;
}

export interface PersonSearchResult {
  person: {
    name?: string;
    title?: string;
    company?: string;
    seniority?: string;
    email?: string;
    linkedin_url?: string;
    bio?: string;
    followers?: number;
  };
  signal: Signal;
  score: number;
  why: string;
}

export interface SearchResult {
  results: PersonSearchResult[];
  meta: { total: number; query_used: string; platforms_searched: string[] };
}

// ── Export types ─────────────────────────────────────────────────────────────

export type ExportFormat = "csv" | "json";
