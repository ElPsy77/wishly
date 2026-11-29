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
      const providerError = url.searchParams.get("error_description") || url.searchParams.get("error");
      if (providerError) {
        if (active) setError(providerError);
        return;
      }

      const destination = safeNextPath(url.searchParams.get("next"));
      const supabase = createClient();
      // The SSR browser client handles the PKCE callback in the URL. Wait for
      // the persisted session to become available before navigating away.
      let session = null;
      let sessionError = null;
      for (let attempt = 0; attempt < 12; attempt++) {
        const result = await supabase.auth.getSession();
        session = result.data.session;
        sessionError = result.error;
        if (session || sessionError || !active) break;
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      if (!active) return;
      if (sessionError) {
        setError(sessionError.message);
        return;
      }
      if (!session) {
        setError("Не удалось завершить вход. Попробуйте авторизоваться ещё раз.");
        return;
      }
      router.replace(destination);
      router.refresh();
    }


    finishSignIn().catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : "Не удалось завершить вход.");
    });
    return () => { active = false; };
  }, [router]);


  return (
    <main className="authShell">
      <section className="authCard" aria-live="polite">
        <div className="authBrand">wishly<span>✳</span></div>
        <h1>{error ? "Не удалось войти" : "Завершаем вход…"}</h1>
        <p className="authIntro">{error || "Подождите, мы открываем ваш список желаний."}</p>
        {error && <a className="authSubmit" href="/auth">Вернуться ко входу</a>}
      </section>
    </main>
  );
}