import type { ApiPayload } from '../types';

export function formatNumber(value: number | null | undefined): string {
  return value == null
    ? '—'
    : new Intl.NumberFormat('en-US', {
        notation: 'compact',
        maximumFractionDigits: 2,
      }).format(value);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return 'Not available';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Not available'
    : date.toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
}

export function localDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function downloadFile(filename: string, contents: string, mimeType: string) {
  const blob = new Blob([contents], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function csvCell(value: string | number | null | undefined): string {
  const text = value == null ? '' : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export async function readApiResponse(response: Response): Promise<ApiPayload> {
  const raw = await response.text();
  if (!raw.trim()) {
    throw new Error(
      response.ok
        ? 'The analytics server returned an empty response. Please retry.'
        : `The analytics server returned HTTP ${response.status} without an error message.`,
    );
  }
  let payload: ApiPayload;
  try {
    payload = JSON.parse(raw) as ApiPayload;
  } catch {
    const contentType = response.headers.get('content-type') || 'unknown content type';
    throw new Error(
      `The server returned an unreadable response (HTTP ${response.status}, ${contentType}). Check that the latest app version is running, then retry.`,
    );
  }
  if (!response.ok || !payload.channel) {
    throw new Error(payload.error || `Channel lookup failed (HTTP ${response.status}).`);
  }
  return payload;
}
