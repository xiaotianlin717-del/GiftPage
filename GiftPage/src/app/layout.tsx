import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GiftPage · 用一个网页，送出一份独一无二的礼物",
  description:
    "把照片、回忆、祝福和惊喜，装进属于你们的专属网页。挑选原创礼物模板，写下只属于你们的心意。",
  applicationName: "GiftPage",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-CN" data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
