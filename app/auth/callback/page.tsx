"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

function safeNextPath(candidate: string | null) {
  return candidate && candidate.startsWith("/") && !candidate.startsWith("//")
    ? candidate
    : "/dashboard";
}

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function finishSignIn() {
      const url = new URL(window.location.href);
      const destination = safeNextPath(url.searchParams.get("next"));
      const providerError =
        url.searchParams.get("error_description") ||
        url.searchParams.get("error");

      if (providerError) {
        if (active) setError(providerError);
        return;
      }

      const code = url.searchParams.get("code");
      if (!code) {
        if (active) setError("Confirmation link is missing or has expired. Please request a new email.");
        return;
      }

      const supabase = createClient();
      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
      if (!active) return;

      if (exchangeError) {
        setError(exchangeError.message);
        return;
      }

      router.replace(destination);
      router.refresh();
    }

    finishSignIn().catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : "Could not finish email confirmation.");
    });

    return () => {
      active = false;
    };
  }, [router]);

  return (
    <main className="authShell">
      <section className="authCard" aria-live="polite">
        <div className="authBrand">wishly<span>✳</span></div>
        <h1>{error ? "Confirmation failed." : "Confirming your email…"}</h1>
        <p className="authIntro">
          {error
            ? error
            : "Please wait while we securely finish signing you in."}
        </p>
        {error && (
          <a className="authSubmit" href="/auth">
            Return to sign in
          </a>
        )}
      </section>
    </main>
  );
}
