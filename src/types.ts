export interface ParsedTable {
  index: number;
  id: string | null;
  headers: string[];
  rows: string[][];
}

export interface ParsedLink {
  text: string;
  href: string;
}

export interface ParsedHeading {
  tag: string;
  text: string;
}

export interface CloudflareDiagnostic {
  detected: boolean;
  errorCode: string | null;
  rayId: string | null;
  headline: string | null;
  message: string | null;
}

export interface ParsedAnalysis {
  title: string;
  metaDescription: string | null;
  headings: ParsedHeading[];
  tables: ParsedTable[];
  links: ParsedLink[];
  cloudflare: CloudflareDiagnostic;
  stats: {
    byteLength: number;
    elementCount: number;
    tableCount: number;
    linkCount: number;
    headingCount: number;
  };
}

export interface FetchResponsePayload {
  status: number;
  statusText: string;
  finalUrl: string;
  elapsedMs: number;
  headers: Record<string, string>;
  html: string;
  truncated: boolean;
  analysis: ParsedAnalysis;
}
