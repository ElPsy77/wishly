import { createServerClient, type CookieMethodsServer } from "@supabase/ssr";
import type { EmailOtpType } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

function safeNextPath(candidate: string | null) {
  return candidate && candidate.startsWith("/") && !candidate.startsWith("//")
    ? candidate
    : "/dashboard";
}

const otpTypes = new Set<EmailOtpType>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
  "phone_change",
]);

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const tokenHash = requestUrl.searchParams.get("token_hash");
  const otpType = requestUrl.searchParams.get("type") as EmailOtpType | null;
  const cookieStore = await cookies();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey || (!code && !(tokenHash && otpType && otpTypes.has(otpType)))) {
    return NextResponse.redirect(new URL("/auth?confirmation=failed", requestUrl.origin));
  }

  const cookiesAdapter: CookieMethodsServer = {
    getAll() {
      return cookieStore.getAll();
    },
    setAll(cookiesToSet) {
      cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
    },
  };
  const supabase = createServerClient(supabaseUrl, supabaseKey, { cookies: cookiesAdapter });

  const { error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : await supabase.auth.verifyOtp({ token_hash: tokenHash!, type: otpType! });

  if (error) {
    return NextResponse.redirect(new URL("/auth?confirmation=failed", requestUrl.origin));
  }

  return NextResponse.redirect(new URL(safeNextPath(requestUrl.searchParams.get("next")), requestUrl.origin));
}
