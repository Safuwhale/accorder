// Shapes of the answers the AI tools send back to the reader.

export type Definition = {
  word: string;
  phonetic?: string;
  meanings: { partOfSpeech: string; definitions: { definition: string; example?: string }[] }[];
  inContext?: string;
  source: "dictionary" | "wiktionary" | "ai";
};

export type FactCheck = {
  score: number | null; // 0 to 100, or null when the text has nothing to check
  verdict: string;
  summary: string;
  claims: { claim: string; assessment: string; accurate: "yes" | "partly" | "no" | "unclear" }[];
  sources: { title: string; url: string }[];
};

export type Explanation = {
  meaning: string;
  background: string;
  terms: { term: string; explanation: string }[];
};

export function verdictFor(score: number | null) {
  if (score == null) return "Nothing to check";
  if (score >= 85) return "Accurate";
  if (score >= 65) return "Mostly accurate";
  if (score >= 40) return "Mixed";
  if (score >= 20) return "Mostly inaccurate";
  return "Inaccurate";
}
