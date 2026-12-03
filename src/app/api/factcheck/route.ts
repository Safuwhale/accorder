import { NextResponse } from "next/server";
import { askGemini, parseJson } from "@/lib/gemini";
import { clip, errorResponse, requireUser, unauthorized } from "@/lib/apiAuth";
import { verdictFor, type FactCheck } from "@/lib/insights";

type AiFactCheck = {
  score: number | null;
  summary: string;
  claims: FactCheck["claims"];
};

// Checks a highlighted passage against Google Search results and scores it from 0 to 100.
export async function POST(request: Request) {
  if (!(await requireUser())) return unauthorized();
  const body = await request.json().catch(() => ({}));
  const text = clip(body.text, 1500);
  const surrounding = clip(body.surrounding, 1500);
  const title = clip(body.bookTitle, 200);
  if (text.length < 8) return NextResponse.json({ error: "Highlight a full sentence to fact-check it." }, { status: 400 });

  try {
    const { text: reply, sources } = await askGemini(
      `You are a careful, neutral fact-checker inside a reading app. Use Google Search to check the passage below.
${title ? `It comes from the book "${title}".` : ""}
Passage to check:
"""${text}"""
${surrounding ? `Text around it, for context only:\n"""${surrounding}"""` : ""}

Steps:
1. Find the factual claims in the passage (dates, numbers, names, events, scientific or historical statements). Ignore opinions, quotes, fiction and figures of speech.
2. Check each claim against reliable sources.
3. Score the passage's overall factual accuracy from 0 (false) to 100 (fully accurate). If there is nothing factual to check, use null.

Reply with JSON only, in this shape:
{"score": number or null, "summary": "2 to 3 plain sentences explaining the score", "claims": [{"claim": "short claim", "accurate": "yes" | "partly" | "no" | "unclear", "assessment": "one sentence"}]}
List at most 5 claims. Write for a general reader.`,
      { search: true },
    );
    const ai = parseJson<AiFactCheck>(reply);
    const score =
      typeof ai.score === "number" && Number.isFinite(ai.score) ? Math.round(Math.min(100, Math.max(0, ai.score))) : null;
    return NextResponse.json({
      score,
      verdict: verdictFor(score),
      summary: ai.summary ?? "",
      claims: (ai.claims ?? []).slice(0, 5),
      sources: sources.slice(0, 6),
    } satisfies FactCheck);
  } catch (err) {
    return errorResponse(err);
  }
}
