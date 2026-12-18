"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { GiftPreview } from "@/components/gift-preview";
import { apiRequest, ensureGiftSession, uploadImage } from "@/lib/api-client";
import { getTemplate, type GiftDraft } from "@/lib/templates";
import {
  giftAssetSchema,
  giftRecordSchema,
  type GiftAsset,
  type GiftContent,
  type GiftRecord,
} from "@/server/gifts/model";

const publishResponse = z.object({
  slug: z.string(),
  url: z.string().url(),
  publishedAt: z.string(),
  publishedVersion: z.number(),
});
const recordResponse = z.object({
  gift: giftRecordSchema,
  assets: z.array(giftAssetSchema),
  publication: publishResponse.nullable(),
});
const uploadResponse = z.object({
  asset: giftAssetSchema,
  url: z.string(),
});

function toDraft(gift: GiftRecord): GiftDraft {
  return {
    templateId: gift.templateId,
    recipient: gift.content.recipient,
    sender: gift.content.sender,
    title: gift.content.title,
    message: gift.content.message,
  };
}

export function GiftEditorClient({ giftId }: { giftId: string }) {
  const [gift, setGift] = useState<GiftRecord | null>(null);
  const [content, setContent] = useState<GiftContent | null>(null);
  const [assets, setAssets] = useState<GiftAsset[]>([]);
  const [saveState, setSaveState] = useState("正在载入作品…");
  const [loadError, setLoadError] = useState("");
  const [uploadState, setUploadState] = useState("");
  const [share, setShare] = useState<z.infer<typeof publishResponse> | null>(null);
  const [shareNotice, setShareNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const versionRef = useRef(1);
  const contentRef = useRef<GiftContent | null>(null);
  const saveQueue = useRef(Promise.resolve());
  const saveTimer = useRef<number | null>(null);
  const hasLoaded = useRef(false);
  const draggingPhoto = useRef<string | null>(null);
  const active = gift !== null && content !== null;

  const loadGift = useCallback(async () => {
    setLoadError("");
    setSaveState("正在载入作品…");
    try {
      await ensureGiftSession();
      const result = await apiRequest(`/api/gifts/${giftId}`, recordResponse);
      versionRef.current = result.gift.version;
      const photoIds = Array.from(
        new Set([
          ...result.gift.content.photoIds,
          ...result.assets.map((asset) => asset.id),
        ]),
      );
      const loadedContent = { ...result.gift.content, photoIds };
      contentRef.current = loadedContent;
      setGift({ ...result.gift, content: loadedContent });
      setContent(loadedContent);
      setAssets(result.assets);
      setShare(result.publication);
      hasLoaded.current = true;
      setSaveState("已从服务器载入");
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "无法载入作品。");
      setSaveState("载入失败");
    }
  }, [giftId]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadGift(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadGift]);

  const saveContent = useCallback(
    (nextContent: GiftContent) => {
      contentRef.current = nextContent;
      setContent(nextContent);
      setSaveState("修改未保存");
      if (share) setShare(null);
    },
    [share],
  );

  const persistNow = useCallback(async () => {
    const currentContent = contentRef.current;
    if (!currentContent) return;
    setSaving(true);
    setSaveState("正在保存…");
    try {
      const result = await apiRequest(
        `/api/gifts/${giftId}/save`,
        z.object({ gift: giftRecordSchema }),
        {
          method: "POST",
          body: JSON.stringify({
            content: currentContent,
            expectedVersion: versionRef.current,
          }),
        },
      );
      versionRef.current = result.gift.version;
      setGift((current) =>
        current ? { ...current, ...result.gift, content: contentRef.current ?? current.content } : current,
      );
      setSaveState("已保存到服务器");
    } catch (error) {
      setSaveState(
        error instanceof Error ? `保存失败：${error.message}` : "保存失败，请重试。",
      );
      throw error;
    } finally {
      setSaving(false);
    }
  }, [giftId]);

  const flushDraft = useCallback(async () => {
    if (saveTimer.current !== null) {
      window.clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    await saveQueue.current;
    await persistNow();
  }, [persistNow]);

  useEffect(() => {
    if (!hasLoaded.current || !content) return;
    saveTimer.current = window.setTimeout(() => {
      saveTimer.current = null;
      saveQueue.current = saveQueue.current
        .then(() => persistNow())
        .catch(() => undefined);
    }, 500);
    return () => {
      if (saveTimer.current !== null) {
        window.clearTimeout(saveTimer.current);
        saveTimer.current = null;
      }
    };
  }, [content, persistNow]);

  useEffect(() => {
    const retrySave = () => {
      if (!contentRef.current || !hasLoaded.current) return;
      saveQueue.current = saveQueue.current
        .then(() => persistNow())
        .catch(() => undefined);
    };
    window.addEventListener("online", retrySave);
    return () => window.removeEventListener("online", retrySave);
  }, [persistNow]);

  function update(field: keyof Omit<GiftContent, "photoIds">, value: string) {
    if (!content) return;
    saveContent({ ...content, [field]: value });
  }

  async function handleUpload(file: File) {
    if (!content) return;
    if (assets.length >= 10) {
      setUploadState("基础作品最多添加 10 张照片。");
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setUploadState("请选择 JPG、PNG 或 WebP 图片。");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadState("单张图片不能超过 10 MB。");
      return;
    }
    setUploadState("正在准备图片…");
    try {
      const response = await uploadImage(giftId, file, (progress) => {
        setUploadState(`正在上传 ${progress}%`);
      });
      const result = uploadResponse.parse(response);
      setAssets((current) => [...current, result.asset]);
      const currentContent = contentRef.current;
      if (!currentContent) return;
      saveContent({
        ...currentContent,
        photoIds: [...currentContent.photoIds, result.asset.id],
      });
      setUploadState("图片已上传");
      window.setTimeout(() => setUploadState(""), 2200);
    } catch (error) {
      setUploadState(error instanceof Error ? error.message : "上传失败，请重试。");
    }
  }

  async function removePhoto(asset: GiftAsset) {
    try {
      const result = await apiRequest(
        `/api/assets/${asset.id}`,
        z.object({ deleted: z.boolean(), gift: giftRecordSchema.nullable() }),
        { method: "DELETE" },
      );
      setAssets((current) => current.filter((item) => item.id !== asset.id));
      if (result.gift) {
        versionRef.current = result.gift.version;
        contentRef.current = result.gift.content;
        setGift(result.gift);
        setContent(result.gift.content);
        setSaveState("照片已删除并保存");
      }
    } catch (error) {
      setUploadState(error instanceof Error ? error.message : "无法删除图片。");
    }
  }

  function reorderPhoto(activeId: string, targetId: string) {
    if (!content || activeId === targetId) return;
    const next = [...content.photoIds];
    const from = next.indexOf(activeId);
    const to = next.indexOf(targetId);
    if (from < 0 || to < 0) return;
    next.splice(from, 1);
    next.splice(to, 0, activeId);
    saveContent({ ...content, photoIds: next });
  }

  async function publishGift() {
    setBusy(true);
    setShareNotice("");
    try {
      await flushDraft();
      const result = await apiRequest(
        `/api/gifts/${giftId}/publish`,
        publishResponse,
        { method: "POST", body: "{}" },
      );
      setShare(result);
      setShareNotice("已发布。收礼人可通过此链接打开。");
      await loadGift();
    } catch (error) {
      setShareNotice(error instanceof Error ? error.message : "发布失败，请重试。");
    } finally {
      setBusy(false);
    }
  }

  async function unpublishGift() {
    setBusy(true);
    try {
      await apiRequest(
        `/api/gifts/${giftId}/unpublish`,
        z.object({ unpublished: z.boolean() }),
        { method: "POST", body: "{}" },
      );
      setGift((current) =>
        current ? { ...current, status: "unpublished", slug: null } : current,
      );
      setShare(null);
      setShareNotice("已撤销发布；旧分享链接和二维码立即失效。草稿已保留。");
    } catch (error) {
      setShareNotice(error instanceof Error ? error.message : "撤销发布失败。");
    } finally {
      setBusy(false);
    }
  }

  async function copyShareUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setShareNotice("链接已复制。");
    } catch {
      setShareNotice("浏览器未允许剪贴板访问，请手动复制链接。");
    }
  }

  if (loadError) {
    return (
      <main className="editor-page">
        <div className="editor-topbar"><Link className="back-button" href="/dashboard">← 我的作品</Link><span className="editor-brand">giftpage studio</span></div>
        <section className="workspace-empty"><h1>无法打开这份作品</h1><p>{loadError}</p><button className="button button--outline" onClick={() => void loadGift()} type="button">重新载入</button></section>
      </main>
    );
  }

  if (!active) {
    return <main className="editor-page"><div className="workspace-loading">正在从服务器载入作品…</div></main>;
  }

  const template = getTemplate(gift.templateId);
  const photos = content.photoIds
    .map((id) => assets.find((asset) => asset.id === id))
    .filter((asset): asset is GiftAsset => Boolean(asset));
  const draft = toDraft({ ...gift, content });

  return (
    <main className="editor-page">
      <div className="editor-topbar">
        <Link className="back-button" href="/dashboard"><span aria-hidden="true">←</span> 我的作品</Link>
        <span className="editor-brand"><span className="brand-dot" /> giftpage studio</span>
        <span className={`save-status${saveState.includes("失败") ? " save-status--error" : ""}`}>
          <span className="save-status-dot" /> {saving ? "正在保存…" : saveState}
        </span>
      </div>
      <div className="editor-heading">
        <div>
          <p className="eyebrow">正在制作 · {template.occasion}</p>
          <h1>把心意，写给<span>{content.recipient || "特别的 TA"}</span></h1>
          <p className="editor-subtitle">自动保存到服务器 · 第 {gift.version} 个草稿版本</p>
        </div>
        <span className="editor-template-chip"><span>{template.symbol}</span> {template.name}</span>
      </div>

      <div className="editor-grid">
        <section className="editor-form-panel" aria-label="礼物内容编辑">
          <div className="editor-section-heading"><span className="section-number">01</span><div><h2>写下心意</h2><p>这些文字会出现在礼物里</p></div></div>
          <label className="field-label" htmlFor="recipient">收礼人的名字</label>
          <input id="recipient" className="text-field" maxLength={32} onChange={(event) => update("recipient", event.target.value)} value={content.recipient} />
          <label className="field-label" htmlFor="title">礼物标题</label>
          <input id="title" className="text-field" maxLength={48} onChange={(event) => update("title", event.target.value)} value={content.title} />
          <label className="field-label" htmlFor="message">想对 TA 说的话</label>
          <textarea id="message" className="text-field text-field--area" maxLength={280} onChange={(event) => update("message", event.target.value)} rows={5} value={content.message} />
          <div className="field-footnote"><span>分享页面会显示这段内容。</span><span>{content.message.length}/280</span></div>
          <label className="field-label" htmlFor="sender">落款</label>
          <input id="sender" className="text-field" maxLength={32} onChange={(event) => update("sender", event.target.value)} value={content.sender} />

          <div className="editor-section-heading photo-heading"><span className="section-number">02</span><div><h2>珍藏几张照片</h2><p>JPG、PNG、WebP · 每张不超过 10 MB · 最多 10 张</p></div></div>
          <label className="upload-button button button--outline" htmlFor="gift-photo">
            {uploadState.startsWith("正在") ? uploadState : assets.length >= 10 ? "已达到照片上限" : "选择照片"} <span aria-hidden="true">＋</span>
          </label>
          <input
            accept="image/jpeg,image/png,image/webp"
            className="visually-hidden"
            disabled={assets.length >= 10 || uploadState.startsWith("正在")}
            id="gift-photo"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void handleUpload(file);
              event.target.value = "";
            }}
            type="file"
          />
          {uploadState && !uploadState.startsWith("正在") && <p className="upload-feedback" role="status">{uploadState}</p>}
          <div className="photo-grid">
            {photos.map((asset, index) => (
              <article
                className="photo-card"
                draggable
                key={asset.id}
                onDragStart={() => { draggingPhoto.current = asset.id; }}
                onDragOver={(event) => event.preventDefault()}
                onDrop={() => {
                  if (draggingPhoto.current) reorderPhoto(draggingPhoto.current, asset.id);
                  draggingPhoto.current = null;
                }}
              >
                <Image alt={asset.originalName || "Gift photo"} fill sizes="(max-width: 700px) 42vw, 170px" src={`/api/assets/${asset.id}`} unoptimized />
                <span className="photo-order">{index + 1}</span>
                <div className="photo-actions">
                  <button aria-label={`将照片${index + 1}上移`} disabled={index === 0} onClick={() => reorderPhoto(asset.id, photos[index - 1]?.id ?? asset.id)} type="button">←</button>
                  <button aria-label={`删除照片${index + 1}`} onClick={() => void removePhoto(asset)} type="button">×</button>
                  <button aria-label={`将照片${index + 1}下移`} disabled={index === photos.length - 1} onClick={() => reorderPhoto(asset.id, photos[index + 1]?.id ?? asset.id)} type="button">→</button>
                </div>
              </article>
            ))}
          </div>
          <p className="editor-privacy-note"><span aria-hidden="true">♡</span><span>图片由服务端验证并重新编码为 WebP，原始 EXIF 元数据不会保留。当前链接访问的已发布图片可被持有链接的人查看。</span></p>

          <div className="editor-actions">
            <button className="button button--outline" disabled={saving || busy} onClick={() => void flushDraft().catch(() => undefined)} type="button">立即保存</button>
            {gift.status === "published" ? (
              <button className="button button--outline" disabled={busy} onClick={() => void unpublishGift()} type="button">撤销发布</button>
            ) : null}
            <button className="button button--ink" disabled={busy || saving || !content.message.trim()} onClick={() => void publishGift()} type="button">
              {gift.status === "published" ? "更新已发布礼物" : "发布并生成分享链接"} <span aria-hidden="true">↗</span>
            </button>
          </div>
          {shareNotice && <p className="share-notice" role="status">{shareNotice}</p>}
          {share && (
            <section className="publish-card" aria-label="分享礼物">
              <div><p className="eyebrow">READY TO SHARE</p><h2>这份心意，已经准备好了。</h2><p>发布版本 {share.publishedVersion} · {new Date(share.publishedAt).toLocaleString("zh-CN")}</p></div>
              <div className="share-link-row"><input aria-label="分享链接" className="text-field" readOnly value={share.url} /><button className="button button--ink" onClick={() => void copyShareUrl(share.url)} type="button">复制链接</button></div>
              <div className="share-qr-row"><Image alt="礼物分享二维码" height={150} src={`/api/share/${share.slug}/qrcode`} unoptimized width={150} /><div><a className="button button--outline" download={`gift-${share.slug}.png`} href={`/api/share/${share.slug}/qrcode`}>下载二维码</a><a className="underlined-link" href={share.url} rel="noreferrer" target="_blank">打开收礼人页面 ↗</a></div></div>
            </section>
          )}
        </section>
        <aside className="editor-preview-panel">
          <div className="preview-panel-heading"><div><span className="eyebrow">实时预览</span><p>手机礼物页面</p></div><span className="preview-device-label">390 × 844</span></div>
          <GiftPreview draft={draft} photoUrls={photos.map((asset) => `/api/assets/${asset.id}`)} />
          <p className="preview-hint">点开信封，看看礼物里的小惊喜 <span aria-hidden="true">↑</span></p>
        </aside>
      </div>
    </main>
  );
}
