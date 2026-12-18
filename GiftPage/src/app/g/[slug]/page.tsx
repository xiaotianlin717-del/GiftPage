import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { GiftPreview } from "@/components/gift-preview";
import { getGiftRepository } from "@/server/gifts";

export const metadata: Metadata = {
  title: "一份专属心意 · GiftPage",
  description: "有人为你准备了一份专属的互动礼物。",
  robots: { index: false, follow: false },
};

export default async function PublishedGiftPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!/^[A-Za-z0-9_-]{20,80}$/.test(slug)) notFound();

  await connection();
  const page = await getGiftRepository().findPublishedBySlug(slug);
  if (!page) notFound();

  const photoUrls = page.snapshot.photoIds.map((id) => `/api/assets/${id}`);
  return (
    <main className="published-page">
      <header className="published-header">
        <Link className="brand" href="/">
          <span className="brand-symbol" aria-hidden="true">♡</span>
          <span className="brand-name">giftpage<span>.</span></span>
        </Link>
        <span>一份专属心意</span>
      </header>
      <section className="published-content">
        <p className="eyebrow">A GIFT MADE JUST FOR YOU</p>
        <h1>有人把一份<span>心意</span>，放在这里等你。</h1>
        <p>慢慢打开，收下这份只属于你的礼物。</p>
        <GiftPreview
          draft={page.snapshot}
          photoUrls={photoUrls}
        />
        <span className="published-date">
          发布于 {new Date(page.publishedAt).toLocaleDateString("zh-CN")}
        </span>
      </section>
      <footer className="published-footer">
        <span>GIFT PAGE · made with a little love</span>
        <Link href="/">也做一份礼物 <span aria-hidden="true">↗</span></Link>
      </footer>
    </main>
  );
}
