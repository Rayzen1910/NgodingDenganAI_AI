"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Copy,
  Download,
  Loader2,
  Maximize2,
  Minus,
  Monitor,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Send,
  Smartphone,
  Sparkles,
  Square,
  Trash2,
  TriangleAlert,
  X,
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

const QUICK_SUGGESTIONS = [
  { label: "Add Halaman Login", name: "Halaman Login" },
  { label: "Add Dashboard Staff", name: "Dashboard Staff" },
  { label: "Add Halaman Detail", name: "Halaman Detail" },
  { label: "Add Cek Status", name: "Cek Status" },
] as const;

const ZOOM_STEPS = [0.4, 0.55, 0.7, 0.85, 1, 1.15, 1.3];

export function normalizeHtmlCode(raw: string): string {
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

const PREVIEW_RESET_STYLE = `<style>
*, *::before, *::after { box-sizing: border-box; }
html, body { overflow-x: hidden; max-width: 100%; }
::-webkit-scrollbar { width: 5px; height: 5px; }
::-webkit-scrollbar-track { background: transparent; }
::-webkit-scrollbar-thumb { background: rgba(148, 163, 184, 0.35); border-radius: 9999px; }
</style>`;

function buildPreviewSrcDoc(raw: string): string {
  const html = normalizeHtmlCode(raw);
  if (/<\/head>/i.test(html)) {
    return html.replace(/<\/head>/i, `${PREVIEW_RESET_STYLE}</head>`);
  }
  return `${PREVIEW_RESET_STYLE}${html}`;
}

function slugifyName(value: string) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "desain"
  );
}

type PlannedScreen = {
  name: string;
  prompt: string;
  viewport: DesignViewport;
};

export function DesignStudio({ projectId }: { projectId: string }) {
  const [projectTitle, setProjectTitle] = useState<string>("Design Studio");
  const [hasPrd, setHasPrd] = useState(false);
  const [designs, setDesigns] = useState<DesignPage[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [viewport, setViewport] = useState<DesignViewport>("desktop");
  const [zoom, setZoom] = useState<number>(0.7);
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [versionByName, setVersionByName] = useState<Record<string, string>>(
    {},
  );

  const [newPageName, setNewPageName] = useState("");
  const [prompt, setPrompt] = useState("");
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [pendingScreens, setPendingScreens] = useState<PlannedScreen[]>([]);
  const [batchProgress, setBatchProgress] = useState<{
    current: number;
    total: number;
    currentName: string;
  } | null>(null);

  const [exportOpen, setExportOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(true);

  const exportRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLElement>(null);
  const autoStartedRef = useRef(false);
  const stopRequestedRef = useRef(false);

  const fetchStudioData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [designsRes, projectRes] = await Promise.all([
        fetch(`/api/projects/${projectId}/designs`, { cache: "no-store" }),
        fetch(`/api/projects/${projectId}`, { cache: "no-store" }),
      ]);

      if (projectRes.ok) {
        const projectJson = (await projectRes.json().catch(() => ({}))) as {
          data?: { title?: string; prdMarkdown?: string | null };
        };
        if (projectJson.data?.title) {
          setProjectTitle(projectJson.data.title);
        }
        setHasPrd(Boolean(projectJson.data?.prdMarkdown?.trim()));
      }

      const designsJson = (await designsRes.json().catch(() => ({}))) as {
        data?: DesignPage[];
        error?: { message?: string };
      };
      if (!designsRes.ok) {
        throw new Error(
          designsJson.error?.message || "Gagal memuat daftar desain.",
        );
      }

      const list = designsJson.data ?? [];
      setDesigns(list);
      if (list.length > 0 && !selectedName) {
        const first = list.find((d) => d.isCurrent) ?? list[0];
        setSelectedName(first.name);
        setViewport(first.viewport);
      }
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Gagal memuat Design Studio.",
      );
    } finally {
      setLoading(false);
    }
  }, [projectId, selectedName]);

  useEffect(() => {
    void fetchStudioData();
  }, [fetchStudioData]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Group all versions by page name
  const groupedPages = useMemo(() => {
    const map = new Map<string, DesignPage[]>();
    for (const d of designs) {
      const arr = map.get(d.name) ?? [];
      arr.push(d);
      map.set(d.name, arr);
    }
    for (const [, arr] of map) {
      arr.sort((a, b) => b.version - a.version);
    }
    return map;
  }, [designs]);

  // Unique artboards: selected version or isCurrent or latest
  const artboards = useMemo(() => {
    const result: { page: DesignPage; versions: DesignPage[] }[] = [];
    for (const [name, versions] of groupedPages.entries()) {
      const chosenId = versionByName[name];
      const page =
        (chosenId ? versions.find((v) => v.id === chosenId) : undefined) ??
        versions.find((v) => v.isCurrent) ??
        versions[0];
      if (page) {
        result.push({ page, versions });
      }
    }
    return result;
  }, [groupedPages, versionByName]);

  const activeArtboard = useMemo(() => {
    if (!selectedName) return null;
    return artboards.find((a) => a.page.name === selectedName)?.page ?? null;
  }, [artboards, selectedName]);

  const handleZoomOut = () => {
    const idx = ZOOM_STEPS.findIndex((z) => z >= zoom);
    const prevIdx = idx > 0 ? idx - 1 : 0;
    setZoom(ZOOM_STEPS[prevIdx]);
  };

  const handleZoomIn = () => {
    const idx = ZOOM_STEPS.findIndex((z) => z > zoom);
    const nextIdx = idx === -1 ? ZOOM_STEPS.length - 1 : idx;
    setZoom(ZOOM_STEPS[nextIdx]);
  };

  const handleZoomFit = () => {
    const canvasH = canvasRef.current?.clientHeight ?? 0;
    if (canvasH > 0) {
      const availableH = Math.max(240, canvasH - 128 - 44);
      const fit = Math.min(1, Math.max(0.35, availableH / frameHeight));
      setZoom(Number(fit.toFixed(2)));
      return;
    }
    setZoom(viewport === "mobile" ? 0.7 : 0.7);
  };

  const runGenerateAllFromPrd = useCallback(async () => {
    if (generating || batchProgress) return;
    stopRequestedRef.current = false;
    setGenerating(true);
    setGenerateError(null);
    setStatusMessage("Merencanakan layar dari PRD...");

    try {
      const planRes = await fetch(`/api/projects/${projectId}/designs/plan`, {
        method: "POST",
      });
      const planJson = (await planRes.json().catch(() => ({}))) as {
        data?:
          | PlannedScreen[]
          | { screens?: Array<{ name: string; prompt: string; viewport?: DesignViewport }> };
        error?: { message?: string };
      };
      if (!planRes.ok) {
        throw new Error(
          planJson.error?.message || "Gagal merencanakan layar dari PRD.",
        );
      }

      const rawScreens = Array.isArray(planJson.data)
        ? planJson.data
        : (planJson.data?.screens ?? []);
      const screens: PlannedScreen[] = rawScreens
        .filter((s) => s?.name && s?.prompt)
        .map((s) => ({
          name: s.name.trim(),
          prompt: s.prompt.trim(),
          viewport: s.viewport === "mobile" || s.viewport === "desktop" ? s.viewport : viewport,
        }));

      if (screens.length === 0) {
        throw new Error("Tidak ada layar yang dihasilkan dari PRD.");
      }

      setPendingScreens(screens);
      let completedCount = 0;

      for (let i = 0; i < screens.length; i++) {
        if (stopRequestedRef.current) {
          setStatusMessage(
            `Dihentikan (${completedCount}/${screens.length} layar selesai).`,
          );
          break;
        }

        const screen = screens[i];
        setBatchProgress({
          current: i + 1,
          total: screens.length,
          currentName: screen.name,
        });
        setStatusMessage(
          `Membuat ${i + 1}/${screens.length}: ${screen.name}...`,
        );

        const res = await fetch(`/api/projects/${projectId}/designs`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: screen.name,
            viewport: screen.viewport,
            prompt: screen.prompt,
          }),
        });
        const json = (await res.json().catch(() => ({}))) as {
          data?: DesignPage;
          error?: { message?: string };
        };
        if (!res.ok || !json.data) {
          throw new Error(
            json.error?.message || `Gagal membuat layar "${screen.name}".`,
          );
        }

        const created = json.data;
        completedCount++;
        setDesigns((prev) => [
          created,
          ...prev.map((d) =>
            d.name === created.name ? { ...d, isCurrent: false } : d,
          ),
        ]);
        setPendingScreens((prev) =>
          prev.filter((p) => p.name !== screen.name),
        );
        setSelectedName((prev) => prev ?? created.name);
        setVersionByName((prev) => ({ ...prev, [created.name]: created.id }));
      }

      if (!stopRequestedRef.current) {
        setStatusMessage(`Selesai: ${completedCount} layar dari PRD siap.`);
      }
    } catch (err) {
      setGenerateError(
        err instanceof Error ? err.message : "Gagal membuat layar dari PRD.",
      );
      setStatusMessage(null);
    } finally {
      setPendingScreens([]);
      setBatchProgress(null);
      setGenerating(false);
    }
  }, [batchProgress, generating, projectId, viewport]);

  useEffect(() => {
    if (
      !loading &&
      !loadError &&
      designs.length === 0 &&
      hasPrd &&
      !autoStartedRef.current
    ) {
      autoStartedRef.current = true;
      void runGenerateAllFromPrd();
    }
  }, [designs.length, hasPrd, loadError, loading, runGenerateAllFromPrd]);

  const handleGenerate = async (overrideName?: string, overridePrompt?: string) => {
    const targetName = (
      overrideName ??
      (selectedName ? selectedName : newPageName.trim())
    ).trim();
    const targetPrompt = (overridePrompt ?? prompt).trim();

    if (!targetName) {
      setGenerateError("Masukkan nama layar baru atau pilih artboard.");
      return;
    }
    if (!targetPrompt) {
      setGenerateError("Tuliskan instruksi desain terlebih dahulu.");
      return;
    }

    setGenerating(true);
    setGenerateError(null);
    setStatusMessage(
      selectedName && !overrideName
        ? `Merevisi "${targetName}"...`
        : `Membuat layar "${targetName}"...`,
    );

    try {
      const res = await fetch(`/api/projects/${projectId}/designs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: targetName,
          viewport,
          prompt: targetPrompt,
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
      setVersionByName((prev) => ({ ...prev, [created.name]: created.id }));
      setPrompt("");
      setNewPageName("");
      setStatusMessage(
        `Berhasil: "${created.name}" v${created.version} siap.`,
      );
    } catch (err) {
      setGenerateError(
        err instanceof Error ? err.message : "Gagal membuat desain.",
      );
      setStatusMessage(null);
    } finally {
      setGenerating(false);
    }
  };

  const handleDelete = async (page: DesignPage) => {
    setDeletingId(page.id);
    setGenerateError(null);
    try {
      const res = await fetch(`/api/designs/${page.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as {
          error?: { message?: string };
        };
        throw new Error(json.error?.message || "Gagal menghapus desain.");
      }

      setDesigns((prev) => prev.filter((d) => d.id !== page.id));
      if (selectedName === page.name) {
        const remaining = designs.filter(
          (d) => d.id !== page.id && d.name === page.name,
        );
        if (remaining.length === 0) {
          setSelectedName(null);
        }
      }
      setStatusMessage(`"${page.name}" v${page.version} dihapus.`);
    } catch (err) {
      setGenerateError(
        err instanceof Error ? err.message : "Gagal menghapus desain.",
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleCopyHtml = async () => {
    if (!activeArtboard) return;
    await navigator.clipboard.writeText(normalizeHtmlCode(activeArtboard.htmlCode));
    setCopied(true);
    setExportOpen(false);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadHtml = () => {
    if (!activeArtboard) return;
    const html = normalizeHtmlCode(activeArtboard.htmlCode);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slugifyName(activeArtboard.name)}-v${activeArtboard.version}.html`;
    a.click();
    URL.revokeObjectURL(url);
    setExportOpen(false);
  };

  const frameWidth = viewport === "mobile" ? 390 : 1200;
  const frameHeight = viewport === "mobile" ? 844 : 780;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0b0d12] text-zinc-100 select-none">
      {/* Top Bar */}
      <header className="flex h-13 shrink-0 items-center justify-between border-b border-white/10 bg-[#11131a]/95 px-4 backdrop-blur-md">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href={`/projects/${projectId}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-white/10 hover:text-white"
          >
            <ArrowLeft className="size-3.5" />
            <span>Kembali</span>
          </Link>
          <div className="h-4 w-px bg-white/10" />
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="size-4 shrink-0 text-blue-400" />
            <h1 className="truncate text-sm font-semibold text-white">
              {projectTitle}
            </h1>
            <span className="hidden rounded-full bg-blue-500/15 px-2 py-0.5 text-[10px] font-medium text-blue-300 sm:inline-block">
              Design Studio
            </span>
          </div>
        </div>

        {/* Center: Viewport & Zoom */}
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-lg border border-white/10 bg-white/5 p-0.5">
            <button
              type="button"
              onClick={() => setViewport("mobile")}
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition",
                viewport === "mobile"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-zinc-400 hover:text-white",
              )}
            >
              <Smartphone className="size-3.5" />
              <span>HP</span>
            </button>
            <button
              type="button"
              onClick={() => setViewport("desktop")}
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition",
                viewport === "desktop"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-zinc-400 hover:text-white",
              )}
            >
              <Monitor className="size-3.5" />
              <span>Desktop</span>
            </button>
          </div>

          <div className="hidden items-center rounded-lg border border-white/10 bg-white/5 p-0.5 sm:flex">
            <button
              type="button"
              onClick={handleZoomOut}
              title="Zoom Out"
              className="rounded-md p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
            >
              <Minus className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="min-w-12 px-1.5 text-center text-xs font-medium text-zinc-200 hover:text-white"
              title="Reset 100%"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={handleZoomIn}
              title="Zoom In"
              className="rounded-md p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
            >
              <Plus className="size-3.5" />
            </button>
            <div className="mx-0.5 h-3.5 w-px bg-white/10" />
            <button
              type="button"
              onClick={handleZoomFit}
              title="Fit"
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-zinc-400 transition hover:bg-white/10 hover:text-white"
            >
              <Maximize2 className="size-3" />
              <span>Fit</span>
            </button>
          </div>
        </div>

        {/* Right: Export */}
        <div className="relative" ref={exportRef}>
          <Button
            type="button"
            size="sm"
            disabled={!activeArtboard}
            onClick={() => setExportOpen((v) => !v)}
            className="h-8 gap-1.5 bg-blue-600 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-40"
          >
            {copied ? (
              <>
                <Check className="size-3.5" />
                <span>Tersalin</span>
              </>
            ) : (
              <>
                <Download className="size-3.5" />
                <span>Export</span>
                <ChevronDown className="size-3 opacity-80" />
              </>
            )}
          </Button>

          {exportOpen && activeArtboard && (
            <div className="absolute right-0 mt-1.5 w-48 rounded-xl border border-white/10 bg-[#161922] p-1 shadow-2xl">
              <button
                type="button"
                onClick={handleDownloadHtml}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-zinc-200 transition hover:bg-white/10"
              >
                <Download className="size-3.5 text-blue-400" />
                <span>Download .html</span>
              </button>
              <button
                type="button"
                onClick={handleCopyHtml}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-zinc-200 transition hover:bg-white/10"
              >
                <Copy className="size-3.5 text-emerald-400" />
                <span>Copy HTML</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Canvas + Floating Left Chat */}
      <div className="relative flex-1 overflow-hidden">
        {/* Dot-grid Canvas */}
        <main
          ref={canvasRef}
          className={cn(
            "h-full w-full overflow-auto pt-8 pr-16 pb-24 transition-[padding] duration-200",
            chatOpen ? "pl-[368px]" : "pl-16",
          )}
          style={{
            backgroundColor: "#0b0d12",
            backgroundImage:
              "radial-gradient(rgba(255,255,255,0.12) 1px, transparent 1px)",
            backgroundSize: "20px 20px",
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedName(null);
            }
          }}
        >
          {loading ? (
            <div className="flex h-full items-center justify-center">
              <div className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#12151e]/90 px-4 py-3 text-sm text-zinc-300">
                <Loader2 className="size-4 animate-spin text-blue-400" />
                <span>Memuat kanvas desain...</span>
              </div>
            </div>
          ) : loadError ? (
            <div className="flex h-full items-center justify-center">
              <div className="flex max-w-md flex-col items-center gap-3 rounded-2xl border border-red-500/30 bg-red-950/30 p-6 text-center">
                <TriangleAlert className="size-6 text-red-400" />
                <p className="text-sm text-red-200">{loadError}</p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void fetchStudioData()}
                  className="border-white/15 bg-white/5 text-zinc-200 hover:bg-white/10"
                >
                  Coba Lagi
                </Button>
              </div>
            </div>
          ) : artboards.length === 0 && pendingScreens.length === 0 ? (
            <div className="flex h-full items-center justify-center">
              <div className="max-w-md rounded-2xl border border-dashed border-white/15 bg-[#12151e]/70 p-8 text-center backdrop-blur">
                <Sparkles className="mx-auto mb-3 size-8 text-blue-400" />
                <h2 className="text-base font-semibold text-white">
                  Kanvas Masih Kosong
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                  Pilih salah satu chip cepat di panel kiri atau tulis instruksi
                  untuk membuat layar pertama Anda.
                </p>
                {hasPrd && (
                  <Button
                    type="button"
                    size="sm"
                    disabled={generating}
                    onClick={() => void runGenerateAllFromPrd()}
                    className="mt-4 gap-1.5 bg-blue-600 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-40"
                  >
                    <Sparkles className="size-3.5" />
                    <span>Generate Semua dari PRD</span>
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex min-w-max flex-nowrap items-start gap-12">
              {artboards.map(({ page, versions }) => {
                const isSelected = selectedName === page.name;
                const scaledW = Math.round(frameWidth * zoom);
                const scaledH = Math.round(frameHeight * zoom);

                return (
                  <div
                    key={page.name}
                    onClick={() => setSelectedName(page.name)}
                    className={cn(
                      "group flex flex-col rounded-2xl border bg-[#12151e] transition-all",
                      isSelected
                        ? "border-blue-500 ring-2 ring-blue-500/30 shadow-2xl shadow-blue-950/40"
                        : "border-white/10 hover:border-white/25",
                    )}
                  >
                    {/* Artboard Header */}
                    <div className="flex items-center justify-between gap-3 border-b border-white/10 px-3.5 py-2.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={cn(
                            "size-2 rounded-full",
                            isSelected ? "bg-blue-400" : "bg-zinc-500",
                          )}
                        />
                        <span className="truncate text-xs font-semibold text-zinc-100">
                          {page.name}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <select
                          aria-label={`Versi ${page.name}`}
                          value={page.id}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) =>
                            setVersionByName((prev) => ({
                              ...prev,
                              [page.name]: e.target.value,
                            }))
                          }
                          className="rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-[11px] font-medium text-zinc-300 outline-none hover:bg-white/10"
                        >
                          {versions.map((v) => (
                            <option
                              key={v.id}
                              value={v.id}
                              className="bg-[#161922] text-zinc-100"
                            >
                              v{v.version}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          title={`Hapus ${page.name} v${page.version}`}
                          disabled={deletingId === page.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleDelete(page);
                          }}
                          className="rounded-md p-1 text-zinc-400 transition hover:bg-red-500/15 hover:text-red-400 disabled:opacity-40"
                        >
                          {deletingId === page.id ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="size-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Scaled Iframe Container */}
                    <div
                      className={cn(
                        "relative overflow-hidden rounded-b-2xl",
                        viewport === "mobile" ? "bg-[#0d1017] p-2.5" : "bg-white",
                      )}
                    >
                      <div
                        className={cn(
                          "relative overflow-hidden bg-white",
                          viewport === "mobile" &&
                            "rounded-[22px] border border-white/15 shadow-inner",
                        )}
                        style={{ width: scaledW, height: scaledH }}
                      >
                        <iframe
                          title={`${page.name} v${page.version}`}
                          srcDoc={buildPreviewSrcDoc(page.htmlCode)}
                          sandbox="allow-scripts"
                          style={{
                            width: frameWidth,
                            height: frameHeight,
                            transform: `scale(${zoom})`,
                            transformOrigin: "top left",
                          }}
                          className="border-0 bg-white"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
              {pendingScreens.map((screen) => {
                const scaledW = Math.round(frameWidth * zoom);
                const scaledH = Math.round(frameHeight * zoom);
                const isCurrent = batchProgress?.currentName === screen.name;

                return (
                  <div
                    key={`pending-${screen.name}`}
                    className={cn(
                      "flex flex-col rounded-2xl border bg-[#12151e]",
                      isCurrent
                        ? "border-blue-500/60 ring-2 ring-blue-500/20"
                        : "border-white/10 opacity-75",
                    )}
                  >
                    <div className="flex items-center justify-between gap-3 border-b border-white/10 px-3.5 py-2.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <Loader2
                          className={cn(
                            "size-3 shrink-0 animate-spin",
                            isCurrent ? "text-blue-400" : "text-zinc-500",
                          )}
                        />
                        <span className="truncate text-xs font-semibold text-zinc-300">
                          {screen.name}
                        </span>
                      </div>
                      <span className="text-[10px] font-medium text-zinc-500">
                        {isCurrent ? "Generating..." : "Antrean"}
                      </span>
                    </div>
                    <div
                      className={cn(
                        "relative overflow-hidden rounded-b-2xl",
                        viewport === "mobile" ? "bg-[#0d1017] p-2.5" : "bg-[#161922]",
                      )}
                    >
                      <div
                        className={cn(
                          "flex flex-col items-center justify-center gap-3 bg-[#161922] animate-pulse",
                          viewport === "mobile" &&
                            "rounded-[22px] border border-white/10",
                        )}
                        style={{ width: scaledW, height: scaledH }}
                      >
                        <Sparkles className="size-6 text-blue-400/50" />
                        <span className="text-xs text-zinc-500">
                          {isCurrent ? `Membuat ${screen.name}...` : "Menunggu giliran"}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>

        {/* Floating Left Chat Panel */}
        {!chatOpen ? (
          <button
            type="button"
            onClick={() => setChatOpen(true)}
            title="Buka panel chat"
            className="absolute top-4 left-4 z-20 inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-[#12151e]/90 px-3 py-2 text-xs font-medium text-zinc-200 shadow-xl backdrop-blur-xl transition hover:bg-[#1a1e2b] hover:text-white"
          >
            <PanelLeftOpen className="size-4 text-blue-400" />
            <span className="hidden sm:inline">Chat</span>
          </button>
        ) : (
          <aside className="absolute top-4 bottom-4 left-4 z-20 flex w-[320px] flex-col rounded-2xl border border-white/12 bg-[#12151e]/85 p-4 shadow-2xl backdrop-blur-xl">
            {/* Status / Target Header */}
            <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                  {selectedName ? "Target Revisi" : "Mode Layar Baru"}
                </p>
                <p className="truncate text-sm font-semibold text-white">
                  {selectedName ?? "Buat Layar Baru"}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {selectedName && (
                  <button
                    type="button"
                    onClick={() => setSelectedName(null)}
                    title="Buat layar baru"
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-zinc-300 transition hover:bg-white/10 hover:text-white"
                  >
                    <X className="size-3" />
                    <span>Baru</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setChatOpen(false)}
                  title="Tutup panel chat"
                  className="rounded-lg border border-white/10 bg-white/5 p-1 text-zinc-300 transition hover:bg-white/10 hover:text-white"
                >
                  <PanelLeftClose className="size-3.5" />
                </button>
              </div>
            </div>

          {/* Status & Quick Chips */}
          <div className="flex-1 space-y-3 overflow-y-auto pr-1">
            {batchProgress ? (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs text-blue-200">
                <span className="truncate">
                  Membuat {batchProgress.current}/{batchProgress.total}:{" "}
                  {batchProgress.currentName}...
                </span>
                <button
                  type="button"
                  onClick={() => {
                    stopRequestedRef.current = true;
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-red-400/30 bg-red-500/15 px-2 py-0.5 text-[11px] font-medium text-red-200 transition hover:bg-red-500/25"
                >
                  <Square className="size-2.5 fill-current" />
                  <span>Stop</span>
                </button>
              </div>
            ) : (
              statusMessage && (
                <div className="rounded-xl border border-blue-500/25 bg-blue-500/10 px-3 py-2 text-xs text-blue-200">
                  {statusMessage}
                </div>
              )
            )}
            {generateError && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                {generateError}
              </div>
            )}

            {hasPrd && (
              <Button
                type="button"
                size="sm"
                disabled={generating}
                onClick={() => void runGenerateAllFromPrd()}
                className="w-full gap-1.5 border border-blue-500/30 bg-blue-600/20 text-xs font-medium text-blue-200 hover:bg-blue-600/30 disabled:opacity-40"
              >
                <Sparkles className="size-3.5 text-blue-400" />
                <span>Generate Semua dari PRD</span>
              </Button>
            )}

            <div>
              <p className="mb-2 text-[11px] font-medium text-zinc-400">
                Tambah Cepat
              </p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_SUGGESTIONS.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    disabled={generating}
                    onClick={() =>
                      void handleGenerate(
                        chip.name,
                        `Buatkan ${chip.name} modern dan responsif untuk ${projectTitle}`,
                      )
                    }
                    className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-zinc-200 transition hover:border-blue-400/50 hover:bg-blue-500/15 hover:text-white disabled:opacity-40"
                  >
                    + {chip.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Bottom Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleGenerate();
            }}
            className="mt-3 space-y-2 border-t border-white/10 pt-3"
          >
            {!selectedName && (
              <Input
                value={newPageName}
                onChange={(e) => setNewPageName(e.target.value)}
                placeholder="Nama layar baru (mis. Checkout)"
                className="h-8 border-white/10 bg-white/5 text-xs text-white placeholder:text-zinc-500"
              />
            )}
            <div className="relative">
              <Textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={3}
                placeholder="Mau buat layar baru atau ubah layar terpilih?"
                className="resize-none border-white/10 bg-white/5 pr-10 text-xs text-white placeholder:text-zinc-500"
              />
              <Button
                type="submit"
                size="icon"
                disabled={generating}
                className="absolute right-2 bottom-2 size-7 rounded-lg bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-40"
              >
                {generating ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Send className="size-3.5" />
                )}
              </Button>
            </div>
            </form>
          </aside>
        )}
      </div>
    </div>
  );
}
