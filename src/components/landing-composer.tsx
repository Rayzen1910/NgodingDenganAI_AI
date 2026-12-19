"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUp,
  CalendarDays,
  FolderKanban,
  History,
  Loader2,
  MessageSquare,
  Package,
  Palette,
  Shirt,
  Sparkles,
  Stethoscope,
  Wallet,
} from "lucide-react";
import { cn } from "@/lib/utils";

type Mode = "chat" | "design";

const SAMPLE_PROMPT =
  "Buatkan aplikasi manajemen tugas tim dengan papan Kanban, prioritas, tenggat waktu, dan ringkasan progres harian.";

const STARTER_IDEAS = [
  {
    title: "Aplikasi Kasir Laundry",
    description: "Catat pesanan kiloan, status cuci, dan struk pelanggan.",
    prompt:
      "Buatkan aplikasi kasir laundry untuk mencatat pesanan kiloan/satuan, status pengerjaan (antre, cuci, setrika, selesai), estimasi ambil, dan cetak struk.",
    icon: Shirt,
  },
  {
    title: "Tracker Keuangan",
    description: "Pantau pemasukan, pengeluaran, dan budget bulanan.",
    prompt:
      "Buatkan aplikasi tracker keuangan pribadi dengan pencatatan pemasukan dan pengeluaran, kategori transaksi, batas anggaran bulanan, dan ringkasan arus kas.",
    icon: Wallet,
  },
  {
    title: "Jadwal Kelas & Piket",
    description: "Atur mata pelajaran, tugas, dan giliran piket harian.",
    prompt:
      "Buatkan aplikasi jadwal kelas dan piket untuk sekolah atau kampus, lengkap dengan jadwal harian, daftar tugas kelas, dan pengingat giliran piket.",
    icon: CalendarDays,
  },
  {
    title: "Inventaris Toko",
    description: "Kelola stok barang, harga modal, dan notifikasi menipis.",
    prompt:
      "Buatkan aplikasi inventaris toko untuk mengelola data produk, stok masuk/keluar, harga modal dan jual, serta peringatan saat stok barang menipis.",
    icon: Package,
  },
  {
    title: "Booking Klinik",
    description: "Antrean pasien, jadwal dokter, dan riwayat kunjungan.",
    prompt:
      "Buatkan aplikasi booking klinik untuk pendaftaran pasien online, pemilihan jadwal dokter, nomor antrean real-time, dan catatan riwayat kunjungan.",
    icon: Stethoscope,
  },
] as const;

interface LandingComposerProps {
  signedIn: boolean;
  firstName: string | null;
}

const DRAFT_PROMPT_KEY = "ndai_draft_prompt";
const DRAFT_MODE_KEY = "ndai_draft_mode";

const MODE_COPY: Record<Mode, { placeholder: string; helper: string }> = {
  chat: {
    placeholder:
      "Ceritakan ide aplikasimu untuk jadi PRD, Roadmap, dan Tasks...",
    helper: "Mode Chat menghasilkan PRD, Roadmap, dan Tasks.",
  },
  design: {
    placeholder:
      "Deskripsikan tampilan atau halaman UI yang ingin kamu buat...",
    helper: "Mode Desain menghasilkan konsep dan struktur halaman UI.",
  },
};

export function LandingComposer({ signedIn, firstName }: LandingComposerProps) {
  const router = useRouter();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [mode, setMode] = useState<Mode>("chat");
  const [prompt, setPrompt] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trimmed = prompt.trim();
  const isDisabled = !trimmed || isSubmitting;
  const modeCopy = MODE_COPY[mode];
  const dashboardHref = signedIn ? "/projects" : "/sign-in";

  function handleSelectIdea(ideaPrompt: string) {
    setPrompt(ideaPrompt);
    setError(null);
    textareaRef.current?.focus();
  }

  async function handleSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    if (!trimmed || isSubmitting) return;

    if (!signedIn) {
      try {
        sessionStorage.setItem(DRAFT_PROMPT_KEY, trimmed);
        sessionStorage.setItem(DRAFT_MODE_KEY, mode);
      } catch {
        // Ignore storage errors (e.g. restricted browsing context).
      }
      router.push("/sign-up");
      return;
    }

    setError(null);
    setIsSubmitting(true);

    const title = trimmed.length > 50 ? `${trimmed.slice(0, 50).trim()}...` : trimmed;

    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, rawIdea: trimmed }),
      });

      if (!res.ok) {
        setError("Gagal membuat proyek. Coba lagi sebentar.");
        setIsSubmitting(false);
        return;
      }

      const payload = (await res.json()) as { data?: { id?: string } };
      const id = payload.data?.id;

      if (!id) {
        setError("Gagal membuat proyek. Coba lagi sebentar.");
        setIsSubmitting(false);
        return;
      }

      router.push(
        `/projects/${id}?mode=${mode}&prompt=${encodeURIComponent(trimmed)}`,
      );
    } catch {
      setError("Koneksi bermasalah. Gagal membuat proyek.");
      setIsSubmitting(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey || !e.shiftKey)) {
      e.preventDefault();
      handleSubmit();
    }
  }

  return (
    <div className="flex flex-1 flex-col justify-between gap-12 py-8 sm:gap-16 sm:py-12">
      <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center">
        <div className="mb-6 flex flex-col items-center gap-2 text-center sm:mb-8">
          <div className="flex items-center justify-center gap-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border bg-card text-foreground shadow-xs">
              <Sparkles className="size-4" aria-hidden="true" />
            </span>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-4xl">
              {signedIn && firstName
                ? `Mau bikin apa, ${firstName}?`
                : "Mau bikin apa hari ini?"}
            </h1>
          </div>
          <p className="max-w-xl text-sm text-muted-foreground sm:text-base">
            Ubah satu ide singkat jadi PRD, Roadmap, Tasks, dan Desain UI.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="w-full">
          <div className="flex items-end justify-between gap-2 px-1">
            <div
              role="tablist"
              aria-label="Mode ruang kerja"
              className="flex items-center gap-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "chat"}
                onClick={() => setMode("chat")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-t-lg border border-b-0 px-3.5 py-2 text-xs font-medium transition-colors sm:text-sm",
                  mode === "chat"
                    ? "relative z-10 -mb-px border-border bg-card text-foreground"
                    : "border-transparent bg-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                <MessageSquare className="size-3.5" aria-hidden="true" />
                Chat
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "design"}
                onClick={() => setMode("design")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-t-lg border border-b-0 px-3.5 py-2 text-xs font-medium transition-colors sm:text-sm",
                  mode === "design"
                    ? "relative z-10 -mb-px border-border bg-card text-foreground"
                    : "border-transparent bg-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                <Palette className="size-3.5" aria-hidden="true" />
                Desain
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleSelectIdea(SAMPLE_PROMPT)}
              className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border bg-muted/60 px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <Sparkles className="size-3" aria-hidden="true" />
              Contoh ide
            </button>
          </div>

          <div className="rounded-xl rounded-tl-none border border-border bg-card p-3 shadow-xs transition-colors focus-within:border-ring sm:p-4">
            <label htmlFor="landing-prompt" className="sr-only">
              Ceritakan ide aplikasimu
            </label>
            <textarea
              ref={textareaRef}
              id="landing-prompt"
              value={prompt}
              onChange={(e) => {
                setPrompt(e.target.value);
                if (error) setError(null);
              }}
              onKeyDown={handleKeyDown}
              rows={4}
              placeholder={modeCopy.placeholder}
              className="w-full resize-none bg-transparent text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none sm:text-base"
            />
            <div className="mt-2 flex items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">
                {modeCopy.helper}{" "}
                <span className="hidden sm:inline">
                  Tekan Ctrl/Cmd+Enter untuk kirim.
                </span>
              </p>
              <button
                type="submit"
                disabled={isDisabled}
                aria-label="Kirim prompt"
                aria-busy={isSubmitting}
                className={cn(
                  "inline-flex size-9 shrink-0 items-center justify-center rounded-full transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  isDisabled
                    ? "cursor-not-allowed bg-muted text-muted-foreground"
                    : "bg-primary text-primary-foreground hover:opacity-90",
                )}
              >
                {isSubmitting ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ArrowUp className="size-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
          {error && (
            <p
              role="alert"
              className="mt-2 px-1 text-xs text-destructive sm:text-sm"
            >
              {error}
            </p>
          )}
        </form>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-muted-foreground sm:text-sm">
          <Link
            href={dashboardHref}
            className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
          >
            <FolderKanban className="size-3.5" aria-hidden="true" />
            Buka dashboard proyek
            {!signedIn && (
              <span className="text-[11px] opacity-75">(perlu masuk)</span>
            )}
          </Link>
          <span aria-hidden="true" className="text-border">
            •
          </span>
          <Link
            href={dashboardHref}
            className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
          >
            <History className="size-3.5" aria-hidden="true" />
            Lihat riwayat
            {!signedIn && (
              <span className="text-[11px] opacity-75">(perlu masuk)</span>
            )}
          </Link>
        </div>
      </section>

      <section
        aria-labelledby="starter-ideas-heading"
        className="mx-auto w-full max-w-6xl space-y-4"
      >
        <div className="flex flex-col items-center justify-center gap-1.5 text-center sm:flex-row sm:gap-3">
          <h2
            id="starter-ideas-heading"
            className="text-sm font-medium text-foreground sm:text-base"
          >
            Mulai dari ide yang sudah jadi
          </h2>
          <Link
            href={dashboardHref}
            className="text-xs font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline sm:text-sm"
          >
            Lihat semua
            {!signedIn && (
              <span className="ml-1 font-normal opacity-75">(perlu masuk)</span>
            )}
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {STARTER_IDEAS.map((idea) => {
            const Icon = idea.icon;
            return (
              <button
                key={idea.title}
                type="button"
                onClick={() => handleSelectIdea(idea.prompt)}
                className="group flex flex-col items-start gap-2 rounded-lg border bg-card p-4 text-left text-card-foreground transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span className="flex size-8 items-center justify-center rounded-md border bg-muted/50 text-foreground transition-colors group-hover:bg-background">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <div className="space-y-1">
                  <h3 className="text-sm font-medium leading-snug text-foreground">
                    {idea.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {idea.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
