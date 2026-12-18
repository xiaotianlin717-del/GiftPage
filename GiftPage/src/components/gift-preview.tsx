"use client";

import Image from "next/image";
import { useState } from "react";
import type { GiftDraft, TemplateCategory } from "@/lib/templates";
import { getTemplate } from "@/lib/templates";

const extraMoments: Partial<
  Record<
    TemplateCategory,
    { title: string; teaser: string; action: string; details: string[] }
  >
> = {
  love: {
    title: "你们的时间线",
    teaser: "每个普通的日子，因为一起走过而变得特别。",
    action: "翻开一段回忆",
    details: ["初次见面 · 那天刚好有一场很温柔的雨。", "第一次远行 · 迷路了，却笑了一路。", "今天 · 还想和你一起，去更多地方。"],
  },
  friendship: {
    title: "只有你们懂的回忆",
    teaser: "有些笑点，不用解释就能一起笑好久。",
    action: "打开一张回忆卡",
    details: ["那次临时起意的出发，后来成了最喜欢的故事。", "你记得我随口说过的小事，我一直都记得。", "下一次见面，还是老地方，不见不散。"],
  },
  letter: {
    title: "信封里还有一张小纸条",
    teaser: "写给那些当面说会有一点害羞的话。",
    action: "展开第二封信",
    details: ["谢谢你一直在。很多时候，我没有说出口。"],
  },
  story: {
    title: "故事还有下一章",
    teaser: "从相遇那天起，平凡的日子有了新的名字。",
    action: "翻到下一页",
    details: ["第一章 · 我们认识的那一天。", "第二章 · 后来一起经过的许多个四季。", "未完待续 · 还有好多故事，等着我们。"],
  },
  graduation: {
    title: "写给下一站的你",
    teaser: "带着一起走过的日子，去更远的地方看看。",
    action: "拆开未来寄语",
    details: ["愿你在新的城市，也能遇见喜欢的风景。", "毕业快乐。前路很长，别忘了常常回来看看。"],
  },
  surprise: {
    title: "礼物盒里还藏着一层",
    teaser: "别急，惊喜要慢慢打开才有意思。",
    action: "拆开下一层",
    details: ["第一层：一个拥抱的兑换券。", "第二层：下次见面，我请你吃最喜欢的那家。", "最后一层：其实最好的礼物，一直都是你。"],
  },
  festival: {
    title: "今日份祝福签",
    teaser: "点开一张，看看今天的好运会是什么。",
    action: "抽一张祝福签",
    details: ["愿你所遇皆温柔，所行皆坦途。", "愿每个期待的日子，都有好消息抵达。", "愿今天的你，比昨天多一点点开心。"],
  },
} as const;

type GiftPreviewProps = {
  draft: GiftDraft;
  compact?: boolean;
  photoUrls?: string[];
};

export function GiftPreview({ draft, compact = false, photoUrls = [] }: GiftPreviewProps) {
  const template = getTemplate(draft.templateId);
  const [opened, setOpened] = useState(false);
  const [wishMade, setWishMade] = useState(false);
  const [momentIndex, setMomentIndex] = useState(0);
  const extraMoment = extraMoments[draft.templateId];

  return (
    <article
      className={`gift-preview gift-preview--${template.palette}${wishMade ? " gift-preview--wished" : ""}${compact ? " gift-preview--compact" : ""}`}
      aria-label={`${template.name}互动礼物预览`}
    >
      <div className="preview-paper-grain" aria-hidden="true" />
      <div className="preview-topline">
        <span>一份只给你的礼物</span>
        <span className="preview-topline-mark">G.</span>
      </div>

      <div className="preview-scene">
        <div className={`preview-orbit${opened ? " preview-orbit--opened" : ""}`}>
          <span className="preview-orbit-dot preview-orbit-dot--one" />
          <span className="preview-orbit-dot preview-orbit-dot--two" />
          <span className="preview-orbit-dot preview-orbit-dot--three" />
          <div className="preview-object" aria-hidden="true">
            {template.symbol}
          </div>
        </div>
      </div>

      <div className="preview-copy">
        {!opened ? (
          <>
            <p className="preview-eyebrow">一份专属心意 · {template.occasion}</p>
            <h2>给 {draft.recipient || "特别的你"}</h2>
            <p className="preview-note">有人把一份小小的惊喜，放在这里等你。</p>
            <button
              className="preview-open-button"
              onClick={() => setOpened(true)}
              type="button"
            >
              打开这份礼物 <span aria-hidden="true">↗</span>
            </button>
          </>
        ) : (
          <>
            <p className="preview-eyebrow">
              来自 {draft.sender || "想念你的人"} · 送给 {draft.recipient || "特别的你"}
            </p>
            <h2>{draft.title || template.name}</h2>
            <p className="preview-message">
              {draft.message || "有些心意，值得认真地说给你听。"}
            </p>
            {photoUrls.length > 0 && (
              <div className="preview-photo-strip" aria-label="礼物照片">
                {photoUrls.slice(0, 3).map((src, index) => (
                  <Image
                    alt={`礼物回忆 ${index + 1}`}
                    height={48}
                    key={src}
                    src={src}
                    unoptimized
                    width={58}
                  />
                ))}
                {photoUrls.length > 3 && <span>+{photoUrls.length - 3}</span>}
              </div>
            )}
            {draft.templateId === "birthday" && (
              <button
                className={`wish-button${wishMade ? " wish-button--done" : ""}`}
                onClick={() => setWishMade(true)}
                type="button"
              >
                {wishMade ? "愿望会慢慢实现 ✨" : "许个愿，吹灭蜡烛"}
              </button>
            )}
            {extraMoment && (
              <div className={`preview-extra preview-extra--${draft.templateId}`}>
                <span>{extraMoment.title}</span>
                <p>{extraMoment.details[momentIndex - 1] ?? extraMoment.teaser}</p>
                <button
                  onClick={() =>
                    setMomentIndex((current) =>
                      current >= extraMoment.details.length ? 0 : current + 1,
                    )
                  }
                  type="button"
                >
                  {momentIndex >= extraMoment.details.length ? "从头再看" : extraMoment.action}
                  <span aria-hidden="true"> ↗</span>
                </button>
              </div>
            )}
            <p className="preview-signoff">把这份心意，收好。</p>
          </>
        )}
      </div>
      <div className="preview-footer">
        <span>GIFT PAGE</span>
        <span>made with a little love</span>
      </div>
      {wishMade && (
        <div className="preview-confetti" aria-hidden="true">
          <span>✦</span><span>✳</span><span>·</span><span>✦</span><span>·</span><span>✳</span>
        </div>
      )}
    </article>
  );
}
