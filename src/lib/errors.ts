/** Readable text for any thrown value — Supabase errors are plain objects, not Error instances. */
export function errorText(e: unknown): string {
  if (e instanceof Error && e.message) return e.message;
  if (typeof e === 'string') return e;
  if (e && typeof e === 'object') {
    const o = e as { message?: unknown; error?: unknown; details?: unknown; hint?: unknown; code?: unknown };
    const main = [o.message, o.error].find((v) => typeof v === 'string' && v);
    const extra = [o.details, o.hint].filter((v) => typeof v === 'string' && v).join(' ');
    if (main) return [main, extra, o.code ? `(${String(o.code)})` : ''].filter(Boolean).join(' ');
    try {
      return JSON.stringify(e);
    } catch {
      /* fall through */
    }
  }
  return String(e);
}
