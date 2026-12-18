"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { GiftPreview } from "@/components/gift-preview";
import { apiRequest, ensureGiftSession } from "@/lib/api-client";
import {
  createGiftDraft,
  getTemplate,
  isGiftDraft,
  type GiftDraft,
} from "@/lib/templates";
import { giftRecordSchema, type GiftRecord } from "@/server/gifts/model";

const listResponse = z.object({ gifts: z.array(giftRecordSchema) });
const oneGiftResponse = z.object({ gift: giftRecordSchema });
const deleteResponse = z.object({ deleted: z.boolean() });
const publishResponse = z.object({ slug: z.string(), url: z.string().url() });

function recordDraft(gift: GiftRecord): GiftDraft {
  return {
    templateId: gift.templateId,
    recipient: gift.content.recipient,
    sender: gift.content.sender,
    title: gift.content.title,
    message: gift.content.message,
  };
}

export function GiftDashboardClient() {
  const [gifts, setGifts] = useState<GiftRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [notice, setNotice] = useState("");
  const [legacyDraft, setLegacyDraft] = useState<GiftDraft | null>(null);
  const router = useRouter();

  const loadGifts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      await ensureGiftSession();
      const result = await apiRequest("/api/gifts", listResponse);
      setGifts(result.gifts);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "无法载入作品列表。");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadGifts(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadGifts]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem("giftpage:draft:v1");
        if (!raw) return;
        const parsed: unknown = JSON.parse(raw);
        if (isGiftDraft(parsed)) setLegacyDraft(parsed);
      } catch {
        setNotice("发现无法读取的旧版本地草稿；它仍保留在此浏览器中。");
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function importLegacyDraft() {
    if (!legacyDraft) return;
    try {
      await ensureGiftSession();
      const result = await apiRequest(
        "/api/gifts",
        oneGiftResponse,
        {
          method: "POST",
          body: JSON.stringify({
            templateId: legacyDraft.templateId,
            content: { ...createGiftDraft(legacyDraft.templateId), ...legacyDraft, photoIds: [] },
          }),
        },
      );
      window.localStorage.removeItem("giftpage:draft:v1");
      setLegacyDraft(null);
      router.push(`/editor/${result.gift.id}`);
    } catch (importError) {
      setNotice(importError instanceof Error ? importError.message : "无法导入旧版草稿。");
    }
  }

  async function deleteGift(gift: GiftRecord) {
    if (!window.confirm(`删除「${gift.title}」？此作品的发布链接也会失效。`)) return;
    setBusyId(gift.id);
    try {
      await apiRequest(`/api/gifts/${gift.id}`, deleteResponse, { method: "DELETE" });
      setGifts((current) => current.filter((item) => item.id !== gift.id));
      setNotice("作品已删除，原分享链接已撤销。");
    } catch (deleteError) {
      setNotice(deleteError instanceof Error ? deleteError.message : "删除失败。");
    } finally {
      setBusyId("");
    }
  }

  async function duplicateGift(gift: GiftRecord) {
    setBusyId(gift.id);
    try {
      const result = await apiRequest(
        `/api/gifts/${gift.id}/duplicate`,
        oneGiftResponse,
        { method: "POST", body: "{}" },
      );
      router.push(`/editor/${result.gift.id}`);
    } catch (duplicateError) {
      setNotice(duplicateError instanceof Error ? duplicateError.message : "复制失败。");
      setBusyId("");
    }
  }

  async function publishGift(gift: GiftRecord) {
    setBusyId(gift.id);
    try {
      const result = await apiRequest(`/api/gifts/${gift.id}/publish`, publishResponse, {
        method: "POST",
        body: "{}",
      });
      setNotice(`已发布：${result.url}`);
      await loadGifts();
    } catch (publishError) {
      setNotice(publishError instanceof Error ? publishError.message : "发布失败。");
    } finally {
      setBusyId("");
    }
  }

  async function unpublishGift(gift: GiftRecord) {
    setBusyId(gift.id);
    try {
      await apiRequest(
        `/api/gifts/${gift.id}/unpublish`,
        z.object({ unpublished: z.boolean() }),
        { method: "POST", body: "{}" },
      );
      setNotice("已撤销发布，草稿仍然保留。");
      await loadGifts();
    } catch (unpublishError) {
      setNotice(unpublishError instanceof Error ? unpublishError.message : "撤销发布失败。");
    } finally {
      setBusyId("");
    }
  }

  return (
    <main className="dashboard-page">
      <header className="dashboard-header">
        <Link className="brand" href="/"><span className="brand-symbol">♡</span><span className="brand-name">giftpage<span>.</span></span></Link>
        <Link className="back-button" href="/">返回首页</Link>
      </header>
      <section className="dashboard-content">
        <div className="dashboard-title-row">
          <div><p className="eyebrow">YOUR LITTLE COLLECTION</p><h1>我的<span>作品。</span></h1><p>草稿和已发布的心意，都在这里。</p></div>
          <Link className="button button--ink" href="/#templates">制作一份新礼物 <span aria-hidden="true">↗</span></Link>
        </div>
        {notice && <p className="share-notice" role="status">{notice}</p>}
        {legacyDraft && (
          <aside className="legacy-draft-card">
            <div><p className="eyebrow">V0.1 LOCAL DRAFT</p><h2>发现一份保存在此浏览器的旧草稿</h2><p>导入后会创建一份服务端本地作品；原草稿只会在导入成功后移除。</p></div>
            <button className="button button--outline" onClick={() => void importLegacyDraft()} type="button">导入「{legacyDraft.title}」↗</button>
          </aside>
        )}
        {error && <div className="workspace-empty"><p>{error}</p><button className="button button--outline" onClick={() => void loadGifts()} type="button">重新载入</button></div>}
        {loading && <p className="workspace-loading">正在载入你的作品…</p>}
        {!loading && !error && gifts.length === 0 && (
          <div className="dashboard-empty"><span aria-hidden="true">✳</span><h2>你的故事，还等着开始。</h2><p>挑一款模板，写下第一份专属心意。</p><Link className="button button--ink" href="/#templates">逛逛礼物灵感 ↗</Link></div>
        )}
        {!loading && gifts.length > 0 && (
          <div className="dashboard-grid">
            {gifts.map((gift) => {
              const template = getTemplate(gift.templateId);
              return (
                <article className="dashboard-card" key={gift.id}>
                  <Link className="dashboard-card-preview" href={`/editor/${gift.id}`} aria-label={`编辑${gift.title}`}>
                    <GiftPreview compact draft={recordDraft(gift)} photoUrls={gift.content.photoIds.map((id) => `/api/assets/${id}`)} />
                  </Link>
                  <div className="dashboard-card-body">
                    <div className="dashboard-card-meta"><span>{template.occasion} · {template.name}</span><span className={`status-chip status-chip--${gift.status}`}>{gift.status === "published" ? "已发布" : gift.status === "unpublished" ? "已撤销" : "草稿"}</span></div>
                    <h2>{gift.title}</h2>
                    <p>更新于 {new Date(gift.updatedAt).toLocaleString("zh-CN")}</p>
                    <div className="dashboard-card-actions">
                      <Link className="button button--ink" href={`/editor/${gift.id}`}>编辑</Link>
                      {gift.status === "published" ? <Link className="button button--outline" href={`/g/${gift.slug}`} target="_blank">查看分享</Link> : <button className="button button--outline" disabled={busyId === gift.id} onClick={() => void publishGift(gift)} type="button">发布</button>}
                      {gift.status === "published" && <button className="button button--outline" disabled={busyId === gift.id} onClick={() => void unpublishGift(gift)} type="button">撤销发布</button>}
                      <button aria-label={`复制${gift.title}`} className="icon-button" disabled={busyId === gift.id} onClick={() => void duplicateGift(gift)} type="button">复制</button>
                      <button aria-label={`删除${gift.title}`} className="icon-button icon-button--danger" disabled={busyId === gift.id} onClick={() => void deleteGift(gift)} type="button">删除</button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        <p className="dashboard-storage-note">当前使用此浏览器签发的匿名本地会话。草稿存储在本机 data 目录，不是云端数据库，也不会自动同步到其他设备。</p>
      </section>
    </main>
  );
}
