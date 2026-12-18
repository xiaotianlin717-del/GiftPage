import type { Metadata } from "next";
import { GiftDashboardClient } from "@/components/gift-dashboard-client";

export const metadata: Metadata = {
  title: "我的作品 · GiftPage",
  robots: { index: false, follow: false },
};

export default function DashboardPage() {
  return <GiftDashboardClient />;
}
