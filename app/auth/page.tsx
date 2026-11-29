"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ArrowLeft, ArrowRight, Heart } from "lucide-react";

export default function AuthPage() {
  const [mode, setMode] = useState<"login" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const router = useRouter();
  const [nextPath, setNextPath] = useState("/dashboard");
  useEffect(() => {
    const candidate = new URLSearchParams(window.location.search).get("next");
    if (candidate && candidate.startsWith("/") && !candidate.startsWith("//")) setNextPath(candidate);
  }, []);

  async function resendConfirmation() {
    setLoading(true);
    setMessage("");
    try {
      const supabase = createClient();
      const redirectTo = "https://wishly-elpsy77s-projects.vercel.app/auth/callback?next=" + encodeURIComponent(nextPath);
      const { error } = await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: redirectTo } });
      if (error) throw error;
      setMessage("Confirmation email requested. Check your inbox and spam folder.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not resend confirmation email.");
    } finally {
      setLoading(false);
    }
  }

  async function signInWithProvider(provider: "google" | "apple") {\n    setLoading(true);\n    setMessage("");\n    try {\n      const supabase = createClient();\n      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;\n      const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo } });\n      if (error) throw error;\n    } catch (error) {\n      setMessage(error instanceof Error ? error.message : "Could not start social sign in.");\n      setLoading(false);\n    }\n  }\n\n  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setMessage("");
    try {
      const supabase = createClient();
      if (mode === "signup") {
        const redirectTo = "https://wishly-elpsy77s-projects.vercel.app/auth/callback?next=" + encodeURIComponent(nextPath);
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: redirectTo },
        });
        if (error) throw error;
        if (data.session) router.push(nextPath);
        else setMessage("Check your email to confirm your account. If it did not arrive, use Resend confirmation below.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.push(nextPath);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="authShell">
      <Link href="/" className="authBack"><ArrowLeft size={16}/> Back to Wishly</Link>
      <section className="authCard">
        <div className="authBrand">wishly<span>✳</span></div>
        <div className="authHeart"><Heart size={20}/></div>
        <p className="authEyebrow">{mode === "signup" ? "YOUR LITTLE CORNER OF WISHES" : "WELCOME BACK"}</p>
        <h1>{mode === "signup" ? "Create your wishlist." : "Good to see you."}</h1>
        <p className="authIntro">{mode === "signup" ? "Save the things you love. Share your list when it feels right." : "Sign in to keep your lovely things in one place."}</p>
        <div className="authSocialButtons">\n          <button type="button" className="authSocialButton" disabled={loading} onClick={() => signInWithProvider("google")}>Continue with Google</button>\n          <button type="button" className="authSocialButton" disabled={loading} onClick={() => signInWithProvider("apple")}>Continue with Apple</button>\n        </div>\n        <div className="authDivider"><span>or with email</span></div>\n        <form onSubmit={handleSubmit} className="authForm">
          <label>Email address<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>
          <label>Password<input type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength={6} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 6 characters"/></label>
          {message && <div className="authMessage" role="status">{message}</div>}
          {mode === "signup" && email.trim() && message && <button type="button" className="authSwitch" onClick={resendConfirmation} disabled={loading}>{loading ? "Sending..." : "Resend confirmation email"}</button>}
          <button className="authSubmit" disabled={loading}>{loading ? "Please wait..." : mode === "signup" ? "Create account" : "Sign in"}<ArrowRight size={16}/></button>
        </form>
        <p className="authSwitch">{mode === "signup" ? "Already have an account?" : "New to Wishly?"} <button onClick={()=>{setMode(mode==="signup"?"login":"signup");setMessage("");}}>{mode === "signup" ? "Sign in" : "Create account"}</button></p>
        <div className="authFoot">A wishlist, not a promise ✦</div>
      </section>
    </main>
  );
}
