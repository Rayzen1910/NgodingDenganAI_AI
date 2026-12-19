"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Loader2,
  Monitor,
  Smartphone,
  Sparkles,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export type DesignViewport = "mobile" | "desktop";

export type DesignPage = {
  id: string;
  projectId: string;
  name: string;
  viewport: DesignViewport;
  htmlCode: string;
  version: number;
  changeSummary: string | null;
  isCurrent: boolean;
  createdAt: string;
};

const QUICK_PAGE_CHIPS = ["Landing Page", "Dashboard", "Login"];

function normalizeHtmlCode(raw: string): string {
  let html = raw.trim();
  html = html
    .replace(/^```(?:html)?\s*\r?\n?/i, "")
    .replace(/\r?\n?```\s*$/i, "")
    .trim();

  if (html.length >= 2 && html.startsWith('"') && html.endsWith('"')) {
    html = html.slice(1, -1);
  }

  if (html.includes("\\n") || html.includes('\\"')) {
    html = html
      .replace(/\\r\\n/g, "\n")
      .replace(/\\n/g, "\n")
      .replace(/\\t/g, "\t")
      .replace(/\\"/g, '"')
      .replace(/\\'/g, "'");
  }

  return html.trim();
}

function slugifyName(value: string) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "desain"
  );
}

export function DesignTab({ projectId }: { projectId: string }) {
  const [designs, setDesigns] = useState<DesignPage[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [pageName, setPageName] = useState("Landing Page");
  const [prompt, setPrompt] = useState("");
  const [viewport, setViewport] = useState<DesignViewport>("desktop");
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);

  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const fetchDesigns = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/designs`, {
        cache: "no-store",
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: DesignPage[];
        error?: { message?: string };
      };
      if (!res.ok) {
        throw new Error(json.error?.message || "Gagal memuat daftar desain.");
      }
      const list = json.data ?? [];
      setDesigns(list);
      if (list.length > 0) {
        const first = list.find((d) => d.isCurrent) ?? list[0];
        setSelectedName(first.name);
        setSelectedId(first.id);
        setPageName(first.name);
        setViewport(first.viewport);
      }
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Gagal memuat daftar desain.",
      );
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void fetchDesigns();
  }, [fetchDesigns]);

  const pageNames = useMemo(() => {
    const seen = new Set<string>();
    const names: string[] = [];
    for (const d of designs) {
      if (!seen.has(d.name)) {
        seen.add(d.name);
        names.push(d.name);
      }
    }
    return names;
  }, [designs]);

  const versionsForSelectedPage = useMemo(() => {
    if (!selectedName) return [];
    return designs
      .filter((d) => d.name === selectedName)
      .sort((a, b) => b.version - a.version);
  }, [designs, selectedName]);

  const active = useMemo(() => {
    if (selectedId) {
      const found = designs.find((d) => d.id === selectedId);
      if (found) return found;
    }
    return versionsForSelectedPage[0] ?? null;
  }, [designs, selectedId, versionsForSelectedPage]);

  function handleSelectPage(name: string) {
    setSelectedName(name);
    setPageName(name);
    setConfirmDeleteId(null);
    const pageVersions = designs
      .filter((d) => d.name === name)
      .sort((a, b) => b.version - a.version);
    const next = pageVersions.find((d) => d.isCurrent) ?? pageVersions[0];
    if (next) {
      setSelectedId(next.id);
      setViewport(next.viewport);
    }
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (generating) return;
    const trimmedName = pageName.trim();
    const trimmedPrompt = prompt.trim();
    if (!trimmedName || !trimmedPrompt) return;

    setGenerating(true);
    setGenerateError(null);
    setConfirmDeleteId(null);

    try {
      const reviseFromId =
        active && active.name.toLowerCase() === trimmedName.toLowerCase()
          ? active.id
          : undefined;

      const res = await fetch(`/api/projects/${projectId}/designs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          prompt: trimmedPrompt,
          viewport,
          reviseFromId,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: DesignPage;
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        throw new Error(json.error?.message || "Gagal membuat desain.");
      }

      const created = json.data;
      setDesigns((prev) => [
        created,
        ...prev.map((d) =>
          d.name === created.name ? { ...d, isCurrent: false } : d,
        ),
      ]);
      setSelectedName(created.name);
      setSelectedId(created.id);
      setPageName(created.name);
      setViewport(created.viewport);
      setPrompt("");
    } catch (err) {
      setGenerateError(
        err instanceof Error ? err.message : "Gagal membuat desain.",
      );
    } finally {
      setGenerating(false);
    }
  }

  const normalizedHtml = useMemo(
    () => (active ? normalizeHtmlCode(active.htmlCode) : ""),
    [active],
  );

  function handleDownload() {
    if (!active) return;
    const blob = new Blob([normalizedHtml], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slugifyName(active.name)}-v${active.version}.html`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleCopy() {
    if (!active) return;
    try {
      await navigator.clipboard.writeText(normalizedHtml);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  function handleDeleteActive() {
    if (!active) return;
    if (confirmDeleteId !== active.id) {
      setConfirmDeleteId(active.id);
      return;
    }
    const remaining = designs.filter((d) => d.id !== active.id);
    setDesigns(remaining);
    setConfirmDeleteId(null);

    const samePage = remaining
      .filter((d) => d.name === active.name)
      .sort((a, b) => b.version - a.version);
    if (samePage[0]) {
      setSelectedId(samePage[0].id);
    } else if (remaining[0]) {
      setSelectedName(remaining[0].name);
      setSelectedId(remaining[0].id);
      setPageName(remaining[0].name);
    } else {
      setSelectedName(null);
      setSelectedId(null);
    }
  }

  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => void handleGenerate(e)}
        className="space-y-3 rounded-xl border bg-card p-4 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_PAGE_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setPageName(chip)}
                className={cn(
                  "rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
                  pageName.trim().toLowerCase() === chip.toLowerCase()
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-muted/40 text-muted-foreground hover:bg-muted",
                )}
              >
                {chip}
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label="Viewport preview"
            className="inline-flex rounded-lg border bg-muted/40 p-0.5"
          >
            <button
              type="button"
              onClick={() => setViewport("mobile")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                viewport === "mobile"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Smartphone className="size-3.5" aria-hidden="true" />
              HP
            </button>
            <button
              type="button"
              onClick={() => setViewport("desktop")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                viewport === "desktop"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Monitor className="size-3.5" aria-hidden="true" />
              Desktop
            </button>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-[200px_minmax(0,1fr)]">
          <Input
            value={pageName}
            onChange={(e) => setPageName(e.target.value)}
            placeholder="Nama halaman (mis. Landing Page)"
            aria-label="Nama halaman"
            maxLength={120}
            required
          />
          <Textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={
              active
                ? `Deskripsikan desain baru atau revisi untuk ${pageName || "halaman ini"}...`
                : "Deskripsikan tampilan halaman yang ingin dibuat..."
            }
            aria-label="Prompt desain"
            rows={2}
            maxLength={4000}
            required
            className="min-h-[40px] resize-y"
          />
        </div>

        {generateError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive"
          >
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span>{generateError}</span>
          </div>
        )}

        <div className="flex justify-end">
          <Button
            type="submit"
            size="sm"
            disabled={generating || !pageName.trim() || !prompt.trim()}
          >
            {generating ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles aria-hidden="true" />
            )}
            {generating ? "Membuat Desain..." : "Generate Desain"}
          </Button>
        </div>
      </form>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border bg-card p-10 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          <span>Memuat desain...</span>
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          <span>{loadError}</span>
          <Button
            variant="outline"
            size="xs"
            onClick={() => void fetchDesigns()}
          >
            Coba lagi
          </Button>
        </div>
      ) : designs.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-card/50 p-10 text-center">
          <p className="text-sm font-medium text-foreground">
            Belum ada desain halaman
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Pilih nama halaman dan tulis prompt di atas untuk membuat prototipe HTML/CSS pertama.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {pageNames.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => handleSelectPage(name)}
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                    selectedName === name
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground",
                  )}
                >
                  {name}
                </button>
              ))}
            </div>

            {active && (
              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  aria-label="Pilih versi desain"
                  value={active.id}
                  onChange={(e) => {
                    setSelectedId(e.target.value);
                    setConfirmDeleteId(null);
                  }}
                  className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground"
                >
                  {versionsForSelectedPage.map((v) => (
                    <option key={v.id} value={v.id}>
                      v{v.version}
                      {v.changeSummary ? ` — ${v.changeSummary}` : ""}
                    </option>
                  ))}
                </select>

                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={handleDownload}
                >
                  <Download aria-hidden="true" />
                  Download .html
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => void handleCopy()}
                >
                  {copied ? (
                    <Check aria-hidden="true" />
                  ) : (
                    <Copy aria-hidden="true" />
                  )}
                  {copied ? "Tersalin!" : "Salin HTML"}
                </Button>

                <Button
                  type="button"
                  variant={confirmDeleteId === active.id ? "destructive" : "outline"}
                  size="xs"
                  onClick={handleDeleteActive}
                  onBlur={() => setConfirmDeleteId(null)}
                >
                  <Trash2 aria-hidden="true" />
                  {confirmDeleteId === active.id ? "Konfirmasi Hapus" : "Hapus"}
                </Button>
              </div>
            )}
          </div>

          {active?.changeSummary && (
            <p className="px-1 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">v{active.version}:</span>{" "}
              {active.changeSummary}
            </p>
          )}

          {active && (
            <div className="flex justify-center overflow-x-auto rounded-xl border bg-muted/30 p-3">
              <iframe
                title={`Preview ${active.name} v${active.version}`}
                srcDoc={normalizedHtml}
                sandbox="allow-scripts"
                className={cn(
                  "h-[620px] rounded-lg border bg-white shadow-sm transition-[width] duration-300 ease-in-out",
                  viewport === "mobile" ? "w-[390px] shrink-0" : "w-full",
                )}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
