const useful = (v: unknown): v is string => typeof v === 'string' && !!v.trim() && v !== '[object Object]';

/** Every own field of an error (Error fields aren't enumerable, so JSON.stringify alone shows "{}"). */
function dump(e: object): string {
  try {
    return JSON.stringify(e, Object.getOwnPropertyNames(e).filter((k) => k !== 'stack'));
  } catch {
    return '';
  }
}

/** Readable text for any thrown value — Supabase errors are plain objects or carry nested details. */
export function errorText(e: unknown): string {
  if (useful(e)) return e;
  if (e && typeof e === 'object') {
    console.warn('Error details:', dump(e)); // full detail in the Metro terminal
    const o = e as Record<string, unknown>;
    const nested = [o.error, o.originalError, o.cause].filter((v) => v && typeof v === 'object') as Record<string, unknown>[];
    const main = [o.message, o.error, ...nested.map((n) => n.message), ...nested.map((n) => n.error)].find(useful);
    const extra = [o.details, o.hint].filter(useful).join(' ');
    const code = [o.statusCode, o.status, o.code].find((v) => v !== undefined && v !== null && v !== '');
    if (main) return [main, extra, code !== undefined ? `(${String(code)})` : ''].filter(Boolean).join(' ');
    const raw = dump(e);
    if (raw && raw !== '{}') return raw;
  }
  return String(e);
}
