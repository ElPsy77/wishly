"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Gift, Heart, Link2, LockKeyhole, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const steps = [
  { icon: Gift, number: "01", title: "Соберите желания", text: "Добавьте то, что давно нравится: с фото, ценой и ссылкой на магазин." },
  { icon: Link2, number: "02", title: "Поделитесь ссылкой", text: "Отправьте один список близким — им больше не придётся гадать." },
  { icon: LockKeyhole, number: "03", title: "Оставьте сюрприз", text: "Друзья бронируют подарки тайно. Вы не увидите, что уже выбрали." },
];

export default function Home() {
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let active = true;
    let subscription: { unsubscribe: () => void } | null = null;
    try {
      const supabase = createClient();
      supabase.auth.getUser().then(({ data }) => {
        if (active) setSignedIn(!!data.user);
      }).catch(() => {});
      const authListener = supabase.auth.onAuthStateChange((_event, session) => {
        if (active) setSignedIn(!!session?.user);
      });
      subscription = authListener.data.subscription;
    } catch {
      // Без настроенного Supabase показываем страницу для новых пользователей.
    }
    return () => { active = false; subscription?.unsubscribe(); };
  }, []);

  const ctaHref = signedIn ? "/dashboard" : "/auth";

  return (
    <main id="top" className="homeShell">
      <nav className="nav" aria-label="Главная навигация">
        <Link href="/" className="logo" aria-label="Wishly — на главную">wishly<span>✳︎</span></Link>
        <div className="navlinks"><a href="#how">Как это работает</a><a href="#about">О Wishly</a></div>
        <Link className="navCta" href={ctaHref}>{signedIn ? "Мой список" : "Войти"}<Heart size={16} /></Link>
      </nav>

      <section className="hero">
        <div className="heroCopy">
          <div className="eyebrow"><Sparkles size={14} /> СПИСОК ТОГО, ЧТО РАДУЕТ</div>
          <h1>Подарки,<br /><em>которые хочется.</em></h1>
          <p>Соберите любимые вещи в одном месте. Поделитесь ссылкой — и близкие точно попадут в точку.</p>
          <div className="heroActions">
            <Link className="primary" href={ctaHref}>{signedIn ? "Открыть мой список" : "Создать список"}<ArrowUpRight size={17} /></Link>
            {!signedIn && <span>Бесплатно · займёт минуту</span>}
          </div>
          <div className="heroTrust"><span><span className="trustDot" />Без лишних догадок</span><span><span className="trustDot" />Бронирование тайное</span></div>
        </div>

        <div className="heroArt" role="img" aria-label="Пример карточек списка желаний">
          <div className="artOrb artOrbOne" /><div className="artOrb artOrbTwo" />
          <div className="artNote"><span className="artNoteIcon"><Sparkles size={15} /></span><span>маленькие радости<br /><strong>собраны в одном месте</strong></span></div>
          <div className="previewCard">
            <div className="previewTop"><span>МОЙ СПИСОК</span><span className="previewHeart"><Heart size={15} fill="currentColor" /></span></div>
            <div className="previewPhoto previewPhotoMain"><span className="photoGlow" /><span className="photoObject photoVase" /><span className="photoLeaf leafOne" /><span className="photoLeaf leafTwo" /><span className="photoLeaf leafThree" /><span className="photoSparkle">✦</span></div>
            <div className="previewInfo"><span className="previewCategory">ДЛЯ ДОМА</span><strong>Ваза для воскресных цветов</strong><span>12 500 ₸</span></div>
            <div className="previewMiniRow"><div className="previewMini previewMiniOne"><span className="miniBook" /></div><div className="previewMini previewMiniTwo"><span className="miniBag" /></div><div className="previewMore">+ ещё<br />любимые вещи</div></div>
          </div>
          <div className="shareBubble"><span className="shareBubbleIcon"><Link2 size={15} /></span><span>Одна ссылка<br /><strong>для всех близких</strong></span></div>
          <div className="artCaption">СОБИРАЙТЕ СВОЁ ✳︎</div>
        </div>
      </section>

      <section id="how" className="howSection">
        <div className="sectionIntro"><div className="eyebrow">ПРОСТО И ПО-ДОБРОМУ</div><h2>Хороший подарок<br /><em>начинается здесь.</em></h2></div>
        <div className="steps">
          {steps.map(({ icon: Icon, number, title, text }) => (
            <article className="step" key={number}>
              <div className="stepTop"><span>{number}</span><span className="stepIcon"><Icon size={18} /></span></div>
              <h3>{title}</h3><p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="closingCard">
        <div><span className="eyebrow">ВАШИ ЖЕЛАНИЯ — ВАШИ ПРАВИЛА</span><h2>Пусть дарить будет<br /><em>легко и приятно.</em></h2></div>
        <Link className="closingLink" href={ctaHref}>{signedIn ? "К моему списку" : "Начать бесплатно"}<ArrowUpRight size={17} /></Link>
        <span className="closingFlower" aria-hidden="true">✳︎</span>
      </section>

      <footer id="about" className="siteFooter"><Link href="/" className="logo">wishly<span>✳︎</span></Link><p>Список желаний — не обещание, а подсказка ✦</p><a href="#top">Наверх ↑</a></footer>
    </main>
  );
}
