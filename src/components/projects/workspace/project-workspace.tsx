"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Map,
  Palette,
  RefreshCw,
  Rocket,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StageBadge } from "@/components/projects/stage-badge";
import { ChatPanel } from "@/components/projects/workspace/chat-panel";
import { PrdTab } from "@/components/projects/workspace/prd-tab";
import { RoadmapTab } from "@/components/projects/workspace/roadmap-tab";
import { TasksKanban } from "@/components/projects/workspace/tasks-kanban";
import { HandoffDialog } from "@/components/projects/workspace/handoff-dialog";
import {
  buildHandoffPrompt,
  slugify,
} from "@/components/projects/workspace/handoff";
import { AUTO_MODEL_ID, type AiModelId } from "@/lib/ai-models";
import {
  ApiClientError,
  errorMessage,
  generateProjectTasks,
  getProject,
  isAiNotConfigured,
  sendChatMessage,
  updateTaskStatus,
} from "@/lib/projects-api";
import type {
  ChatRequest,
  ProjectDetail,
  ProjectTask,
  TaskStatus,
} from "@/lib/project-types";

type WorkspaceTab = "prd" | "roadmap" | "tasks";

export function ProjectWorkspace({ projectId }: { projectId: string }) {
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>("prd");
  const [selectedVersion, setSelectedVersion] = useState<number | null>(null);

  const [aiMissing, setAiMissing] = useState(false);
  const [selectedModel, setSelectedModel] = useState<AiModelId>(AUTO_MODEL_ID);
  const [chatPending, setChatPending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const [generatingTasks, setGeneratingTasks] = useState(false);
  const [taskNotice, setTaskNotice] = useState<string | null>(null);
  const [taskError, setTaskError] = useState<string | null>(null);
  const [pendingTaskIds, setPendingTaskIds] = useState<Set<string>>(new Set());

  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [handoffOpen, setHandoffOpen] = useState(false);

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
          model: input.model ?? selectedModel,
        });
        if (result.prdDocument) {
          setSelectedVersion(result.prdDocument.version);
          setActiveTab("prd");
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
    [chatPending, projectId, refresh, selectedModel],
  );

  async function handleGenerateTasks() {
    if (generatingTasks) return;
    setGeneratingTasks(true);
    setTaskNotice(null);
    setTaskError(null);
    try {
      const result = await generateProjectTasks(projectId, selectedModel);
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
      setTaskNotice(
        `${result.tasks.length} task berhasil dibuat dan dikelompokkan per fase.`,
      );
    } catch (err) {
      if (isAiNotConfigured(err)) {
        setAiMissing(true);
      } else {
        setTaskError(
          errorMessage(err, "Gagal generate tasks. Pastikan PRD aktif tersedia lalu coba lagi."),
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
        className="mx-auto max-w-6xl space-y-5"
        aria-busy="true"
        aria-label="Memuat proyek"
      >
        <div className="h-7 w-36 animate-pulse rounded-md bg-muted" />
        <div className="h-9 w-72 max-w-full animate-pulse rounded-md bg-muted" />
        <div className="grid gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div className="h-[540px] animate-pulse rounded-xl border bg-card" />
          <div className="h-[540px] animate-pulse rounded-xl border bg-card" />
        </div>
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
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <Button
            variant="ghost"
            size="sm"
            asChild
            className="-ml-2.5 mb-1 text-muted-foreground"
          >
            <Link href="/projects">
              <ArrowLeft aria-hidden="true" />
              Semua proyek
            </Link>
          </Button>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight break-words sm:text-3xl">
              {project.title}
            </h1>
            <StageBadge stage={project.stage} />
          </div>
          {project.techStack.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {project.techStack.map((tech) => (
                <span
                  key={tech}
                  className="rounded-full border bg-card px-2.5 py-0.5 text-xs text-muted-foreground"
                >
                  {tech}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleGenerateTasks()}
            disabled={generatingTasks || !hasPrd}
            title={
              hasPrd
                ? "Pecah PRD aktif menjadi roadmap dan task"
                : "Buat PRD terlebih dahulu"
            }
          >
            {generatingTasks ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles aria-hidden="true" />
            )}
            {generatingTasks ? "Menyusun tasks…" : "Generate Tasks"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownloadPrd}
            disabled={!selectedPrd}
            title={
              selectedPrd
                ? `Unduh PRD v${selectedPrd.version} sebagai Markdown`
                : "Belum ada PRD untuk diunduh"
            }
          >
            <Download aria-hidden="true" />
            Download PRD.md
          </Button>
          <Button
            variant="outline"
            size="sm"
            asChild
            title="Buka Design Studio untuk merancang UI"
          >
            <Link href={`/projects/${projectId}/design`}>
              <Palette aria-hidden="true" />
              Design Studio
            </Link>
          </Button>
          <Button
            size="sm"
            onClick={() => setHandoffOpen(true)}
            disabled={!activePrd}
            title={
              activePrd
                ? "Buka prompt handoff siap salin"
                : "Buat PRD terlebih dahulu"
            }
          >
            <Rocket aria-hidden="true" />
            Mulai Implementasi
          </Button>
        </div>
      </div>

      {taskNotice && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-emerald-300/70 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-100"
        >
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{taskNotice}</span>
        </div>
      )}
      {taskError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{taskError}</span>
        </div>
      )}
      {refreshError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100"
        >
          <span>{refreshError}</span>
          <Button
            variant="outline"
            size="xs"
            onClick={() => void refresh()}
            className="bg-card text-foreground"
          >
            <RefreshCw aria-hidden="true" />
            Muat ulang data
          </Button>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-start">
        <ChatPanel
          project={project}
          aiMissing={aiMissing}
          pending={chatPending}
          error={chatError}
          selectedModel={selectedModel}
          onSelectModel={setSelectedModel}
          onRunChat={runChat}
        />

        <div className="min-w-0">
          <Tabs
            value={activeTab}
            onValueChange={(value) => setActiveTab(value as WorkspaceTab)}
          >
            <div className="overflow-x-auto pb-1">
              <TabsList>
                <TabsTrigger value="prd">
                  <FileText aria-hidden="true" />
                  PRD
                  {activePrd && (
                    <span className="ml-0.5 rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                      v{activePrd.version}
                    </span>
                  )}
                </TabsTrigger>
                <TabsTrigger value="roadmap">
                  <Map aria-hidden="true" />
                  Roadmap
                  {tasks.length > 0 && (
                    <span className="ml-0.5 rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                      {tasks.length}
                    </span>
                  )}
                </TabsTrigger>
                <TabsTrigger value="tasks">
                  <CheckCircle2 aria-hidden="true" />
                  Tasks
                  {tasks.length > 0 && (
                    <span className="ml-0.5 rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                      {tasks.length - incompleteCount}/{tasks.length}
                    </span>
                  )}
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="prd" className="mt-3">
              <PrdTab
                prdDocuments={prdDocuments}
                selected={selectedPrd}
                onSelectVersion={(version) => setSelectedVersion(version)}
                onGeneratePrd={() => void runChat({ action: "generate_prd" })}
                generating={chatPending}
              />
            </TabsContent>

            <TabsContent value="roadmap" className="mt-3">
              <RoadmapTab tasks={tasks} />
            </TabsContent>

            <TabsContent value="tasks" className="mt-3">
              <TasksKanban
                tasks={tasks}
                pendingIds={pendingTaskIds}
                onStatusChange={(task, status) =>
                  void handleStatusChange(task, status)
                }
              />
            </TabsContent>
          </Tabs>
        </div>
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
