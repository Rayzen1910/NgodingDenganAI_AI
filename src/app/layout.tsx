import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { siteConfig } from "@/config/site";
import { Providers } from "@/components/providers";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: {
    default: "NgodingDenganAI — Rancang Aplikasi & Desain UI dengan AI",
    template: "%s | NgodingDenganAI",
  },
  description:
    "Ubah ide aplikasi menjadi PRD terstruktur, roadmap, tugas Kanban, dan desain UI dalam satu ruang kerja berbasis AI.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" className={`dark ${plusJakartaSans.variable}`}>
      <body>
        <Providers>
          <a
            href="#main-content"
            className="sr-only z-50 rounded-md bg-foreground p-3 text-background focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
          >
            Lewati ke konten utama
          </a>
          {children}
        </Providers>
      </body>
    </html>
  );
}
