import "server-only";

// Talks to Google's Gemini AI. The key lives only on the server (GEMINI_API_KEY).

const BASE = process.env.GEMINI_API_BASE || "https://generativelanguage.googleapis.com/v1beta";
// gemini-2.5-flash has free Google Search grounding (500 requests a day on the free tier).
// If a model is unavailable or over its limit, the next one is tried.
const MODELS = [
  ...new Set(
    [
      process.env.GEMINI_MODEL,
      "gemini-2.5-flash",
      "gemini-3.5-flash",
      "gemini-2.5-flash-lite",
      "gemini-3.1-flash-lite",
    ].filter(
      (m): m is string => Boolean(m && m.trim()),
    ),
  ),
];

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
    finishReason?: string;
    groundingMetadata?: { groundingChunks?: { web?: { uri?: string; title?: string } }[] };
  }[];
  promptFeedback?: { blockReason?: string };
  error?: { code?: number; message?: string; status?: string };
};

// Keys pasted with spaces or quotes around them are a common mistake.
function readKey() {
  return (process.env.GEMINI_API_KEY ?? "").trim().replace(/^["']|["']$/g, "").trim();
}

type Attempt = { ok: true; data: GeminiResponse } | { ok: false; status: number; message: string; code: string };

// Google's "busy" and temporary errors: worth waiting a moment and trying again.
const isBusy = (a: Attempt) => !a.ok && (a.status === 503 || a.status === 500 || a.status === 504 || a.status === 0);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
// Stop trying after this long so the reader isn't left waiting.
const TOTAL_BUDGET_MS = 50_000;

async function call(model: string, body: unknown, key: string, timeoutMs = 25_000): Promise<Attempt> {
  let res: Response;
  try {
    res = await fetch(`${BASE}/models/${model}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    return { ok: false, status: 0, code: "NETWORK", message: err instanceof Error ? err.message : "network error" };
  }
  const data = (await res.json().catch(() => ({}))) as GeminiResponse;
  if (res.ok) return { ok: true, data };
  return {
    ok: false,
    status: res.status,
    code: data.error?.status ?? "",
    message: data.error?.message ?? res.statusText ?? "unknown error",
  };
}

// Turns Google's error into a message the reader can act on, keeping Google's own words.
function explain(a: Extract<Attempt, { ok: false }>): AiError {
  const m = a.message.toLowerCase();
  if (a.status === 0) return new AiError("Couldn't reach the AI. Please check your connection and try again.");
  if (m.includes("api key not valid") || m.includes("api_key_invalid") || a.code === "UNAUTHENTICATED")
    return new AiError(
      "Google says the Gemini key isn't valid. Copy it again from aistudio.google.com/apikey into GEMINI_API_KEY in Vercel, then redeploy.",
      502,
    );
  if (m.includes("location is not supported") || m.includes("region"))
    return new AiError(`Google won't serve this request from the server's region: ${a.message}`, 502);
  if (a.status === 403 || a.code === "PERMISSION_DENIED")
    return new AiError(`Google refused the Gemini key (permission denied): ${a.message}`, 502);
  if (a.status === 503 || a.status === 500 || a.status === 504)
    return new AiError("Google's free AI is very busy right now. Please try again in a minute.", 503);
  if (a.status === 429)
    return new AiError(`The free AI limit was reached for now. Please try again later. (${a.message})`, 429);
  return new AiError(`The AI returned an error (${a.status} ${a.code}): ${a.message}`, 502);
}

export async function askGemini(prompt: string, opts: { search?: boolean; json?: boolean } = {}) {
  const key = readKey();
  if (!key) throw new AiError("The AI isn't set up yet. Add GEMINI_API_KEY in Vercel, then redeploy.", 503);

  const makeBody = (search: boolean) => ({
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.2,
      // Structured output can't be combined with search, so we only ask for JSON mode without it.
      ...(opts.json && !search ? { responseMimeType: "application/json" } : {}),
    },
    ...(search ? { tools: [{ google_search: {} }] } : {}),
  });

  const started = Date.now();
  const timeLeft = () => TOTAL_BUDGET_MS - (Date.now() - started);
  let lastError: Extract<Attempt, { ok: false }> | null = null;

  models: for (const model of MODELS) {
    let search = Boolean(opts.search);
    // Up to 3 tries per model when Google says it's busy, waiting a little longer each time.
    for (let tryNo = 0; tryNo < 3; tryNo++) {
      if (timeLeft() < 4000) break models;
      let attempt = await call(model, makeBody(search), key, Math.min(25_000, timeLeft()));

      // If search isn't allowed (or its quota is used up), answer without it rather than failing.
      if (!attempt.ok && search && (attempt.status === 400 || attempt.status === 429 || attempt.status === 403)) {
        search = false;
        attempt = await call(model, makeBody(false), key, Math.min(25_000, timeLeft()));
      }

      if (attempt.ok) {
        console.log(`[ai] answered by ${model}${search ? " with search" : ""} after ${Date.now() - started}ms`);
        return readAnswer(attempt.data);
      }

      console.error(`[ai] ${model} try ${tryNo + 1} failed: ${attempt.status} ${attempt.code} ${attempt.message}`);
      lastError = attempt;
      const m = attempt.message.toLowerCase();
      // A bad key fails the same way on every model, so stop.
      if (m.includes("api key") || attempt.code === "UNAUTHENTICATED" || attempt.code === "PERMISSION_DENIED")
        break models;
      // Not a "busy" error (e.g. model missing or over its limit): move to the next model.
      if (!isBusy(attempt)) continue models;
      // Busy: wait 0.8s, then 2s (plus a little randomness), then move on.
      if (tryNo < 2) await sleep((tryNo === 0 ? 800 : 2000) + Math.random() * 400);
    }
  }
  throw explain(lastError!);
}

function readAnswer(data: GeminiResponse) {
  const candidate = data.candidates?.[0];
  const text = candidate?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  if (!text.trim()) {
    const why = data.promptFeedback?.blockReason || candidate?.finishReason || "no answer";
    throw new AiError(`The AI didn't give an answer for that text (${why}). Try selecting a different passage.`);
  }
  const seen = new Set<string>();
  const sources: Source[] = [];
  for (const chunk of candidate?.groundingMetadata?.groundingChunks ?? []) {
    const url = chunk.web?.uri;
    if (!url || seen.has(url)) continue;
    seen.add(url);
    try {
      sources.push({ url, title: chunk.web?.title || new URL(url).hostname });
    } catch {
      // Skip malformed links.
    }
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
