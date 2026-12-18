"use client";

import { FileText, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Markdown } from "@/components/projects/workspace/markdown";
import { formatDateTime } from "@/components/projects/meta";
import type { PrdDocument } from "@/lib/project-types";

export function PrdTab({
  prdDocuments,
  selected,
  onSelectVersion,
  onGeneratePrd,
  generating,
}: {
  prdDocuments: PrdDocument[];
  selected: PrdDocument | null;
  onSelectVersion: (version: number) => void;
  onGeneratePrd: () => void;
  generating: boolean;
}) {
  if (!selected) {
    return (
      <div className="rounded-xl border border-dashed bg-card px-6 py-12 text-center">
        <div className="mx-auto flex size-11 items-center justify-center rounded-xl border bg-muted">
          <FileText className="size-5 text-muted-foreground" aria-hidden="true" />
        </div>
        <h3 className="mt-4 text-base font-semibold">PRD belum dibuat</h3>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
          Jawab pertanyaan klarifikasi di kolom kiri, lalu buat PRD 7 bagian.
          Setiap revisi lewat chat akan tersimpan sebagai versi baru.
        </p>
        <Button
          className="mt-5"
          size="sm"
          onClick={onGeneratePrd}
          disabled={generating}
        >
          {generating ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles aria-hidden="true" />
          )}
          {generating ? "Menyusun PRD…" : "Generate PRD"}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3">
        <div className="flex items-center gap-2">
          <Label htmlFor="prd-version" className="text-muted-foreground">
            Versi PRD
          </Label>
          <Select
            value={String(selected.version)}
            onValueChange={(value) => onSelectVersion(Number(value))}
          >
            <SelectTrigger id="prd-version" className="w-[150px] bg-background">
              <SelectValue placeholder="Pilih versi" />
            </SelectTrigger>
            <SelectContent>
              {prdDocuments.map((doc) => (
                <SelectItem key={doc.id} value={String(doc.version)}>
                  v{doc.version}
                  {doc.isCurrent ? " · Aktif" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <span className="text-xs text-muted-foreground">
          {prdDocuments.length} versi tersimpan · {formatDateTime(selected.createdAt)}
        </span>
      </div>

      {selected.changeSummary && (
        <div className="rounded-xl border border-sky-200/80 bg-sky-50/70 px-4 py-3 text-sm leading-6 text-sky-900 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-100">
          <span className="font-semibold">Ringkasan perubahan v{selected.version}: </span>
          {selected.changeSummary}
        </div>
      )}

      <article className="rounded-xl border bg-card px-4 py-5 shadow-sm sm:px-7 sm:py-6">
        <Markdown content={selected.markdown} />
      </article>
    </div>
  );
}
