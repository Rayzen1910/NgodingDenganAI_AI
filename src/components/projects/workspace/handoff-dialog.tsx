"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ClipboardCheck, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function HandoffDialog({
  open,
  onOpenChange,
  prompt,
  incompleteCount,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  prompt: string;
  incompleteCount: number;
}) {
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  function handleOpenChange(next: boolean) {
    if (!next) {
      setStatus("idle");
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    }
    onOpenChange(next);
  }

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt);
      setStatus("copied");
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setStatus("idle"), 2500);
    } catch {
      setStatus("error");
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardCheck className="size-5 text-primary" aria-hidden="true" />
            Mulai Implementasi
          </DialogTitle>
          <DialogDescription>
            Prompt handoff berbahasa Inggris ini dirangkai otomatis dari PRD
            aktif, tech stack, dan {incompleteCount} task yang belum selesai.
            Salin lalu tempel ke OpenCode, Antigravity, Cursor, atau AI coding
            agent pilihanmu.
          </DialogDescription>
        </DialogHeader>

        <pre
          tabIndex={0}
          className="max-h-[52dvh] overflow-auto rounded-lg border bg-muted/50 p-4 font-mono text-xs leading-6 break-words whitespace-pre-wrap text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
          aria-label="Prompt handoff"
        >
          {prompt}
        </pre>

        <DialogFooter className="items-center sm:justify-between">
          <span
            role="status"
            className="text-xs text-muted-foreground sm:mr-auto"
          >
            {status === "copied"
              ? "Prompt tersalin ke clipboard."
              : status === "error"
                ? "Clipboard tidak tersedia. Pilih teks di atas lalu salin manual."
                : `Sekitar ${prompt.length.toLocaleString("id-ID")} karakter`}
          </span>
          <Button
            type="button"
            onClick={() => void copyPrompt()}
            variant={status === "copied" ? "secondary" : "default"}
          >
            {status === "copied" ? (
              <Check aria-hidden="true" />
            ) : (
              <Copy aria-hidden="true" />
            )}
            {status === "copied" ? "Tersalin!" : "Copy Prompt"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
