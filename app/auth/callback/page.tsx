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
        if (active) setError("Ссылка для подтверждения устарела или отсутствует. Запросите новое письмо.");
        return;
      }

      const supabase = createClient();
      // createBrowserClient enables detectSessionInUrl, so Supabase processes
      // the PKCE code while the client initializes. Calling
      // exchangeCodeForSession here again consumes the verifier twice and
      // reports "PKCE code verifier not found" even after a successful login.
      const { data, error: sessionError } = await supabase.auth.getSession();
      if (!active) return;

      if (sessionError) {
        setError(sessionError.message);
        return;
      }

      if (!data.session) {
        setError("Не удалось подтвердить адрес. Запросите новое письмо для подтверждения.");
        return;
      }

      router.replace(destination);
      router.refresh();
    }

    finishSignIn().catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : "Не удалось завершить подтверждение почты.");
    });

    return () => {
      active = false;
    };
  }, [router]);

  return (
    <main className="authShell">
      <section className="authCard" aria-live="polite">
        <div className="authBrand">wishly<span>✳</span></div>
        <h1>{error ? "Не удалось подтвердить почту" : "Подтверждаем почту…"}</h1>
        <p className="authIntro">
          {error
            ? error
            : "Подождите, мы завершаем вход в аккаунт."}
        </p>
        {error && (
          <a className="authSubmit" href="/auth">
            Вернуться ко входу
          </a>
        )}
      </section>
    </main>
  );
}
