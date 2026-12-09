const SAFE_HTTP_PROTOCOLS = new Set(['http:', 'https:']);

/**
 * Validates and sanitizes URLs before rendering them into <a href>, <img src>, or <video src>.
 * Rejects javascript:, data:, vbscript:, file:, and malformed schemes.
 */
export function sanitizeUrl(
  rawUrl?: string | null,
  options: { allowRelative?: boolean; allowMailto?: boolean } = {}
): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';

  // Reject control characters / whitespace tricks often used to obfuscate javascript: schemes
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return '';

  const allowRelative = options.allowRelative !== false;

  if (trimmed.startsWith('//')) {
    return '';
  }

  if (allowRelative && (trimmed.startsWith('/') || trimmed.startsWith('./') || trimmed.startsWith('../'))) {
    // Reject protocol-like relative strings such as /javascript:alert(1)
    if (/^\/+[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) return '';
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (SAFE_HTTP_PROTOCOLS.has(parsed.protocol)) {
      return parsed.toString();
    }
    if (options.allowMailto && parsed.protocol === 'mailto:') {
      return trimmed;
    }
    return '';
  } catch {
    return '';
  }
}

export function isInternalRoute(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  return trimmed.startsWith('/') && !trimmed.startsWith('//') && !/^\/+[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed);
}
