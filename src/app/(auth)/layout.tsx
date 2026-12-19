import Link from "next/link";
import { Sparkles } from "lucide-react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { siteConfig } from "@/config/site";

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (await getSession()) redirect(siteConfig.homePath);
  return (
    <div className="min-h-svh">
      <header className="mx-auto max-w-6xl px-6 py-6 sm:px-10">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-sm text-sm font-semibold tracking-tight text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:text-base"
          aria-label="Beranda NgodingDenganAI"
        >
          <span className="flex size-7 items-center justify-center rounded-md border bg-card text-foreground">
            <Sparkles className="size-3.5" aria-hidden="true" />
          </span>
          <span>NgodingDenganAI</span>
        </Link>
      </header>
      <main
        id="main-content"
        className="mx-auto flex min-h-[75svh] max-w-6xl items-center justify-center px-6 py-12"
      >
        {children}
      </main>
    </div>
  );
}
