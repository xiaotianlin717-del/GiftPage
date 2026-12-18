import type { Metadata } from "next";
import { Suspense } from "react";
import { GiftEditorClient } from "@/components/gift-editor-client";

export const metadata: Metadata = {
  title: "编辑礼物 · GiftPage",
  robots: { index: false, follow: false },
};

export default function EditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="editor-page">
          <div className="workspace-loading">正在打开礼物编辑器…</div>
        </main>
      }
    >
      <EditorRoute params={params} />
    </Suspense>
  );
}

async function EditorRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <GiftEditorClient giftId={id} />;
}
