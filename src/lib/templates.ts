export type TemplateCategory =
  | "birthday"
  | "love"
  | "friendship"
  | "letter"
  | "story"
  | "graduation"
  | "surprise"
  | "festival";

export type GiftTemplate = {
  id: TemplateCategory;
  name: string;
  englishName: string;
  occasion: string;
  description: string;
  palette: string;
  symbol: string;
  label: string;
  premium: boolean;
};

export type GiftDraft = {
  templateId: TemplateCategory;
  recipient: string;
  sender: string;
  title: string;
  message: string;
};

export const templates: GiftTemplate[] = [
  {
    id: "birthday",
    name: "生日快乐呀",
    englishName: "A Little Birthday Magic",
    occasion: "生日",
    description: "吹亮蜡烛，再拆开一份藏起来的祝福。",
    palette: "peach",
    symbol: "🎂",
    label: "人气之选",
    premium: false,
  },
  {
    id: "love",
    name: "和你慢慢走",
    englishName: "Our Little Forever",
    occasion: "纪念日",
    description: "把那些一起走过的日子，写成一封情书。",
    palette: "rose",
    symbol: "♡",
    label: "纪念日",
    premium: true,
  },
  {
    id: "friendship",
    name: "幸好有你",
    englishName: "Better Together",
    occasion: "友情",
    description: "留住那些只有你们才懂的共同回忆。",
    palette: "sage",
    symbol: "✿",
    label: "友情",
    premium: false,
  },
  {
    id: "letter",
    name: "一封手写信",
    englishName: "A Letter For You",
    occasion: "表达心意",
    description: "慢慢拆开信封，让想说的话好好抵达。",
    palette: "paper",
    symbol: "✉",
    label: "经典",
    premium: false,
  },
  {
    id: "story",
    name: "我们的故事",
    englishName: "The Story Of Us",
    occasion: "回忆收藏",
    description: "沿着时间往回走，重逢那些闪闪发亮的瞬间。",
    palette: "blue",
    symbol: "✦",
    label: "故事",
    premium: true,
  },
  {
    id: "graduation",
    name: "下一站，闪闪发光",
    englishName: "The Best Is Ahead",
    occasion: "毕业",
    description: "将校园时光珍藏，也把勇气送去下一站。",
    palette: "lilac",
    symbol: "✳",
    label: "毕业季",
    premium: false,
  },
  {
    id: "surprise",
    name: "猜猜礼物是什么",
    englishName: "One More Surprise",
    occasion: "制造惊喜",
    description: "一层一层打开，最后才揭晓那份心意。",
    palette: "plum",
    symbol: "🎁",
    label: "惊喜",
    premium: true,
  },
  {
    id: "festival",
    name: "把祝福寄给你",
    englishName: "A Season Of Wishes",
    occasion: "节日",
    description: "用一张会回应的电子贺卡，说一句节日快乐。",
    palette: "citrus",
    symbol: "☼",
    label: "节日",
    premium: false,
  },
];

export const categories = [
  { id: "all", label: "全部心意" },
  { id: "birthday", label: "生日" },
  { id: "love", label: "纪念日" },
  { id: "friendship", label: "友情" },
  { id: "letter", label: "写封信" },
] as const;

export function isGiftDraft(value: unknown): value is GiftDraft {
  if (!value || typeof value !== "object") return false;

  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.templateId === "string" &&
    templates.some((template) => template.id === candidate.templateId) &&
    typeof candidate.recipient === "string" &&
    candidate.recipient.length <= 32 &&
    typeof candidate.sender === "string" &&
    candidate.sender.length <= 32 &&
    typeof candidate.title === "string" &&
    candidate.title.length <= 48 &&
    typeof candidate.message === "string" &&
    candidate.message.length <= 280
  );
}

export function createGiftDraft(templateId: TemplateCategory): GiftDraft {
  const template = templates.find((item) => item.id === templateId);

  if (!template) {
    throw new Error(`Unknown gift template: ${templateId}`);
  }

  return {
    templateId,
    recipient: "特别的你",
    sender: "一直惦记你的人",
    title: template.name,
    message:
      templateId === "birthday"
        ? "愿新一岁的你，被喜欢的事包围，也被温柔坚定地爱着。"
        : "有些心意，值得认真地说给你听。谢谢你出现在我的生活里。",
  };
}

export function getTemplate(templateId: TemplateCategory): GiftTemplate {
  const template = templates.find((item) => item.id === templateId);

  if (!template) {
    throw new Error(`Unknown gift template: ${templateId}`);
  }

  return template;
}
