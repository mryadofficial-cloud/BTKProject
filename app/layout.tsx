import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import FloatingAssistant from "./components/FloatingAssistant";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Görevler | Basit CRUD",
  description: "Next.js ile oluşturulmuş basit görev yönetimi uygulaması",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="tr" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body>
        {children}
        <FloatingAssistant />
      </body>
    </html>
  );
}
