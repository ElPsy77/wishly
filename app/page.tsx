"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart, Sparkles, ArrowUpRight, Gift, Link2, EyeOff } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const steps = [
  { icon: Gift, title: "Collect your wishes", text: "Add things you love with a photo, a price and a link to the shop." },
  { icon: Link2, title: "Share one link", text: "Send your list to friends and family. They don’t need to guess anymore." },
  { icon: EyeOff, title: "Stay surprised", text: "Friends reserve gifts privately, so nobody doubles up — and you never see what’s taken." },
];

export default function Home() {
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let active = true;
    try {
      createClient().auth.getUser().then(({ data }) => { if (active) setSignedIn(!!data.user); }).catch(() => {});
    } catch { /* Supabase env missing — treat as signed out */ }
    return () => { active = false; };
  }, []);

  const ctaHref = signedIn ? "/dashboard" : "/auth";

  return (
    <main>
      <nav className="nav">
        <div className="logo">wishly<span>✳</span></div>
        <div className="navlinks"><a href="#how">HOW IT WORKS</a><a href="#about">ABOUT</a></div>
        <Link className="iconbtn" href={ctaHref} aria-label={signedIn ? "Open your wishlist" : "Create your wishlist"}><Heart size={18} /></Link>
      </nav>

      <section className="hero">
        <div className="eyebrow"><Sparkles size={14} /> A LITTLE LIST OF LOVELY THINGS</div>
        <h1>Things I’d love,<br /><em>things to remember.</em></h1>
        <p>Make a wishlist, share one link, and let friends reserve gifts in secret. Simple, private and a little bit lovely.</p>
        <div className="heroActions">
          <Link className="primary" href={ctaHref}>{signedIn ? "Open my wishlist" : "Create your wishlist"} <ArrowUpRight size={16} /></Link>
          {!signedIn && <span>Free · takes a minute</span>}
        </div>
      </section>

      <section id="how" className="listSection">
        <div className="sectionTop"><div><div className="eyebrow">HOW IT WORKS</div><h2>Three small steps</h2></div></div>
        <div className="steps">
          {steps.map(({ icon: Icon, title, text }, i) => (
            <article className="step" key={title}>
              <div className="stepIcon"><Icon size={18} /></div>
              <span className="category">0{i + 1}</span>
              <h3>{title}</h3>
              <p className="note">{text}</p>
            </article>
          ))}
        </div>
      </section>

      <footer id="about">
        <div className="logo">wishly<span>✳</span></div>
        <p>Made for the little things that make life lovely.</p>
        <span className="footerTag">A WISHLIST, NOT A PROMISE ✦</span>
      </footer>
    </main>
  );
}
