export const NAME_MAX = 20;

/** Trim, collapse inner whitespace, and cut to NAME_MAX characters. */
export function cleanName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').slice(0, NAME_MAX).trimEnd();
}

export function needsName(stored: string | null): boolean {
  return cleanName(stored ?? '') === '';
}
