import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// The link in the confirmation email lands here. We swap the one-time code
// for a login session, then send the reader to their library.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}/library`);
  }
  return NextResponse.redirect(`${origin}/login?error=link`);
}
