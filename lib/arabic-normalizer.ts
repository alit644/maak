const ARABIC_DIACRITICS_REGEX = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const TATWEEL_REGEX = /\u0640/g;
const PUNCTUATION_REGEX = /[^\p{L}\p{N}\s]/gu;
const MULTI_SPACE_REGEX = /\s+/g;

const ARABIC_INDIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/**
 * Normalizes Arabic text for forgiving, instant Zero-AI search:
 * - Strips diacritics (tashkeel) and tatweel
 * - Unifies Alef variants (أ/إ/آ/ٱ -> ا), Taa Marbuta (ة -> ه), Alef Maksura (ى -> ي),
 *   and Hamza seats (ئ -> ي, ؤ -> و)
 * - Converts Arabic-Indic digits to ASCII digits
 * - Collapses punctuation and whitespace
 */
export function normalizeArabic(input: string): string {
  if (!input) return "";

  let out = input
    .normalize("NFKC")
    .replace(ARABIC_DIACRITICS_REGEX, "")
    .replace(TATWEEL_REGEX, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/[ىئ]/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/[٠-٩]/g, (ch) => String(ARABIC_INDIC_DIGITS.indexOf(ch)))
    .replace(PUNCTUATION_REGEX, " ")
    .toLowerCase()
    .replace(MULTI_SPACE_REGEX, " ")
    .trim();

  // Normalize common Levantine standalone "رز" / "ارز" spelling difference
  out = out.replace(/(^|\s)ارز(?=\s|$)/g, "$1رز");

  return out;
}

/**
 * Checks whether all space-separated tokens in rawQuery appear in the combined
 * normalized searchable text.
 */
export function matchesArabicQuery(
  searchableFields: string[],
  rawQuery: string,
): boolean {
  const normalizedQuery = normalizeArabic(rawQuery);
  if (!normalizedQuery) return true;

  const haystack = normalizeArabic(searchableFields.join(" "));
  const tokens = normalizedQuery.split(" ").filter(Boolean);

  return tokens.every((token) => haystack.includes(token));
}
