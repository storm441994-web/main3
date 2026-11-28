/**
 * Arabic text normalization utilities for accurate instant search (FR-SUP-03).
 * Normalizes Alef variants, Teh Marbuta, Alef Maksura, diacritics (Tashkeel), and Tatweel.
 */
export function normalizeArabic(input: string): string {
  if (!input) return '';
  return input
    .normalize('NFKC')
    // Remove Arabic diacritics (harakat / tashkeel)
    .replace(/[\u064B-\u065F\u0670]/g, '')
    // Remove Tatweel
    .replace(/\u0640/g, '')
    // Normalize Alef variants
    .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627')
    // Normalize Alef Maksura to Yeh
    .replace(/\u0649/g, '\u064A')
    // Normalize Teh Marbuta to Heh
    .replace(/\u0629/g, '\u0647')
    // Normalize Hamza on Waw/Yeh
    .replace(/\u0624/g, '\u0648')
    .replace(/\u0626/g, '\u064A')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenizeArabicQuery(query: string): string[] {
  const normalized = normalizeArabic(query);
  if (!normalized) return [];
  return normalized.split(' ').filter((t) => t.length > 0);
}

export function matchesAllTokens(haystack: string, tokens: string[]): boolean {
  if (tokens.length === 0) return true;
  const norm = normalizeArabic(haystack);
  return tokens.every((token) => norm.includes(token));
}
