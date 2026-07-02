import type { Metadata } from "next";
import "./globals.css";
import { Navbar } from "@/components/navbar";
import { Toaster } from "@/components/ui/toaster";

export const metadata: Metadata = {
  title: "BINGO BLITZ - 온라인 빙고 게임",
  description: "실시간 멀티플레이어 빙고 게임 플랫폼",
  icons: {
    icon: "/favicon.ico",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" className="dark">
      <body className="min-h-screen text-white antialiased">
        {/* 전역 배경 이펙트: 오로라 오브 + 그리드 + 비네트 */}
        <div className="bg-fx" aria-hidden="true">
          <div className="bg-fx-grid" />
          <div className="bg-fx-orb bg-fx-orb-cyan" />
          <div className="bg-fx-orb bg-fx-orb-magenta" />
          <div className="bg-fx-orb bg-fx-orb-gold" />
          <div className="bg-fx-vignette" />
        </div>
        <Navbar />
        <main className="pt-16">
          {children}
        </main>
        <Toaster />
      </body>
    </html>
  );
}
