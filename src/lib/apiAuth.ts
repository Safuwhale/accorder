import "server-only";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { AiError } from "@/lib/gemini";

// Only signed-in readers may use the AI tools, so strangers can't use up the free quota.
export async function requireUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return Boolean(data?.claims);
}

export function errorResponse(err: unknown) {
  if (err instanceof AiError) return NextResponse.json({ error: err.message }, { status: err.status });
  console.error(err);
  return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
}

export const unauthorized = () => NextResponse.json({ error: "Please log in again." }, { status: 401 });

export function clip(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
