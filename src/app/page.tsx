import Link from "next/link";
import { Sparkles } from "lucide-react";
import { LandingComposer } from "@/components/landing-composer";
import { getSession } from "@/lib/session";

export default async function Home() {
  const session = await getSession();
  const signedIn = Boolean(session);
  const firstName = session?.user.name?.trim().split(/\s+/)[0] || null;

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-foreground sm:text-base"
        >
          <span className="flex size-7 items-center justify-center rounded-md border bg-card text-foreground">
            <Sparkles className="size-3.5" aria-hidden="true" />
          </span>
          <span>NgodingDenganAI</span>
        </Link>

        <nav className="flex items-center gap-2 text-sm sm:gap-3">
          {signedIn ? (
            <Link
              href="/projects"
              className="rounded-md bg-primary px-4 py-1.5 font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              Buka Proyek
            </Link>
          ) : (
            <>
              <Link
                href="/sign-in"
                className="rounded-md px-3 py-1.5 font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                Masuk
              </Link>
              <Link
                href="/sign-up"
                className="rounded-md bg-primary px-4 py-1.5 font-medium text-primary-foreground transition-opacity hover:opacity-90"
              >
                Daftar
              </Link>
            </>
          )}
        </nav>
      </header>

      <main
        id="main-content"
        className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 pb-8 sm:px-8 sm:pb-12"
      >
        <LandingComposer signedIn={signedIn} firstName={firstName} />
      </main>

      <footer className="border-t border-border/60">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4 text-xs text-muted-foreground sm:px-8">
          <span>© NgodingDenganAI</span>
          <nav className="flex items-center gap-4">
            {signedIn ? (
              <>
                <Link
                  href="/projects"
                  className="transition-colors hover:text-foreground"
                >
                  Dashboard Proyek
                </Link>
                <Link
                  href="/contoh"
                  className="transition-colors hover:text-foreground"
                >
                  Contoh hasil
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/sign-in"
                  className="transition-colors hover:text-foreground"
                >
                  Masuk
                </Link>
                <Link
                  href="/sign-up"
                  className="transition-colors hover:text-foreground"
                >
                  Daftar
                </Link>
                <Link
                  href="/projects"
                  className="transition-colors hover:text-foreground"
                >
                  Mulai Proyek
                </Link>
              </>
            )}
          </nav>
        </div>
      </footer>
    </div>
  );
}
