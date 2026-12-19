"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowUp,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Info,
  LayoutGrid,
  Loader2,
  Map,
  Palette,
  RefreshCw,
  Rocket,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Markdown } from "@/components/projects/workspace/markdown";
import { QnaCard } from "@/components/projects/workspace/qna-card";
import { PrdTab } from "@/components/projects/workspace/prd-tab";
import { RoadmapCanvas } from "@/components/roadmap-canvas";
import { TasksKanban } from "@/components/projects/workspace/tasks-kanban";
import { HandoffDialog } from "@/components/projects/workspace/handoff-dialog";
import {
  WorkspaceOverview,
  type WorkspaceOverviewTab,
} from "@/components/workspace-overview";
import {
  buildHandoffPrompt,
  slugify,
} from "@/components/projects/workspace/handoff";
import { AUTO_MODEL_ID } from "@/lib/ai-models";
import {
  ApiClientError,
  errorMessage,
  generateProjectTasks,
  getProject,
  isAiNotConfigured,
  sendChatMessage,
  updateTaskStatus,
} from "@/lib/projects-api";
import {
  asQuestionsPayload,
  type ChatRequest,
  type ProjectDetail,
  type ProjectTask,
  type TaskStatus,
} from "@/lib/project-types";
import { cn } from "@/lib/utils";

type WorkspaceTab = "ringkasan" | "prd" | "roadmap" | "tasks";
type MobilePane = "chat" | "artifacts";
const USER_COLLAPSE_LIMIT = 260;

export function ProjectWorkspace({
  projectId,
  initialPrompt = "",
}: {
  projectId: string;
  initialPrompt?: string;
}) {
  const router = useRouter();

  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>("ringkasan");
  const [mobilePane, setMobilePane] = useState<MobilePane>("chat");
  const [selectedVersion, setSelectedVersion] = useState<number | null>(null);
  const [expandedMessageIds, setExpandedMessageIds] = useState<Set<string>>(
    () => new Set(),
  );

  const [draft, setDraft] = useState("");
  const [aiMissing, setAiMissing] = useState(false);
  const [chatPending, setChatPending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);

  const [generatingTasks, setGeneratingTasks] = useState(false);
  const [taskNotice, setTaskNotice] = useState<string | null>(null);
  const [taskError, setTaskError] = useState<string | null>(null);
  const [pendingTaskIds, setPendingTaskIds] = useState<Set<string>>(new Set());

  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [handoffOpen, setHandoffOpen] = useState(false);

  const [designCount, setDesignCount] = useState(0);
  const [designsLoaded, setDesignsLoaded] = useState(false);
  const [generatingDesign, setGeneratingDesign] = useState(false);
  const [designError, setDesignError] = useState<string | null>(null);

  const scrollEndRef = useRef<HTMLDivElement>(null);
  const autoSentPromptRef = useRef(false);
  const autoDesignStartedRef = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setNotFound(false);
    try {
      const data = await getProject(projectId);
      setProject(data);
      const current =
        data.prdDocuments.find((doc) => doc.isCurrent) ??
        data.prdDocuments[0] ??
        null;
      setSelectedVersion(current ? current.version : null);
    } catch (err) {
      if (
        err instanceof ApiClientError &&
        (err.status === 404 || err.status === 400)
      ) {
        setNotFound(true);
      } else {
        setLoadError(errorMessage(err, "Gagal memuat proyek. Coba lagi."));
      }
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    let cancelled = false;
    getProject(projectId)
      .then((data) => {
        if (cancelled) return;
        setProject(data);
        const current =
          data.prdDocuments.find((doc) => doc.isCurrent) ??
          data.prdDocuments[0] ??
          null;
        setSelectedVersion(current ? current.version : null);
      })
      .catch((err) => {
        if (cancelled) return;
        if (
          err instanceof ApiClientError &&
          (err.status === 404 || err.status === 400)
        ) {
          setNotFound(true);
        } else {
          setLoadError(errorMessage(err, "Gagal memuat proyek. Coba lagi."));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    fetch(`/api/projects/${encodeURIComponent(projectId)}/designs`, {
      cache: "no-store",
      credentials: "same-origin",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { data?: unknown[] } | null) => {
        if (!cancelled && Array.isArray(json?.data)) {
          setDesignCount(json.data.length);
        }
      })
      .catch(() => {
        // Non-blocking: ignore initial design count fetch errors.
      })
      .finally(() => {
        if (!cancelled) setDesignsLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const refresh = useCallback(async () => {
    try {
      const data = await getProject(projectId);
      setProject(data);
      setSelectedVersion((prev) => {
        if (
          prev !== null &&
          data.prdDocuments.some((doc) => doc.version === prev)
        ) {
          return prev;
        }
        const current =
          data.prdDocuments.find((doc) => doc.isCurrent) ??
          data.prdDocuments[0] ??
          null;
        return current ? current.version : null;
      });
      setRefreshError(null);
    } catch (err) {
      setRefreshError(
        errorMessage(err, "Gagal memperbarui data proyek. Muat ulang halaman."),
      );
    }
  }, [projectId]);

  const runChat = useCallback(
    async (input: ChatRequest) => {
      if (chatPending) return false;
      setChatPending(true);
      setChatError(null);
      try {
        const result = await sendChatMessage(projectId, {
          ...input,
          model: input.model ?? AUTO_MODEL_ID,
        });
        if (result.prdDocument) {
          setSelectedVersion(result.prdDocument.version);
          setActiveTab("ringkasan");
          setMobilePane("artifacts");
          setTaskNotice(null);
        }
        await refresh();
        return true;
      } catch (err) {
        if (isAiNotConfigured(err)) {
          setAiMissing(true);
        } else {
          setChatError(errorMessage(err, "Pesan gagal dikirim. Coba lagi."));
        }
        return false;
      } finally {
        setChatPending(false);
      }
    },
    [chatPending, projectId, refresh],
  );

  // Auto-send ?prompt=... once on mount if present and messages are empty.
  useEffect(() => {
    const trimmed = initialPrompt.trim();
    if (!trimmed || autoSentPromptRef.current || loading || !project) return;
    autoSentPromptRef.current = true;
    router.replace(`/projects/${projectId}`, { scroll: false });
    if (project.messages.length === 0) {
      void runChat({ message: trimmed });
    }
  }, [initialPrompt, loading, project, projectId, router, runChat]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [project?.messages.length, chatPending]);

  async function handleSend(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || chatPending) return;
    const ok = await runChat({ message: text });
    if (ok) setDraft("");
  }

  async function handleCopyMessage(messageId: string, content: string) {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMessageId(messageId);
      setTimeout(() => {
        setCopiedMessageId((current) =>
          current === messageId ? null : current,
        );
      }, 1500);
    } catch {
      // ignore clipboard errors
    }
  }

  function handleToggleMessageExpand(messageId: string) {
    setExpandedMessageIds((current) => {
      const next = new Set(current);
      if (next.has(messageId)) {
        next.delete(messageId);
      } else {
        next.add(messageId);
      }
      return next;
    });
  }

  function handleOverviewSelectTab(tab: WorkspaceOverviewTab) {
    if (tab === "design") {
      router.push(`/projects/${projectId}/design`);
      return;
    }
    setActiveTab(tab);
  }

  const triggerAutoDesign = useCallback(
    async (projectTitle: string) => {
      if (generatingDesign) return;
      autoDesignStartedRef.current = true;
      setGeneratingDesign(true);
      setDesignError(null);
      try {
        const res = await fetch(
          `/api/projects/${encodeURIComponent(projectId)}/designs`,
          {
            method: "POST",
            cache: "no-store",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: "Landing Page",
              prompt: `Buat desain UI awal yang bersih dan modern untuk ${projectTitle || "aplikasi ini"} sesuai PRD dan daftar task.`,
              viewport: "desktop",
            }),
          },
        );
        if (!res.ok) {
          let message = `HTTP ${res.status}`;
          try {
            const payload = (await res.json()) as {
              error?: string | { message?: string };
              message?: string;
            };
            if (typeof payload?.error === "string" && payload.error.trim()) {
              message = payload.error.trim();
            } else if (
              typeof payload?.error === "object" &&
              payload.error?.message?.trim()
            ) {
              message = payload.error.message.trim();
            } else if (
              typeof payload?.message === "string" &&
              payload.message.trim()
            ) {
              message = payload.message.trim();
            }
          } catch {
            // Keep HTTP status fallback.
          }
          setDesignError(message);
          return;
        }
        try {
          const listRes = await fetch(
            `/api/projects/${encodeURIComponent(projectId)}/designs`,
            { cache: "no-store", credentials: "same-origin" },
          );
          if (listRes.ok) {
            const listJson = (await listRes.json()) as { data?: unknown[] };
            if (Array.isArray(listJson?.data)) {
              setDesignCount(listJson.data.length);
              return;
            }
          }
        } catch {
          // Fall back to optimistic increment below.
        }
        setDesignCount((prev) => Math.max(prev, 1));
      } catch (err) {
        setDesignError(
          errorMessage(err, "Gagal membuat desain awal. Coba lagi."),
        );
      } finally {
        setGeneratingDesign(false);
      }
    },
    [generatingDesign, projectId],
  );

  // One-shot auto-design for existing projects that already have PRD + tasks but 0 designs.
  useEffect(() => {
    if (loading || !project || !designsLoaded) return;
    if (autoDesignStartedRef.current) return;
    const hasPrdReady = project.prdDocuments.length > 0;
    if (
      hasPrdReady &&
      project.tasks.length > 0 &&
      designCount === 0 &&
      !generatingDesign &&
      !designError
    ) {
      autoDesignStartedRef.current = true;
      void triggerAutoDesign(project.title?.trim() || "Proyek Baru");
    }
  }, [
    loading,
    project,
    designsLoaded,
    designCount,
    generatingDesign,
    designError,
    triggerAutoDesign,
  ]);

  async function handleGenerateTasks() {
    if (generatingTasks) return;
    setGeneratingTasks(true);
    setTaskNotice(null);
    setTaskError(null);
    try {
      const result = await generateProjectTasks(projectId, AUTO_MODEL_ID);
      setProject((current) =>
        current
          ? {
              ...current,
              stage: result.project.stage,
              updatedAt: result.project.updatedAt,
              tasks: result.tasks,
            }
          : current,
      );
      setActiveTab("roadmap");
      setMobilePane("artifacts");
      setTaskNotice(
        `${result.tasks.length} task berhasil dibuat dan dikelompokkan per fase.`,
      );
      if (
        designCount === 0 &&
        !autoDesignStartedRef.current &&
        !generatingDesign
      ) {
        void triggerAutoDesign(project?.title?.trim() || "Proyek Baru");
      }
    } catch (err) {
      if (isAiNotConfigured(err)) {
        setAiMissing(true);
      } else {
        setTaskError(
          errorMessage(
            err,
            "Gagal generate tasks. Pastikan PRD aktif tersedia lalu coba lagi.",
          ),
        );
      }
    } finally {
      setGeneratingTasks(false);
    }
  }

  async function handleStatusChange(task: ProjectTask, status: TaskStatus) {
    if (pendingTaskIds.has(task.id) || task.status === status) return;
    const previousStatus = task.status;
    setTaskError(null);

    setPendingTaskIds((current) => new Set(current).add(task.id));
    setProject((current) =>
      current
        ? {
            ...current,
            tasks: current.tasks.map((item) =>
              item.id === task.id ? { ...item, status } : item,
            ),
          }
        : current,
    );

    try {
      const updated = await updateTaskStatus(task.id, status);
      setProject((current) =>
        current
          ? {
              ...current,
              tasks: current.tasks.map((item) =>
                item.id === updated.id ? updated : item,
              ),
            }
          : current,
      );
    } catch (err) {
      setProject((current) =>
        current
          ? {
              ...current,
              tasks: current.tasks.map((item) =>
                item.id === task.id ? { ...item, status: previousStatus } : item,
              ),
            }
          : current,
      );
      setTaskError(
        errorMessage(err, "Gagal mengubah status task. Perubahan dibatalkan."),
      );
    } finally {
      setPendingTaskIds((current) => {
        const next = new Set(current);
        next.delete(task.id);
        return next;
      });
    }
  }

  const handoffPrompt = useMemo(() => {
    if (!project) return "";
    const activePrd =
      project.prdDocuments.find((doc) => doc.isCurrent) ??
      project.prdDocuments[0];
    if (!activePrd) return "";
    return buildHandoffPrompt({
      title: project.title,
      techStack: project.techStack,
      prd: activePrd,
      tasks: project.tasks,
    });
  }, [project]);

  if (loading) {
    return (
      <div
        className="mx-auto flex max-w-3xl flex-col gap-4 py-10"
        aria-busy="true"
        aria-label="Memuat proyek"
      >
        <div className="h-7 w-48 animate-pulse rounded-md bg-muted" />
        <div className="h-24 w-full animate-pulse rounded-2xl bg-card" />
        <div className="h-16 w-2/3 animate-pulse rounded-2xl bg-card" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-dashed bg-card px-6 py-14 text-center">
        <h1 className="text-xl font-semibold">Proyek tidak ditemukan</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Proyek ini tidak ada atau bukan milik akunmu.
        </p>
        <Button asChild className="mt-6">
          <Link href="/projects">
            <ArrowLeft aria-hidden="true" />
            Kembali ke daftar proyek
          </Link>
        </Button>
      </div>
    );
  }

  if (loadError || !project) {
    return (
      <div
        role="alert"
        className="mx-auto max-w-lg rounded-2xl border border-destructive/30 bg-destructive/5 px-6 py-10 text-center"
      >
        <TriangleAlert
          className="mx-auto size-6 text-destructive"
          aria-hidden="true"
        />
        <h1 className="mt-3 text-lg font-semibold text-destructive">
          Proyek tidak dapat dimuat
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {loadError ?? "Terjadi kesalahan saat memuat proyek."}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void load()}>
            <RefreshCw aria-hidden="true" />
            Coba lagi
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/projects">
              <ArrowLeft aria-hidden="true" />
              Daftar proyek
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  const messages = project.messages;
  const prdDocuments = project.prdDocuments;
  const activePrd =
    prdDocuments.find((doc) => doc.isCurrent) ?? prdDocuments[0] ?? null;
  const selectedPrd =
    prdDocuments.find((doc) => doc.version === selectedVersion) ??
    activePrd ??
    null;
  const tasks = project.tasks;
  const incompleteCount = tasks.filter((task) => task.status !== "done").length;
  const hasPrd = prdDocuments.length > 0;

  let lastQuestionsIndex = -1;
  messages.forEach((message, index) => {
    if (message.role === "assistant" && asQuestionsPayload(message.qnaPayload)) {
      lastQuestionsIndex = index;
    }
  });

  function isQuestionsActive(index: number) {
    if (index !== lastQuestionsIndex) return false;
    for (let i = index + 1; i < messages.length; i += 1) {
      if (messages[i].role === "user") return false;
    }
    return true;
  }

  function handleDownloadPrd() {
    if (!selectedPrd || !project) return;
    const slug = slugify(project.title) || "proyek";
    const blob = new Blob([selectedPrd.markdown], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${slug}-prd-v${selectedPrd.version}.md`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  const chatThreadContent = (
    <>
      {aiMissing && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs leading-5 text-amber-100"
        >
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            <strong className="font-semibold">Fitur AI belum aktif.</strong>{" "}
            Tambahkan <code className="font-mono">OPENROUTER_API_KEY</code> di{" "}
            <code className="font-mono">.env.local</code>, lalu muat ulang
            server.
          </span>
        </div>
      )}

      {chatError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs leading-5 text-destructive"
        >
          <TriangleAlert
            className="mt-0.5 size-4 shrink-0"
            aria-hidden="true"
          />
          <span>{chatError}</span>
        </div>
      )}

      {refreshError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-100"
        >
          <span>{refreshError}</span>
          <Button variant="outline" size="xs" onClick={() => void refresh()}>
            <RefreshCw aria-hidden="true" />
            Muat ulang
          </Button>
        </div>
      )}

      {messages.length === 0 && !chatPending ? (
        <div className="my-auto py-16 text-center">
          <p className="text-lg font-medium text-foreground">Mulai obrolan</p>
          {project.rawIdea ? (
            <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
              {project.rawIdea}
            </p>
          ) : (
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
              Ceritakan idemu di bawah untuk mulai menyusun PRD, roadmap, dan
              tasks.
            </p>
          )}
        </div>
      ) : (
        messages.map((message, index) => {
          if (message.role === "system") {
            return (
              <p
                key={message.id}
                className="text-center text-xs leading-5 text-muted-foreground"
              >
                {message.content}
              </p>
            );
          }
          const isUser = message.role === "user";
          const questions = isUser
            ? null
            : asQuestionsPayload(message.qnaPayload);

          if (isUser) {
            const shouldCollapse = message.content.length > USER_COLLAPSE_LIMIT;
            const isExpanded = expandedMessageIds.has(message.id);
            const displayText =
              shouldCollapse && !isExpanded
                ? `${message.content.slice(0, USER_COLLAPSE_LIMIT).trimEnd()}…`
                : message.content;

            return (
              <div key={message.id} className="flex justify-end">
                <div className="max-w-[88%] rounded-2xl bg-secondary px-4 py-2.5 text-sm leading-6 break-words whitespace-pre-wrap text-foreground">
                  <p>{displayText}</p>
                  {shouldCollapse && (
                    <button
                      type="button"
                      onClick={() => handleToggleMessageExpand(message.id)}
                      className="mt-1 text-xs font-medium text-primary hover:underline"
                    >
                      {isExpanded ? "Ringkas" : "Tampilkan semua"}
                    </button>
                  )}
                </div>
              </div>
            );
          }

          return (
            <div key={message.id} className="flex flex-col items-start gap-2">
              <div className="w-full text-foreground">
                <Markdown
                  content={message.content}
                  className="text-[15px] leading-7"
                />
              </div>
              {questions && questions.questions.length > 0 && (
                <div className="w-full">
                  <QnaCard
                    payload={questions}
                    active={isQuestionsActive(index)}
                    sending={chatPending}
                    onSubmit={(answers) => runChat({ answers })}
                  />
                </div>
              )}
              <button
                type="button"
                onClick={() =>
                  void handleCopyMessage(message.id, message.content)
                }
                aria-label="Salin teks"
                title="Salin teks"
                className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                {copiedMessageId === message.id ? (
                  <Check className="size-3.5 text-primary" aria-hidden="true" />
                ) : (
                  <Copy className="size-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          );
        })
      )}

      {chatPending && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          <span>Sedang berpikir…</span>
        </div>
      )}
      <div ref={scrollEndRef} />
    </>
  );

  const composerForm = (
    <form
      onSubmit={handleSend}
      className={cn(
        "relative flex w-full items-end gap-2 rounded-3xl border border-border bg-card px-4 py-2.5 shadow-sm",
        !hasPrd && "mx-auto max-w-3xl",
      )}
    >
      <label htmlFor="chat-composer" className="sr-only">
        Tulis pesan
      </label>
      <Textarea
        id="chat-composer"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (
            event.key === "Enter" &&
            !event.shiftKey &&
            !event.nativeEvent.isComposing
          ) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }
        }}
        rows={1}
        maxLength={8000}
        placeholder="Ceritakan idemu lebih jauh atau tanya sesuatu..."
        className="max-h-40 min-h-[2.5rem] flex-1 resize-none border-0 bg-transparent px-1 py-2 text-sm shadow-none focus-visible:ring-0"
      />
      <Button
        type="submit"
        size="icon"
        disabled={chatPending || !draft.trim()}
        aria-label="Kirim pesan"
        className="size-9 shrink-0 rounded-full"
      >
        {chatPending ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <ArrowUp className="size-4" aria-hidden="true" />
        )}
      </Button>
    </form>
  );

  return (
    <div className="-my-12 flex h-[calc(100vh-3.5rem)] flex-col sm:-my-16 lg:flex lg:h-dvh lg:flex-col lg:overflow-hidden">
      {/* Slim 1-row header */}
      <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-background/95 px-2 backdrop-blur sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            href="/"
            aria-label="Kembali ke beranda"
            className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary transition-colors hover:bg-secondary/80"
          >
            <Sparkles className="size-4" aria-hidden="true" />
          </Link>
          <span className="text-border" aria-hidden="true">
            |
          </span>
          <h1 className="truncate text-sm font-medium text-foreground sm:text-base">
            {project.title?.trim() || "Obrolan Baru"}
          </h1>
        </div>

        {hasPrd && (
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={handleDownloadPrd}
            disabled={!selectedPrd}
            className="shrink-0"
          >
            <Download className="size-3.5" aria-hidden="true" />
            <span>Unduh</span>
          </Button>
        )}
      </header>

      {!hasPrd ? (
        /* Centered single-column chat (no PRD yet) */
        <section
          aria-label="Obrolan proyek"
          className="relative flex min-h-0 flex-1 flex-col overflow-y-auto"
        >
          <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-3 py-6 pb-8">
            {chatThreadContent}
          </div>
          <div className="sticky bottom-0 z-10 bg-background/95 px-3 pt-2 pb-5 backdrop-blur">
            {composerForm}
          </div>
        </section>
      ) : (
        /* Split 2-pane workspace (PRD exists) */
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {/* Mobile pane switcher */}
          <div
            role="tablist"
            aria-label="Tampilan workspace"
            className="flex shrink-0 items-center gap-1 border-b border-border bg-background px-3 py-2 lg:hidden"
          >
            <Button
              type="button"
              role="tab"
              aria-selected={mobilePane === "chat"}
              variant={mobilePane === "chat" ? "secondary" : "ghost"}
              size="xs"
              className="flex-1"
              onClick={() => setMobilePane("chat")}
            >
              Chat
            </Button>
            <Button
              type="button"
              role="tab"
              aria-selected={mobilePane === "artifacts"}
              variant={mobilePane === "artifacts" ? "secondary" : "ghost"}
              size="xs"
              className="flex-1"
              onClick={() => setMobilePane("artifacts")}
            >
              Hasil
            </Button>
          </div>

          <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[minmax(320px,36%)_1fr]">
            {/* Left pane: chat */}
            <section
              aria-label="Obrolan proyek"
              className={cn(
                "min-h-0 flex-col border-border lg:flex lg:h-full lg:overflow-hidden lg:border-r",
                mobilePane === "chat" ? "flex" : "hidden",
              )}
            >
              <div className="relative flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 py-5">
                {chatThreadContent}
              </div>
              <div className="shrink-0 border-t border-border/60 bg-background px-3 py-3">
                {composerForm}
              </div>
            </section>

            {/* Right pane: tabbed Bento artifacts */}
            <aside
              aria-label="Panel hasil proyek"
              className={cn(
                "min-h-0 flex-col bg-background lg:flex lg:h-full lg:overflow-hidden",
                mobilePane === "artifacts" ? "flex" : "hidden",
              )}
            >
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-2.5">
                <nav
                  aria-label="Tab artefak"
                  className="flex items-center gap-1 overflow-x-auto"
                >
                  <Button
                    type="button"
                    variant={activeTab === "ringkasan" ? "secondary" : "ghost"}
                    size="xs"
                    onClick={() => setActiveTab("ringkasan")}
                  >
                    <LayoutGrid className="size-3.5" aria-hidden="true" />
                    Ringkasan
                  </Button>
                  <Button
                    type="button"
                    variant={activeTab === "prd" ? "secondary" : "ghost"}
                    size="xs"
                    onClick={() => setActiveTab("prd")}
                  >
                    <FileText className="size-3.5" aria-hidden="true" />
                    PRD
                  </Button>
                  <Button
                    type="button"
                    variant={activeTab === "roadmap" ? "secondary" : "ghost"}
                    size="xs"
                    onClick={() => setActiveTab("roadmap")}
                  >
                    <Map className="size-3.5" aria-hidden="true" />
                    Roadmap
                  </Button>
                  <Button
                    type="button"
                    variant={activeTab === "tasks" ? "secondary" : "ghost"}
                    size="xs"
                    onClick={() => setActiveTab("tasks")}
                  >
                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    Task
                  </Button>
                  <Button variant="ghost" size="xs" asChild>
                    <Link href={`/projects/${projectId}/design`}>
                      {generatingDesign ? (
                        <Loader2
                          className="size-3.5 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <Palette className="size-3.5" aria-hidden="true" />
                      )}
                      {generatingDesign ? "Membuat desain..." : "Desain"}
                    </Link>
                  </Button>
                </nav>

                <div className="hidden shrink-0 items-center gap-1.5 sm:flex">
                  {activeTab !== "ringkasan" && (
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => void handleGenerateTasks()}
                      disabled={generatingTasks || !hasPrd}
                    >
                      {generatingTasks ? (
                        <Loader2 className="animate-spin" aria-hidden="true" />
                      ) : (
                        <Sparkles aria-hidden="true" />
                      )}
                      {generatingTasks ? "Menyusun…" : "Generate Tasks"}
                    </Button>
                  )}
                  <Button
                    size="xs"
                    onClick={() => setHandoffOpen(true)}
                    disabled={!activePrd}
                  >
                    <Rocket aria-hidden="true" />
                    Implementasi
                  </Button>
                </div>
              </div>

              <div className="relative min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
                {taskNotice && (
                  <div
                    role="status"
                    className="mb-3 flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-100"
                  >
                    <CheckCircle2
                      className="mt-0.5 size-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{taskNotice}</span>
                  </div>
                )}
                {taskError && (
                  <div
                    role="alert"
                    className="mb-3 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                  >
                    <TriangleAlert
                      className="mt-0.5 size-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{taskError}</span>
                  </div>
                )}

                {generatingDesign && (
                  <div
                    role="status"
                    className="mb-3 flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground"
                  >
                    <Loader2
                      className="size-3.5 shrink-0 animate-spin text-primary"
                      aria-hidden="true"
                    />
                    <span>Membuat desain...</span>
                  </div>
                )}
                {designError && !generatingDesign && (
                  <div
                    role="alert"
                    className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-100"
                  >
                    <span className="flex items-center gap-2">
                      <TriangleAlert
                        className="size-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Desain awal gagal dibuat: {designError}</span>
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() =>
                        void triggerAutoDesign(
                          project.title?.trim() || "Proyek Baru",
                        )
                      }
                    >
                      <RefreshCw className="size-3" aria-hidden="true" />
                      Coba lagi
                    </Button>
                  </div>
                )}
                {!generatingDesign &&
                  !designError &&
                  designsLoaded &&
                  designCount === 0 && (
                    <div
                      role="status"
                      className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground"
                    >
                      <span>Belum ada desain (0 halaman).</span>
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() =>
                          void triggerAutoDesign(
                            project.title?.trim() || "Proyek Baru",
                          )
                        }
                      >
                        <Palette className="size-3" aria-hidden="true" />
                        Buat Desain
                      </Button>
                    </div>
                  )}
                {activeTab === "ringkasan" && (
                  <WorkspaceOverview
                    projectTitle={project.title?.trim() || "Proyek Baru"}
                    prdContent={activePrd?.markdown ?? null}
                    prdVersion={activePrd?.version ?? 1}
                    tasks={tasks}
                    designCount={designCount}
                    onSelectTab={handleOverviewSelectTab}
                  />
                )}

                {activeTab === "prd" && (
                  <PrdTab
                    prdDocuments={prdDocuments}
                    selected={selectedPrd}
                    onSelectVersion={(version) => setSelectedVersion(version)}
                    onGeneratePrd={() =>
                      void runChat({ action: "generate_prd" })
                    }
                    generating={chatPending}
                  />
                )}

                {activeTab === "roadmap" && (
                  <div className="h-full min-h-[540px]">
                    <RoadmapCanvas
                      projectTitle={project.title?.trim() || "Proyek Baru"}
                      tasks={tasks}
                      onOpenTasks={() => setActiveTab("tasks")}
                    />
                  </div>
                )}

                {activeTab === "tasks" && (
                  <TasksKanban
                    tasks={tasks}
                    pendingIds={pendingTaskIds}
                    onStatusChange={(task, status) =>
                      void handleStatusChange(task, status)
                    }
                  />
                )}
              </div>
            </aside>
          </div>
        </div>
      )}

      <HandoffDialog
        open={handoffOpen}
        onOpenChange={setHandoffOpen}
        prompt={handoffPrompt}
        incompleteCount={incompleteCount}
      />
    </div>
  );
}
