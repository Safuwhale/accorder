import "server-only";

// Talks to Google's Gemini AI. The key lives only on the server (GEMINI_API_KEY).

const BASE = process.env.GEMINI_API_BASE || "https://generativelanguage.googleapis.com/v1beta";
// gemini-2.5-flash has free Google Search grounding (500 requests a day on the free tier).
const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

export class AiError extends Error {
  constructor(
    message: string,
    public status = 502,
  ) {
    super(message);
  }
}

export type Source = { title: string; url: string };

type GeminiResponse = {
  candidates?: {
    content?: { parts?: { text?: string }[] };
    groundingMetadata?: { groundingChunks?: { web?: { uri?: string; title?: string } }[] };
  }[];
  error?: { code?: number; message?: string; status?: string };
};

export async function askGemini(prompt: string, opts: { search?: boolean; json?: boolean } = {}) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AiError("The AI isn't set up yet. Add GEMINI_API_KEY in Vercel.", 503);

  const body: Record<string, unknown> = {
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.2,
      // Structured output can't be combined with search, so we only ask for JSON mode without it.
      ...(opts.json && !opts.search ? { responseMimeType: "application/json" } : {}),
    },
  };
  if (opts.search) body.tools = [{ google_search: {} }];

  let res: Response;
  try {
    res = await fetch(`${BASE}/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(45_000),
    });
  } catch {
    throw new AiError("Couldn't reach the AI. Please try again.");
  }

  const data = (await res.json().catch(() => ({}))) as GeminiResponse;
  if (!res.ok) {
    if (res.status === 429) throw new AiError("The free AI limit was reached for now. Please try again in a minute.", 429);
    throw new AiError("The AI couldn't answer that. Please try again.");
  }

  const candidate = data.candidates?.[0];
  const text = candidate?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  const seen = new Set<string>();
  const sources: Source[] = [];
  for (const chunk of candidate?.groundingMetadata?.groundingChunks ?? []) {
    const url = chunk.web?.uri;
    if (!url || seen.has(url)) continue;
    seen.add(url);
    sources.push({ url, title: chunk.web?.title || new URL(url).hostname });
  }
  return { text, sources };
}

// Pulls the first JSON object out of the AI's reply, even if it wrapped it in ``` fences.
export function parseJson<T>(text: string): T {
  const cleaned = text.replace(/```(?:json)?/gi, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) throw new AiError("The AI gave an answer we couldn't read. Please try again.");
  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as T;
  } catch {
    throw new AiError("The AI gave an answer we couldn't read. Please try again.");
  }
}
