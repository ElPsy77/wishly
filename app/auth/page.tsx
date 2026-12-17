"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ArrowLeft, ArrowRight, Heart } from "lucide-react";

function authErrorText(error: unknown, fallback: string) {
  const text = error instanceof Error ? error.message.toLowerCase() : "";
  if (text.includes("invalid login credentials")) return "Неверная почта или пароль.";
  if (text.includes("email not confirmed")) return "Сначала подтвердите почту по ссылке из письма.";
  if (text.includes("user already registered")) return "Аккаунт с этой почтой уже есть. Попробуйте войти.";
  if (text.includes("password") && (text.includes("at least") || text.includes("characters"))) return "Пароль должен содержать не менее 6 символов.";
  if (text.includes("rate limit")) return "Слишком много попыток. Подождите немного и попробуйте снова.";
  return fallback;
}

export default function AuthPage() {
  const [mode, setMode] = useState<"login" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const router = useRouter();
  const [nextPath, setNextPath] = useState("/dashboard");
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const candidate = params.get("next");
    if (candidate && candidate.startsWith("/") && !candidate.startsWith("//")) setNextPath(candidate);
    if (params.get("confirmation") === "failed") {
      setMessage("Почта подтверждена, но вход не завершился. Попробуйте войти с этой почтой и паролем в том же браузере.");
    }
  }, []);

  async function resendConfirmation() {
    setLoading(true);
    setMessage("");
    try {
      const supabase = createClient();
      const redirectTo = window.location.origin + "/auth/callback?next=" + encodeURIComponent(nextPath);
      const { error } = await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: redirectTo } });
      if (error) throw error;
      setMessage("Письмо отправлено. Проверьте входящие и папку «Спам».");
    } catch (error) {
      setMessage(authErrorText(error, "Не удалось отправить письмо. Проверьте адрес и попробуйте ещё раз."));
    } finally {
      setLoading(false);
    }
  }

  async function signInWithProvider(provider: "google") {
    setLoading(true);
    setMessage("");
    try {
      const supabase = createClient();
      const redirectTo = window.location.origin + "/auth/callback?next=" + encodeURIComponent(nextPath);
      const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo } });
      if (error) throw error;
    } catch (error) {
      setMessage(authErrorText(error, "Не удалось начать вход через выбранный сервис."));
      setLoading(false);
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setMessage("");
    try {
      const supabase = createClient();
      if (mode === "signup") {
        const redirectTo = window.location.origin + "/auth/callback?next=" + encodeURIComponent(nextPath);
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: redirectTo },
        });
        if (error) throw error;
        if (data.session) router.push(nextPath);
        else setMessage("Проверьте почту и подтвердите регистрацию. Если письма нет, отправьте его ещё раз ниже.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.push(nextPath);
      }
    } catch (error) {
      setMessage(authErrorText(error, mode === "login" ? "Не удалось войти. Проверьте данные и попробуйте ещё раз." : "Не удалось создать аккаунт. Проверьте данные и попробуйте ещё раз."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="authShell">
      <Link href="/" className="authBack"><ArrowLeft size={16}/> На главную</Link>
      <section className="authCard">
        <Link href="/" className="authBrand">wishly<span>✳︎</span></Link>
        <div className="authHeart"><Heart size={20}/></div>
        <p className="authEyebrow">{mode === "signup" ? "МЕСТО ДЛЯ ВАШИХ ЖЕЛАНИЙ" : "СНОВА РАДЫ ВАС ВИДЕТЬ"}</p>
        <h1>{mode === "signup" ? "Создайте свой список." : "С возвращением."}</h1>
        <p className="authIntro">{mode === "signup" ? "Сохраните то, что нравится, и поделитесь списком с близкими." : "Войдите, чтобы открыть свой список желаний."}</p>
        <div className="authSocialButtons">
          <button type="button" className="authSocialButton" onClick={() => signInWithProvider("google")} disabled={loading}><span className="authGoogleMark">G</span> Продолжить с Google</button>
        </div>
        <div className="authDivider"><span>или через почту</span></div>
        <form onSubmit={handleSubmit} className="authForm">
          <label>Электронная почта<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>
          <label>Пароль<input type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength={6} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Не менее 6 символов"/></label>
          {message && <div className="authMessage" role="status">{message}</div>}
          {mode === "signup" && email.trim() && message && <button type="button" className="authSwitch" onClick={resendConfirmation} disabled={loading}>{loading ? "Отправляем…" : "Отправить письмо ещё раз"}</button>}
          <button className="authSubmit" disabled={loading}>{loading ? "Подождите…" : mode === "signup" ? "Создать аккаунт" : "Войти"}<ArrowRight size={16}/></button>
        </form>
        <p className="authSwitch">{mode === "signup" ? "Уже есть аккаунт?" : "Впервые в Wishly?"} <button onClick={()=>{setMode(mode==="signup"?"login":"signup");setMessage("");}}>{mode === "signup" ? "Войти" : "Создать аккаунт"}</button></p>
        <div className="authFoot">Список желаний — не обещание ✦</div>
      </section>
    </main>
  );
}
