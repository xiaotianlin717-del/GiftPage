"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { GiftPreview } from "@/components/gift-preview";
import { apiRequest, ensureGiftSession } from "@/lib/api-client";
import {
  categories,
  createGiftDraft,
  isGiftDraft,
  templates,
  type TemplateCategory,
} from "@/lib/templates";
import { giftRecordSchema } from "@/server/gifts/model";

const draftStorageKey = "giftpage:draft:v1";

function subscribeToDraft(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

function getDraftSnapshot() {
  return window.localStorage.getItem(draftStorageKey);
}

function getServerDraftSnapshot() {
  return null;
}

function readDraft(rawDraft: string | null) {
  if (!rawDraft) return { draft: null, error: false };

  try {
    const parsed: unknown = JSON.parse(rawDraft);
    return isGiftDraft(parsed)
      ? { draft: parsed, error: false }
      : { draft: null, error: true };
  } catch {
    return { draft: null, error: true };
  }
}

function BrandMark() {
  return (
    <a className="brand" href="#home" aria-label="GiftPage 首页">
      <span className="brand-symbol" aria-hidden="true">
        <svg viewBox="0 0 34 34" fill="none">
          <path
            d="M17 28.1 5.85 17.4C-.1 10.96 8.53 3.08 17 10.13c8.47-7.05 17.1.83 11.15 7.27L17 28.1Z"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path d="M10.2 17.3h13.6" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </span>
      <span className="brand-name">giftpage<span>.</span></span>
    </a>
  );
}

function Header({
  onMyWorks,
  hasDraft,
}: {
  onMyWorks: () => void;
  hasDraft: boolean;
}) {
  return (
    <header className="site-header">
      <div className="header-inner">
        <BrandMark />
        <nav className="desktop-nav" aria-label="主导航">
          <a href="#templates">礼物灵感</a>
          <a href="#how-it-works">如何制作</a>
          <a href="#stories">心意故事</a>
        </nav>
        <div className="header-actions">
          <button className="text-button my-work-button" onClick={onMyWorks} type="button">
            我的作品{hasDraft && <span className="draft-indicator" aria-label="有本地草稿" />}
          </button>
          <a className="button button--small button--ink" href="#templates">
            开始制作 <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
    </header>
  );
}

function TemplateArtwork({
  template,
  featured = false,
}: {
  template: (typeof templates)[number];
  featured?: boolean;
}) {
  return (
    <div
      className={`template-art template-art--${template.palette}${featured ? " template-art--featured" : ""}`}
      aria-hidden="true"
    >
      <span className="art-stamp">{template.occasion}</span>
      <span className="art-sun" />
      <span className="art-symbol">{template.symbol}</span>
      <span className="art-ribbon" />
      {featured && <span className="art-spark art-spark--one">✳</span>}
      {featured && <span className="art-spark art-spark--two">·</span>}
      <span className="art-caption">{template.englishName}</span>
    </div>
  );
}

function TemplateCard({
  template,
  onSelect,
}: {
  template: (typeof templates)[number];
  onSelect: (id: TemplateCategory) => void;
}) {
  return (
    <article className="template-card">
      <button
        className="template-card-button"
        onClick={() => onSelect(template.id)}
        type="button"
        aria-label={`使用「${template.name}」模板`}
      >
        <TemplateArtwork template={template} />
        <span className="template-card-body">
          <span className="template-card-meta">
            <span>{template.label}</span>
            {template.premium && <span className="premium-label">进阶主题</span>}
          </span>
          <span className="template-card-title">{template.name}</span>
          <span className="template-card-description">{template.description}</span>
        </span>
        <span className="template-arrow" aria-hidden="true">↗</span>
      </button>
    </article>
  );
}

function HomePage({
  onSelectTemplate,
  onMyWorks,
  hasDraft,
}: {
  onSelectTemplate: (id: TemplateCategory) => void;
  onMyWorks: () => void;
  hasDraft: boolean;
}) {
  const [category, setCategory] = useState<(typeof categories)[number]["id"]>("all");
  const featuredTemplate = templates[0];
  const visibleTemplates = useMemo(
    () =>
      category === "all"
        ? templates
        : templates.filter((template) => template.id === category),
    [category],
  );

  return (
    <>
      <Header onMyWorks={onMyWorks} hasDraft={hasDraft} />
      <main id="home">
        <section className="hero-section">
          <div className="hero-copy">
            <p className="eyebrow hero-eyebrow"><span /> 一份礼物，一段只属于你们的故事</p>
            <h1>用一个网页，<br />送出一份<span className="hero-highlight">独一无二</span>的礼物<span className="hero-period">。</span></h1>
            <p className="hero-description">把照片、回忆、祝福和惊喜，装进属于你们的专属网页。让想说的话，被好好打开。</p>
            <div className="hero-actions">
              <a className="button button--ink" href="#templates">开始制作 <span aria-hidden="true">↗</span></a>
              <a className="button button--quiet" href="#templates"><span className="play-icon" aria-hidden="true">▷</span> 逛逛礼物灵感</a>
            </div>
            <div className="hero-note">
              <div className="avatar-stack" aria-hidden="true"><span>林</span><span>小</span><span>♡</span></div>
              <p>给重要的人，一份<span>认真准备</span>的心意</p>
            </div>
          </div>
          <div className="hero-art-wrap">
            <div className="hero-art-decoration hero-art-decoration--left">✳</div>
            <div className="hero-art-decoration hero-art-decoration--right">♡</div>
            <div className="hero-preview-frame">
              <div className="hero-preview-header"><span /><span /><span /><i>giftpage.me / a-little-love</i></div>
              <GiftPreview draft={createGiftDraft(featuredTemplate.id)} compact />
            </div>
            <span className="hero-floating-note">made with <span>♡</span></span>
            <span className="hero-side-caption">A SMALL THING,<br />A BIG FEELING.</span>
          </div>
          <a className="hero-scroll" href="#templates"><span /> 向下看看 <span aria-hidden="true">↓</span></a>
        </section>

        <section className="intro-strip" aria-label="GiftPage 产品介绍">
          <p>有些心意，值得被认真打开。</p>
          <span>MADE FOR YOUR PEOPLE <span aria-hidden="true">✳</span></span>
        </section>

        <section className="templates-section section-wrap" id="templates">
          <div className="section-heading">
            <div>
              <p className="eyebrow">THE GIFT COLLECTION · 01</p>
              <h2>挑一份，最像你们的<span>心意</span></h2>
              <p className="section-intro">从一个小小的灵感开始，慢慢做成独一无二的礼物。</p>
            </div>
            <span className="section-index">01 / 04</span>
          </div>
          <div className="category-tabs" role="group" aria-label="按场景筛选模板">
            {categories.map((item) => (
              <button
                aria-pressed={category === item.id}
                className={`category-tab${category === item.id ? " category-tab--active" : ""}`}
                key={item.id}
                onClick={() => setCategory(item.id)}
                type="button"
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="template-grid">
            {visibleTemplates.map((template) => (
              <TemplateCard key={template.id} onSelect={onSelectTemplate} template={template} />
            ))}
          </div>
          <div className="templates-bottom">
            <span>每一份礼物，都可以重新写成你们的故事。</span>
            <span>01 — 08 <span aria-hidden="true">✳</span></span>
          </div>
        </section>

        <section className="story-section" id="stories">
          <div className="story-inner section-wrap">
            <div className="story-visual">
              <div className="story-photo story-photo--back"><span>THAT SUMMER</span><b>✳</b></div>
              <div className="story-photo story-photo--front"><span className="story-heart">♡</span><span>our little<br />moments</span></div>
              <span className="story-tape" />
              <p className="story-hand-note">for the days<br />we&apos;ll remember</p>
            </div>
            <div className="story-copy">
              <p className="eyebrow">NOT JUST A LINK · 02</p>
              <h2>不只是一个链接。<br />是你们的<span>小小纪念册。</span></h2>
              <p>一张照片、一句没说完的话、某个只有你们记得的下午。把这些放在一起，让礼物不只是被看见，也被记住。</p>
              <a className="underlined-link" href="#how-it-works">看看怎么做 <span aria-hidden="true">↗</span></a>
            </div>
          </div>
        </section>

        <section className="steps-section section-wrap" id="how-it-works">
          <div className="section-heading section-heading--center">
            <div><p className="eyebrow">A LITTLE LOVE, IN 3 STEPS · 03</p><h2>认真准备，也可以<span>很简单</span></h2></div>
          </div>
          <div className="steps-grid">
            {[
              ["01", "挑一个故事的开始", "选一款适合你们的礼物模板，找到最对的那个感觉。", "✳"],
              ["02", "写下只属于你们的话", "换上名字和祝福。每一句话，都会实时出现在礼物里。", "✎"],
              ["03", "把惊喜送到 TA 手上", "预览这份心意。准备好后，就可以分享给重要的人。", "↗"],
            ].map(([number, title, description, symbol]) => (
              <article className="step-card" key={number}>
                <span className="step-number">{number}</span>
                <span className="step-symbol" aria-hidden="true">{symbol}</span>
                <h3>{title}</h3>
                <p>{description}</p>
                <span className="step-line" />
              </article>
            ))}
          </div>
        </section>

        <section className="quote-section">
          <span className="quote-mark" aria-hidden="true">“</span>
          <blockquote>“原来想念一个人，<br />也可以变成一份礼物。”</blockquote>
          <p>让心意，有一个被打开的瞬间。</p>
          <a className="button button--light" href="#templates">开始准备一份礼物 <span aria-hidden="true">↗</span></a>
          <span className="quote-flower quote-flower--left" aria-hidden="true">✳</span>
          <span className="quote-flower quote-flower--right" aria-hidden="true">✳</span>
        </section>

        <section className="faq-section section-wrap" id="faq">
          <div className="faq-intro">
            <p className="eyebrow">A FEW THINGS TO KNOW · 04</p>
            <h2>你可能还<br />想知道<span>这些。</span></h2>
            <p>心意已经准备好了吗？<br />这里还有几个小问题。</p>
          </div>
          <div className="faq-list">
            {[
              ["怎么制作一份礼物？", "选一个模板，填上收礼人的名字和你想说的话，就能在右侧实时预览。当前体验版会将草稿保存在你的浏览器。"],
              ["可以在手机上制作和查看吗？", "可以。页面针对手机和桌面屏幕做了响应式适配，礼物预览也按手机阅读体验设计。"],
              ["我写的内容会被上传吗？", "当前版本是本地体验版，编辑内容仅保存在当前浏览器的本地存储，不会上传到服务端。请勿在共享设备上保存敏感内容。"],
              ["现在可以分享给别人吗？", "跨设备发布与分享尚未接入，因为这需要安全的数据库、存储和权限服务。本地体验版会明确提示这一限制，不会生成虚假的分享链接。"],
            ].map(([question, answer]) => (
              <details className="faq-item" key={question}>
                <summary>{question}<span aria-hidden="true">+</span></summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-main">
          <div className="footer-brand-block"><BrandMark /><p>用一个网页，送出一份独一无二的礼物。</p></div>
          <div className="footer-links">
            <div><span>去逛逛</span><a href="#templates">礼物灵感</a><a href="#how-it-works">如何制作</a><a href="#stories">心意故事</a></div>
            <div><span>了解更多</span><a href="#faq">常见问题</a><a href="#privacy-note">隐私说明</a><p className="footer-placeholder">联系方式待配置</p></div>
          </div>
          <a className="footer-back-top" href="#home">回到顶部 ↑</a>
        </div>
        <div className="footer-bottom" id="privacy-note"><span>© 2026 GIFTPAGE STUDIO · 一个温柔的本地体验</span><span>由心意制作 <span aria-hidden="true">♡</span></span></div>
      </footer>
    </>
  );
}

export default function Home() {
  const router = useRouter();
  const rawDraft = useSyncExternalStore(
    subscribeToDraft,
    getDraftSnapshot,
    getServerDraftSnapshot,
  );
  const savedDraft = useMemo(() => readDraft(rawDraft), [rawDraft]);
  async function selectTemplate(id: TemplateCategory) {
    try {
      await ensureGiftSession();
      const legacyDraft = savedDraft.draft?.templateId === id ? savedDraft.draft : null;
      const result = await apiRequest(
        "/api/gifts",
        z.object({ gift: giftRecordSchema }),
        {
          method: "POST",
          body: JSON.stringify({
            templateId: id,
            ...(legacyDraft ? { content: legacyDraft } : {}),
          }),
        },
      );
      if (legacyDraft) {
        window.localStorage.removeItem(draftStorageKey);
        window.dispatchEvent(new Event("storage"));
      }
      router.push(`/editor/${result.gift.id}`);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "暂时无法创建作品，请重试。");
    }
  }

  return (
    <HomePage
      hasDraft={Boolean(savedDraft.draft) || savedDraft.error}
      onMyWorks={() => router.push("/dashboard")}
      onSelectTemplate={selectTemplate}
    />
  );
}
