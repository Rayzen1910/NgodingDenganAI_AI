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
  Loader2,
  Map,
  Palette,
  RefreshCw,
  Rocket,
  Sparkles,
  TriangleAlert,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Markdown } from "@/components/projects/workspace/markdown";
import { QnaCard } from "@/components/projects/workspace/qna-card";
import { PrdTab } from "@/components/projects/workspace/prd-tab";
import { RoadmapTab } from "@/components/projects/workspace/roadmap-tab";
import { TasksKanban } from "@/components/projects/workspace/tasks-kanban";
import { HandoffDialog } from "@/components/projects/workspace/handoff-dialog";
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

type WorkspaceTab = "prd" | "roadmap" | "tasks";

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

  const [panelOpen, setPanelOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("prd");
  const [selectedVersion, setSelectedVersion] = useState<number | null>(null);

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

  const scrollEndRef = useRef<HTMLDivElement>(null);
  const autoSentPromptRef = useRef(false);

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
      setPanelOpen(data.prdDocuments.length > 0);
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
        setPanelOpen(data.prdDocuments.length > 0);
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
          setActiveTab("prd");
          setPanelOpen(true);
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

  function handleTogglePanelTab(tab: WorkspaceTab) {
    if (panelOpen && activeTab === tab) {
      setPanelOpen(false);
      return;
    }
    setActiveTab(tab);
    setPanelOpen(true);
  }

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
      setPanelOpen(true);
      setTaskNotice(
        `${result.tasks.length} task berhasil dibuat dan dikelompokkan per fase.`,
      );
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

  return (
    <div className="-my-12 flex min-h-[calc(100vh-5rem)] flex-col sm:-my-16">
      {/* Slim 1-row header */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-border bg-background/95 backdrop-blur">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            href="/"
            aria-label="Kembali ke beranda"
            className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary transition-colors hover:bg-secondary/80"
          >
            <Sparkles className="size-4" aria-hidden="true" />
          </Link>
          <h1 className="truncate text-sm font-medium text-foreground sm:text-base">
            {project.title?.trim() || "Obrolan Baru"}
          </h1>
        </div>

        <nav
          aria-label="Panel proyek"
          className="flex shrink-0 items-center gap-1"
        >
          <Button
            type="button"
            variant={panelOpen && activeTab === "prd" ? "secondary" : "ghost"}
            size="xs"
            onClick={() => handleTogglePanelTab("prd")}
          >
            <FileText className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">PRD</span>
            {activePrd && (
              <span className="text-[10px] text-muted-foreground">
                v{activePrd.version}
              </span>
            )}
          </Button>
          <Button
            type="button"
            variant={
              panelOpen && activeTab === "roadmap" ? "secondary" : "ghost"
            }
            size="xs"
            onClick={() => handleTogglePanelTab("roadmap")}
          >
            <Map className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Roadmap</span>
          </Button>
          <Button
            type="button"
            variant={panelOpen && activeTab === "tasks" ? "secondary" : "ghost"}
            size="xs"
            onClick={() => handleTogglePanelTab("tasks")}
          >
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Tasks</span>
            {tasks.length > 0 && (
              <span className="text-[10px] text-muted-foreground">
                {tasks.length - incompleteCount}/{tasks.length}
              </span>
            )}
          </Button>
          <Button variant="ghost" size="xs" asChild>
            <Link href={`/projects/${projectId}/design`}>
              <Palette className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Desain</span>
            </Link>
          </Button>
        </nav>
      </header>

      <div className="flex flex-1 gap-6">
        {/* Centered single-column chat thread */}
        <section
          aria-label="Obrolan proyek"
          className="flex min-w-0 flex-1 flex-col"
        >
          <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-1 py-6 pb-8">
            {aiMissing && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs leading-5 text-amber-100"
              >
                <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>
                  <strong className="font-semibold">Fitur AI belum aktif.</strong>{" "}
                  Tambahkan <code className="font-mono">OPENROUTER_API_KEY</code>{" "}
                  di <code className="font-mono">.env.local</code>, lalu muat
                  ulang server.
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
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => void refresh()}
                >
                  <RefreshCw aria-hidden="true" />
                  Muat ulang
                </Button>
              </div>
            )}

            {messages.length === 0 && !chatPending ? (
              <div className="my-auto py-16 text-center">
                <p className="text-lg font-medium text-foreground">
                  Mulai obrolan
                </p>
                {project.rawIdea ? (
                  <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                    {project.rawIdea}
                  </p>
                ) : (
                  <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                    Ceritakan idemu di bawah untuk mulai menyusun PRD, roadmap,
                    dan tasks.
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
                  return (
                    <div key={message.id} className="flex justify-end">
                      <div className="max-w-[85%] rounded-2xl bg-secondary px-4 py-2.5 text-sm leading-6 break-words whitespace-pre-wrap text-foreground">
                        {message.content}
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
          </div>

          {/* Sticky bottom composer */}
          <div className="sticky bottom-0 z-10 bg-background/95 pt-2 pb-5 backdrop-blur">
            <form
              onSubmit={handleSend}
              className="mx-auto flex w-full max-w-3xl items-end gap-2 rounded-3xl border border-border bg-card px-4 py-2.5 shadow-sm"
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
          </div>
        </section>

        {/* Toggleable right drawer/panel */}
        {panelOpen && (
          <aside
            aria-label="Panel PRD, Roadmap, dan Tasks"
            className={cn(
              "fixed inset-y-0 right-0 z-30 flex w-full max-w-md flex-col border-l border-border bg-background shadow-xl",
              "lg:sticky lg:top-14 lg:z-0 lg:h-[calc(100vh-3.5rem)] lg:w-[440px] lg:max-w-none lg:shrink-0 lg:shadow-none",
            )}
          >
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
              <div className="flex items-center gap-1">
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
                  Tasks
                </Button>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => setPanelOpen(false)}
                aria-label="Tutup panel"
              >
                <X className="size-4" aria-hidden="true" />
              </Button>
            </div>

            <div className="flex flex-wrap gap-1.5 border-b border-border px-4 py-2.5">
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
              <Button
                variant="outline"
                size="xs"
                onClick={handleDownloadPrd}
                disabled={!selectedPrd}
              >
                <Download aria-hidden="true" />
                PRD.md
              </Button>
              <Button
                size="xs"
                onClick={() => setHandoffOpen(true)}
                disabled={!activePrd}
              >
                <Rocket aria-hidden="true" />
                Implementasi
              </Button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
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

              {activeTab === "prd" && (
                <PrdTab
                  prdDocuments={prdDocuments}
                  selected={selectedPrd}
                  onSelectVersion={(version) => setSelectedVersion(version)}
                  onGeneratePrd={() => void runChat({ action: "generate_prd" })}
                  generating={chatPending}
                />
              )}

              {activeTab === "roadmap" && <RoadmapTab tasks={tasks} />}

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
        )}
      </div>

      <HandoffDialog
        open={handoffOpen}
        onOpenChange={setHandoffOpen}
        prompt={handoffPrompt}
        incompleteCount={incompleteCount}
      />
    </div>
  );
}
