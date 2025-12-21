import type { Metadata } from "next";
import { Noto_Sans_JP, Space_Mono } from "next/font/google";
import "./globals.css";

const notoSansJP = Noto_Sans_JP({
  variable: "--font-noto-sans-jp",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const spaceMono = Space_Mono({
  variable: "--font-space-mono",
  subsets: ["latin"],
  weight: ["400", "700"],
});

export const metadata: Metadata = {
  title: "BaseMe 商談練習 | AIロールプレイ",
  description: "AIと商談練習ができるロールプレイアプリ。セールススキルを向上させましょう。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja" data-scroll-behavior="smooth">
      <body
        className={`${notoSansJP.variable} ${spaceMono.variable} antialiased`}
      >
        {/* 背景ノイズエフェクト */}
        <div className="bg-noise" />
        {children}
      </body>
    </html>
  );
}
