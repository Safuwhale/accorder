import { NextResponse } from "next/server";
import { askGemini, parseJson } from "@/lib/gemini";
import { clip, errorResponse, requireUser, unauthorized } from "@/lib/apiAuth";
import type { Definition } from "@/lib/insights";

const WIKTIONARY_BASE = process.env.WIKTIONARY_API_BASE || "https://en.wiktionary.org/api/rest_v1/page/definition";

const DICT_BASE = process.env.DICTIONARY_API_BASE || "https://api.dictionaryapi.dev/api/v2/entries/en";

type DictEntry = {
  word: string;
  phonetic?: string;
  phonetics?: { text?: string }[];
  meanings?: { partOfSpeech: string; definitions: { definition: string; example?: string }[] }[];
};

// Free dictionary first. If it doesn't know the word (names, rare or old words),
// ask the AI, which also uses the sentence around it.
export async function POST(request: Request) {
  if (!(await requireUser())) return unauthorized();
  const body = await request.json().catch(() => ({}));
  const word = clip(body.word, 60).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
  const sentence = clip(body.sentence, 600);
  const title = clip(body.bookTitle, 200);
  if (!word) return NextResponse.json({ error: "Pick a word first." }, { status: 400 });

  try {
    const fromDictionary = (await lookUp(word)) ?? (await lookUpWiktionary(word));
    if (fromDictionary) return NextResponse.json(fromDictionary);

    const { text } = await askGemini(
      `You are a helpful dictionary inside a reading app.
Define the word or phrase "${word}" as it is used in this sentence${title ? ` from the book "${title}"` : ""}:
"${sentence || word}"

Reply with JSON only, in this shape:
{"word": string, "phonetic": string or "", "meanings": [{"partOfSpeech": string, "definitions": [{"definition": string, "example": string or ""}]}], "inContext": string}
Give at most 2 meanings with 1 to 2 short definitions each. "inContext" is one plain sentence on what it means here.
If it is a name of a person, place or thing, explain who or what it is.`,
      { json: true },
    );
    const ai = parseJson<Definition>(text);
    return NextResponse.json({
      word: ai.word || word,
      phonetic: ai.phonetic || undefined,
      meanings: (ai.meanings ?? []).slice(0, 3),
      inContext: ai.inContext || undefined,
      source: "ai",
    } satisfies Definition);
  } catch (err) {
    return errorResponse(err);
  }
}

async function lookUp(word: string): Promise<Definition | null> {
  try {
    const res = await fetch(`${DICT_BASE}/${encodeURIComponent(word.toLowerCase())}`, {
      signal: AbortSignal.timeout(6000),
      next: { revalidate: 60 * 60 * 24 * 7 },
    });
    if (!res.ok) {
      if (res.status !== 404) console.error(`[dictionary] ${res.status} for "${word}"`);
      return null;
    }
    const entries = (await res.json()) as DictEntry[];
    if (!Array.isArray(entries) || !entries.length) return null;

    const merged = new Map<string, { definition: string; example?: string }[]>();
    for (const e of entries) {
      for (const m of e.meanings ?? []) {
        const list = merged.get(m.partOfSpeech) ?? [];
        list.push(...m.definitions.map((d) => ({ definition: d.definition, example: d.example })));
        merged.set(m.partOfSpeech, list);
      }
    }
    if (!merged.size) return null;
    const first = entries[0];
    return {
      word: first.word,
      phonetic: first.phonetic || first.phonetics?.find((p) => p.text)?.text,
      meanings: [...merged].slice(0, 3).map(([partOfSpeech, defs]) => ({
        partOfSpeech,
        definitions: defs.slice(0, 3),
      })),
      source: "dictionary",
    };
  } catch (err) {
    console.error("[dictionary] lookup failed:", err);
    return null;
  }
}

type WiktionaryEntry = {
  partOfSpeech: string;
  language: string;
  definitions: { definition: string; examples?: string[] }[];
};

const stripHtml = (html: string) =>
  html
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();

// Second free dictionary: Wiktionary, which also knows many names, places and older words.
async function lookUpWiktionary(word: string): Promise<Definition | null> {
  for (const candidate of [...new Set([word, word.toLowerCase()])]) {
    try {
      const res = await fetch(`${WIKTIONARY_BASE}/${encodeURIComponent(candidate)}`, {
        headers: { "user-agent": "Accorder/1.0 (reading app)", accept: "application/json" },
        signal: AbortSignal.timeout(6000),
        next: { revalidate: 60 * 60 * 24 * 7 },
      });
      if (!res.ok) {
        if (res.status !== 404) console.error(`[wiktionary] ${res.status} for "${candidate}"`);
        continue;
      }
      const data = (await res.json()) as Record<string, WiktionaryEntry[]>;
      const meanings = (data.en ?? [])
        .map((e) => ({
          partOfSpeech: e.partOfSpeech.toLowerCase(),
          definitions: e.definitions
            .map((d) => ({
              definition: stripHtml(d.definition),
              example: d.examples?.[0] ? stripHtml(d.examples[0]) : undefined,
            }))
            .filter((d) => d.definition)
            .slice(0, 3),
        }))
        .filter((m) => m.definitions.length)
        .slice(0, 3);
      if (meanings.length) return { word: candidate, meanings, source: "wiktionary" };
    } catch (err) {
      console.error("[wiktionary] lookup failed:", err);
    }
  }
  return null;
}
