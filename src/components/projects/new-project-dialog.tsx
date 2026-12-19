"use client";

import { useState } from "react";
import { Loader2, Plus, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createProject, errorMessage } from "@/lib/projects-api";
import type { ProjectSummary } from "@/lib/project-types";
import { cn } from "@/lib/utils";

const TECH_PRESETS = [
  "Next.js",
  "React",
  "TypeScript",
  "Tailwind CSS",
  "Drizzle ORM",
  "PostgreSQL",
  "Better Auth",
  "OpenRouter",
  "Zod",
  "shadcn/ui",
];

export function NewProjectDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (project: ProjectSummary) => void;
}) {
  const [title, setTitle] = useState("");
  const [rawIdea, setRawIdea] = useState("");
  const [techStack, setTechStack] = useState<string[]>([]);
  const [customTech, setCustomTech] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const aiAutoStack = techStack.length === 0;

  function reset() {
    setTitle("");
    setRawIdea("");
    setTechStack([]);
    setCustomTech("");
    setError(null);
  }

  function toggleTech(value: string) {
    setError(null);
    setTechStack((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value],
    );
  }

  function addCustomTech() {
    const value = customTech.trim();
    if (!value) return;
    if (value.length > 60) {
      setError("Nama tech stack maksimal 60 karakter.");
      return;
    }
    if (!techStack.includes(value)) {
      setTechStack((current) => [...current, value]);
    }
    setCustomTech("");
    setError(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const idea = rawIdea.trim();
    if (!idea) {
      setError("Ide aplikasi wajib diisi.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const pendingCustom = customTech.trim();
      const stack =
        pendingCustom && !techStack.includes(pendingCustom)
          ? [...techStack, pendingCustom]
          : techStack;
      const project = await createProject({
        title: title.trim() || undefined,
        rawIdea: idea,
        techStack: stack,
      });
      reset();
      onCreated(project);
    } catch (err) {
      setError(errorMessage(err, "Gagal membuat proyek. Coba lagi."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (submitting) return;
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Proyek Baru</DialogTitle>
          <DialogDescription>
            Tulis ide aplikasi mentahmu, lalu pilih tech stack yang ingin
            dipakai. AI akan membantu mengklarifikasi kebutuhan lewat Q&amp;A.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="grid gap-5">
          <div className="grid gap-2">
            <Label htmlFor="project-title">
              Judul proyek <span className="text-muted-foreground">(opsional)</span>
            </Label>
            <Input
              id="project-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Kosongkan agar judul dibuat otomatis"
              maxLength={160}
              disabled={submitting}
              autoComplete="off"
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="project-idea">
              Ide aplikasi mentah <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="project-idea"
              value={rawIdea}
              onChange={(event) => setRawIdea(event.target.value)}
              placeholder="Contoh: Aplikasi pencatat keuangan pribadi dengan anggaran bulanan, kategori pengeluaran, dan grafik sederhana."
              rows={5}
              maxLength={10000}
              required
              disabled={submitting}
              aria-invalid={Boolean(error) && !rawIdea.trim()}
            />
            <p className="text-xs text-muted-foreground">
              Jelaskan masalah dan gambaran solusinya. Semakin jelas, semakin
              baik pertanyaan klarifikasi dari AI.
            </p>
          </div>

          <div className="grid gap-2">
            <Label>Tech stack</Label>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Pilihan tech stack">
              <button
                type="button"
                onClick={() => {
                  setTechStack([]);
                  setError(null);
                }}
                aria-pressed={aiAutoStack}
                disabled={submitting}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-sm font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50",
                  aiAutoStack
                    ? "border-primary bg-primary text-primary-foreground shadow-xs"
                    : "border-dashed border-primary/50 bg-primary/5 text-primary hover:bg-primary/10",
                )}
              >
                ✨ Biar AI yang pilih
              </button>
              {TECH_PRESETS.map((tech) => {
                const selected = techStack.includes(tech);
                return (
                  <button
                    key={tech}
                    type="button"
                    onClick={() => toggleTech(tech)}
                    aria-pressed={selected}
                    disabled={submitting}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50",
                      selected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-foreground hover:bg-muted",
                    )}
                  >
                    {tech}
                    {selected && <X className="size-3.5" aria-hidden="true" />}
                  </button>
                );
              })}
              {techStack
                .filter((tech) => !TECH_PRESETS.includes(tech))
                .map((tech) => (
                  <button
                    key={tech}
                    type="button"
                    onClick={() => toggleTech(tech)}
                    aria-pressed="true"
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 rounded-full border border-primary bg-primary px-3 py-1 text-sm text-primary-foreground transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50"
                  >
                    {tech}
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                ))}
            </div>
            <div className="flex gap-2">
              <Input
                value={customTech}
                onChange={(event) => setCustomTech(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addCustomTech();
                  }
                }}
                placeholder="Tech stack lain (mis. Supabase)"
                maxLength={60}
                disabled={submitting}
                aria-label="Tambahkan tech stack lain"
              />
              <Button
                type="button"
                variant="outline"
                onClick={addCustomTech}
                disabled={submitting || !customTech.trim()}
              >
                <Plus aria-hidden="true" />
                Tambah
              </Button>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                reset();
                onOpenChange(false);
              }}
              disabled={submitting}
            >
              Batal
            </Button>
            <Button type="submit" disabled={submitting || !rawIdea.trim()}>
              {submitting ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Plus aria-hidden="true" />
              )}
              {submitting ? "Membuat proyek…" : "Buat Proyek"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
