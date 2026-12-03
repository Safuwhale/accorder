import { NextResponse } from "next/server";
import { askGemini, parseJson } from "@/lib/gemini";
import { clip, errorResponse, requireUser, unauthorized } from "@/lib/apiAuth";
import type { Explanation } from "@/lib/insights";

// Explains what a passage means and the background behind it.
export async function POST(request: Request) {
  if (!(await requireUser())) return unauthorized();
  const body = await request.json().catch(() => ({}));
  const text = clip(body.text, 1500);
  const surrounding = clip(body.surrounding, 2500);
  const title = clip(body.bookTitle, 200);
  if (text.length < 3) return NextResponse.json({ error: "Highlight some text to explain it." }, { status: 400 });

  try {
    const { text: reply } = await askGemini(
      `You are a friendly, knowledgeable reading companion. Explain a passage to a curious reader.
${title ? `The book is "${title}".` : ""}
Passage:
"""${text}"""
${surrounding ? `Text around it:\n"""${surrounding}"""` : ""}

Reply with JSON only, in this shape:
{"meaning": "what the passage is saying, in plain words (2 to 4 sentences)",
 "background": "the context behind it: historical, cultural, scientific or literary background, or how it fits the surrounding text (2 to 4 sentences)",
 "terms": [{"term": string, "explanation": "one sentence"}]}
Include up to 4 terms only if the passage has names, places or ideas worth explaining; otherwise use []. Be accurate and say so if something is uncertain.`,
      { json: true },
    );
    const ai = parseJson<Explanation>(reply);
    return NextResponse.json({
      meaning: ai.meaning ?? "",
      background: ai.background ?? "",
      terms: (ai.terms ?? []).slice(0, 4),
    } satisfies Explanation);
  } catch (err) {
    return errorResponse(err);
  }
}
