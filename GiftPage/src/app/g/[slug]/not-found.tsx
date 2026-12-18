import Link from "next/link";

export default function PublishedGiftNotFound() {
  return (
    <main className="published-not-found">
      <span className="not-found-symbol" aria-hidden="true">♡</span>
      <p className="eyebrow">THIS GIFT IS UNAVAILABLE</p>
      <h1>这份礼物暂时<span>找不到。</span></h1>
      <p>链接可能已撤销、过期，或复制得不完整。</p>
      <Link className="button button--ink" href="/">回到 GiftPage</Link>
    </main>
  );
}
