import Link from "next/link";
import { getSession } from "@/lib/session";

const steps = [
  {
    number: "01",
    title: "1. Ceritakan Ide",
    description:
      "Jelaskan konsep aplikasi Anda dalam bahasa sehari-hari lewat sesi diskusi interaktif bersama AI.",
  },
  {
    number: "02",
    title: "2. PRD & Tasks",
    description:
      "Dapatkan dokumen PRD, roadmap bertahap, dan papan Kanban siap pakai secara otomatis.",
  },
  {
    number: "03",
    title: "3. Desain Studio",
    description:
      "Susun pratinjau antarmuka dan alur layar proyek Anda langsung di dalam ruang kerja.",
  },
];

const features = [
  {
    title: "Diskusi AI & Q&A",
    description:
      "Perdalam kebutuhan produk lewat tanya jawab terarah sebelum mulai menulis kode.",
  },
  {
    title: "PRD & Roadmap Otomatis",
    description:
      "Ubah ringkasan ide menjadi spesifikasi fitur, prioritas, dan tahapan rilis yang jelas.",
  },
  {
    title: "Kanban Tasks",
    description:
      "Kelola daftar pekerjaan dari ide hingga selesai dengan papan tugas yang terstruktur.",
  },
  {
    title: "Design Studio",
    description:
      "Rancang dan tinjau tampilan antarmuka proyek Anda dalam satu tempat yang rapi.",
  },
];

export default async function Home() {
  const session = await getSession();
  const signedIn = Boolean(session);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-6 py-5 sm:px-10">
        <Link
          href="/"
          className="text-base font-semibold tracking-tight text-foreground sm:text-lg"
        >
          NgodingDenganAI
        </Link>
        <nav className="flex items-center gap-3 text-sm">
          {signedIn ? (
            <Link
              href="/projects"
              className="rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              Buka Proyek
            </Link>
          ) : (
            <>
              <Link
                href="/sign-in"
                className="rounded-md px-3 py-2 font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                Masuk
              </Link>
              <Link
                href="/sign-up"
                className="rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground transition-opacity hover:opacity-90"
              >
                Daftar
              </Link>
            </>
          )}
        </nav>
      </header>

      <main
        id="main-content"
        className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-16 px-6 py-12 sm:px-10 sm:py-20"
      >
        <section className="max-w-3xl space-y-6">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-5xl">
            Ubah ide aplikasi jadi PRD, roadmap, tugas Kanban, dan desain UI
            dengan AI
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Rancang produk lebih cepat tanpa mulai dari halaman kosong.
            NgodingDenganAI membantu Anda menyusun spesifikasi, memecah tugas,
            hingga menyiapkan desain antarmuka dalam satu alur kerja.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href={signedIn ? "/projects" : "/sign-up"}
              className="rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              Mulai Sekarang
            </Link>
            <Link
              href="/sign-in"
              className="rounded-md border px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              Masuk
            </Link>
          </div>
        </section>

        <section className="space-y-6" aria-labelledby="workflow-heading">
          <h2
            id="workflow-heading"
            className="text-xl font-semibold tracking-tight text-foreground"
          >
            Alur Kerja 3 Langkah
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {steps.map((step) => (
              <div
                key={step.number}
                className="rounded-lg border bg-card p-5 text-card-foreground"
              >
                <span className="font-mono text-xs text-muted-foreground">
                  {step.number}
                </span>
                <h3 className="mt-2 font-medium text-foreground">
                  {step.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-6" aria-labelledby="features-heading">
          <h2
            id="features-heading"
            className="text-xl font-semibold tracking-tight text-foreground"
          >
            Fitur Utama
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => (
              <div
                key={feature.title}
                className="rounded-lg border bg-card p-5 text-card-foreground"
              >
                <h3 className="font-medium text-foreground">{feature.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-6xl items-center justify-between border-t px-6 py-6 text-sm text-muted-foreground sm:px-10">
        <span>NgodingDenganAI</span>
        <span>Rancang aplikasi lebih terstruktur</span>
      </footer>
    </div>
  );
}
