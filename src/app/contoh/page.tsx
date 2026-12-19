"use client";

import * as React from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ArrowRight,
  Check,
  Download,
  FileText,
  KanbanSquare,
  LayoutGrid,
  LayoutTemplate,
  List,
  MessageSquare,
  Route,
  Sparkles,
} from "lucide-react";

import { RoadmapCanvas } from "@/components/roadmap-canvas";
import {
  WorkspaceOverview,
  type WorkspaceOverviewTab,
} from "@/components/workspace-overview";
import {
  SAMPLE_PROJECT,
  type SampleTask,
  type SampleTaskStatus,
} from "@/lib/sample-project";
import { cn } from "@/lib/utils";

type ResultTab = "overview" | "prd" | "roadmap" | "tasks" | "design";
type MobilePane = "chat" | "result";

const RESULT_TABS: {
  id: ResultTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "overview", label: "Ringkasan", icon: LayoutGrid },
  { id: "prd", label: "PRD", icon: FileText },
  { id: "roadmap", label: "Roadmap", icon: Route },
  { id: "tasks", label: "Task", icon: KanbanSquare },
  { id: "design", label: "Desain", icon: LayoutTemplate },
];

const KANBAN_COLUMNS: {
  status: SampleTaskStatus;
  label: string;
  dotClass: string;
}[] = [
  { status: "todo", label: "Belum mulai", dotClass: "bg-[#9AA0A6]" },
  { status: "in_progress", label: "Dikerjakan", dotClass: "bg-[#8AB4F8]" },
  { status: "done", label: "Selesai", dotClass: "bg-[#E3E3E3]" },
];

const PHASE_FILTERS = [
  { id: "all", label: "Semua fase" },
  { id: "Fase 1", label: "Fase 1" },
  { id: "Fase 2", label: "Fase 2" },
  { id: "Fase 3", label: "Fase 3" },
] as const;

const PRIORITY_STYLE: Record<SampleTask["priority"], string> = {
  high: "border-[#8AB4F8]/40 bg-[#8AB4F8]/10 text-[#8AB4F8]",
  medium: "border-[#333537] bg-[#282A2C] text-[#E3E3E3]",
  low: "border-[#333537] bg-[#131314] text-[#9AA0A6]",
};

const PRIORITY_LABEL: Record<SampleTask["priority"], string> = {
  high: "Tinggi",
  medium: "Sedang",
  low: "Rendah",
};

const PRIORITY_RANK: Record<SampleTask["priority"], number> = {
  high: 0,
  medium: 1,
  low: 2,
};

const STATUS_LABEL: Record<SampleTaskStatus, string> = {
  todo: "Belum mulai",
  in_progress: "Dikerjakan",
  done: "Selesai",
};

type TaskViewMode = "kanban" | "list";
type TaskSortMode = "phase" | "priority" | "title";

function getPhaseShortLabel(phase: string): string {
  const match = phase.match(/^Fase\s+\d+/);
  return match ? match[0] : phase;
}

function getPhaseRank(phase: string): number {
  const match = phase.match(/^Fase\s+(\d+)/);
  return match ? Number(match[1]) : 99;
}

function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

function getHeadingText(children: React.ReactNode): string {
  if (typeof children === "string" || typeof children === "number") {
    return String(children);
  }
  if (Array.isArray(children)) {
    return children.map(getHeadingText).join("");
  }
  if (React.isValidElement<{ children?: React.ReactNode }>(children)) {
    return getHeadingText(children.props.children);
  }
  return "";
}

function extractToc(markdown: string): { id: string; label: string }[] {
  const items: { id: string; label: string }[] = [];
  for (const line of markdown.split("\n")) {
    const match = line.match(/^##\s+(.+)$/);
    if (!match) continue;
    const label = match[1].trim();
    items.push({ id: slugifyHeading(label), label });
  }
  return items;
}

export default function ContohPage() {
  const [activeTab, setActiveTab] = React.useState<ResultTab>("overview");
  const [mobilePane, setMobilePane] = React.useState<MobilePane>("result");
  const [phaseFilter, setPhaseFilter] = React.useState<string>("all");
  const [taskView, setTaskView] = React.useState<TaskViewMode>("kanban");
  const [featureFilter, setFeatureFilter] = React.useState<string>("all");
  const [sortMode, setSortMode] = React.useState<TaskSortMode>("phase");
  const [tasks, setTasks] = React.useState<SampleTask[]>(() =>
    SAMPLE_PROJECT.tasks.map((task) => ({ ...task })),
  );
  const [selectedTaskIds, setSelectedTaskIds] = React.useState<Set<string>>(
    () => new Set(),
  );

  const toc = React.useMemo(() => extractToc(SAMPLE_PROJECT.prdContent), []);

  const featureOptions = React.useMemo(() => {
    const unique = new Set<string>();
    for (const task of tasks) unique.add(task.feature);
    return Array.from(unique);
  }, [tasks]);

  const filteredTasks = React.useMemo(() => {
    const list = tasks.filter((task) => {
      if (phaseFilter !== "all" && !task.phase.startsWith(phaseFilter)) {
        return false;
      }
      if (featureFilter !== "all" && task.feature !== featureFilter) {
        return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortMode === "phase") {
      sorted.sort(
        (a, b) =>
          getPhaseRank(a.phase) - getPhaseRank(b.phase) ||
          a.id.localeCompare(b.id),
      );
    } else if (sortMode === "priority") {
      sorted.sort(
        (a, b) =>
          PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
          getPhaseRank(a.phase) - getPhaseRank(b.phase),
      );
    } else {
      sorted.sort((a, b) => a.title.localeCompare(b.title, "id"));
    }
    return sorted;
  }, [tasks, phaseFilter, featureFilter, sortMode]);

  const doneCount = React.useMemo(
    () => filteredTasks.filter((t) => t.status === "done").length,
    [filteredTasks],
  );
  const progressPercent =
    filteredTasks.length > 0
      ? Math.round((doneCount / filteredTasks.length) * 100)
      : 0;

  const visibleSelectedCount = React.useMemo(
    () => filteredTasks.filter((t) => selectedTaskIds.has(t.id)).length,
    [filteredTasks, selectedTaskIds],
  );
  const allVisibleSelected =
    filteredTasks.length > 0 && visibleSelectedCount === filteredTasks.length;

  function handleToggleTaskDone(taskId: string) {
    setTasks((prev) =>
      prev.map((task) =>
        task.id === taskId
          ? { ...task, status: task.status === "done" ? "todo" : "done" }
          : task,
      ),
    );
  }

  function handleToggleBulkSelect() {
    setSelectedTaskIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        for (const task of filteredTasks) next.delete(task.id);
      } else {
        for (const task of filteredTasks) next.add(task.id);
      }
      return next;
    });
  }

  function handleDownloadPrd() {
    const blob = new Blob([SAMPLE_PROJECT.prdContent], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "PRD.md";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function handleSelectOverviewTab(tab: WorkspaceOverviewTab) {
    setActiveTab(tab);
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#131314] text-[#E3E3E3]">
      {/* Slim 1-row header */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[#333537] bg-[#1E1F20] px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            href="/"
            aria-label="Kembali ke beranda"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#333537] bg-[#282A2C] text-[#8AB4F8] transition-colors hover:border-[#8AB4F8]/60"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <span className="text-[#333537]" aria-hidden="true">
            |
          </span>
          <h1 className="truncate text-sm font-medium text-[#E3E3E3]">
            {SAMPLE_PROJECT.title}
          </h1>
        </div>

        <button
          type="button"
          onClick={handleDownloadPrd}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#333537] bg-[#282A2C] px-3 text-xs font-medium text-[#E3E3E3] transition-colors hover:border-[#8AB4F8]/60 hover:text-[#8AB4F8]"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Unduh
        </button>
      </header>

      {/* Mobile pane switch */}
      <div className="flex shrink-0 items-center gap-1 border-b border-[#333537] bg-[#1E1F20] p-1.5 lg:hidden">
        <button
          type="button"
          onClick={() => setMobilePane("chat")}
          className={cn(
            "flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors",
            mobilePane === "chat"
              ? "bg-[#282A2C] text-[#E3E3E3]"
              : "text-[#9AA0A6] hover:text-[#E3E3E3]",
          )}
        >
          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
          Chat
        </button>
        <button
          type="button"
          onClick={() => setMobilePane("result")}
          className={cn(
            "flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors",
            mobilePane === "result"
              ? "bg-[#282A2C] text-[#E3E3E3]"
              : "text-[#9AA0A6] hover:text-[#E3E3E3]",
          )}
        >
          <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
          Hasil
        </button>
      </div>

      {/* Split 2-pane */}
      <main className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[minmax(320px,36%)_1fr]">
        {/* Left pane: Read-only chat history */}
        <aside
          className={cn(
            "flex h-full min-h-0 flex-col overflow-hidden border-r border-[#333537] bg-[#131314]",
            mobilePane === "chat" ? "flex" : "hidden lg:flex",
          )}
        >
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
            {SAMPLE_PROJECT.messages.map((msg) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={msg.id}
                  className={cn("flex", isUser ? "justify-end" : "justify-start")}
                >
                  <div
                    className={cn(
                      "max-w-[90%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
                      isUser
                        ? "bg-[#282A2C] text-[#E3E3E3]"
                        : "border border-[#333537] bg-[#1E1F20] text-[#E3E3E3]",
                    )}
                  >
                    {msg.content}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="shrink-0 border-t border-[#333537] bg-[#1E1F20] p-4">
            <div className="rounded-xl border border-[#333537] bg-[#131314] p-3.5">
              <p className="text-xs leading-relaxed text-[#9AA0A6]">
                Ini contoh baca saja. Mulai buat rencana untuk idemu sendiri.
              </p>
              <Link
                href="/"
                className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#8AB4F8] px-3 py-2 text-xs font-semibold text-[#131314] transition-opacity hover:opacity-90"
              >
                Mulai bikin plan
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </aside>

        {/* Right pane: 5 tabs */}
        <section
          className={cn(
            "flex h-full min-h-0 flex-col overflow-hidden bg-[#131314]",
            mobilePane === "result" ? "flex" : "hidden lg:flex",
          )}
        >
          <nav
            aria-label="Tab hasil proyek"
            className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-[#333537] bg-[#1E1F20] px-3 py-1.5"
          >
            {RESULT_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                    isActive
                      ? "bg-[#282A2C] text-[#8AB4F8]"
                      : "text-[#9AA0A6] hover:bg-[#282A2C]/50 hover:text-[#E3E3E3]",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="min-h-0 flex-1 overflow-y-auto p-4 lg:p-5">
            {activeTab === "overview" && (
              <WorkspaceOverview
                projectTitle={SAMPLE_PROJECT.title}
                prdContent={SAMPLE_PROJECT.prdContent}
                prdVersion={SAMPLE_PROJECT.prdVersion}
                tasks={SAMPLE_PROJECT.tasks}
                designCount={SAMPLE_PROJECT.designs.length}
                onSelectTab={handleSelectOverviewTab}
              />
            )}

            {activeTab === "prd" && (
              <div className="grid grid-cols-1 gap-5 xl:grid-cols-[200px_1fr]">
                <aside className="hidden xl:block">
                  <div className="sticky top-0 rounded-xl border border-[#333537] bg-[#1E1F20] p-3">
                    <p className="mb-2 text-[10px] font-semibold tracking-wider text-[#9AA0A6] uppercase">
                      Daftar Isi
                    </p>
                    <ul className="space-y-1">
                      {toc.map((item) => (
                        <li key={item.id}>
                          <a
                            href={`#${item.id}`}
                            className="block rounded-md px-2 py-1 text-xs text-[#9AA0A6] transition-colors hover:bg-[#282A2C] hover:text-[#E3E3E3]"
                          >
                            {item.label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                </aside>

                <article className="rounded-xl border border-[#333537] bg-[#1E1F20] p-5 sm:p-6">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                      h1: ({ children }) => (
                        <h1 className="mb-4 border-b border-[#333537] pb-3 text-xl font-semibold text-[#E3E3E3]">
                          {children}
                        </h1>
                      ),
                      h2: ({ children }) => {
                        const id = slugifyHeading(getHeadingText(children));
                        return (
                          <h2
                            id={id}
                            className="mt-6 mb-2 scroll-mt-4 text-base font-semibold text-[#8AB4F8]"
                          >
                            {children}
                          </h2>
                        );
                      },
                      h3: ({ children }) => (
                        <h3 className="mt-4 mb-1.5 text-sm font-semibold text-[#E3E3E3]">
                          {children}
                        </h3>
                      ),
                      p: ({ children }) => (
                        <p className="mb-3 text-sm leading-relaxed text-[#E3E3E3]/90">
                          {children}
                        </p>
                      ),
                      ul: ({ children }) => (
                        <ul className="mb-3 list-disc space-y-1 pl-5 text-sm text-[#E3E3E3]/90">
                          {children}
                        </ul>
                      ),
                      ol: ({ children }) => (
                        <ol className="mb-3 list-decimal space-y-1 pl-5 text-sm text-[#E3E3E3]/90">
                          {children}
                        </ol>
                      ),
                      li: ({ children }) => (
                        <li className="leading-relaxed">{children}</li>
                      ),
                      strong: ({ children }) => (
                        <strong className="font-semibold text-[#E3E3E3]">
                          {children}
                        </strong>
                      ),
                      code: ({ children }) => (
                        <code className="rounded bg-[#282A2C] px-1.5 py-0.5 font-mono text-xs text-[#8AB4F8]">
                          {children}
                        </code>
                      ),
                    }}
                  >
                    {SAMPLE_PROJECT.prdContent}
                  </ReactMarkdown>
                </article>
              </div>
            )}

            {activeTab === "roadmap" && (
              <div className="flex h-full min-h-[540px] flex-1 flex-col">
                <RoadmapCanvas
                  projectTitle={SAMPLE_PROJECT.title}
                  tasks={SAMPLE_PROJECT.tasks}
                  onOpenTasks={() => setActiveTab("tasks")}
                />
              </div>
            )}

            {activeTab === "tasks" && (
              <div className="space-y-4">
                {/* Phase pills + progress bar */}
                <div className="flex flex-col gap-3 rounded-xl border border-[#333537] bg-[#1E1F20] p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {PHASE_FILTERS.map((phase) => {
                      const isActive = phaseFilter === phase.id;
                      return (
                        <button
                          key={phase.id}
                          type="button"
                          onClick={() => setPhaseFilter(phase.id)}
                          className={cn(
                            "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                            isActive
                              ? "border-[#8AB4F8]/60 bg-[#8AB4F8]/15 text-[#8AB4F8]"
                              : "border-[#333537] bg-[#131314] text-[#9AA0A6] hover:text-[#E3E3E3]",
                          )}
                        >
                          {phase.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex min-w-[180px] items-center gap-2.5">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#282A2C]">
                      <div
                        className="h-full rounded-full bg-[#8AB4F8] transition-all duration-300"
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                    <span className="shrink-0 text-xs font-medium text-[#9AA0A6]">
                      {doneCount}/{filteredTasks.length} selesai
                    </span>
                  </div>
                </div>

                {/* Toolbar row */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#333537] bg-[#1E1F20] px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-lg border border-[#333537] bg-[#131314] p-0.5">
                      <button
                        type="button"
                        onClick={() => setTaskView("kanban")}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                          taskView === "kanban"
                            ? "bg-[#282A2C] text-[#8AB4F8]"
                            : "text-[#9AA0A6] hover:text-[#E3E3E3]",
                        )}
                      >
                        <KanbanSquare className="h-3.5 w-3.5" aria-hidden="true" />
                        Papan
                      </button>
                      <button
                        type="button"
                        onClick={() => setTaskView("list")}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                          taskView === "list"
                            ? "bg-[#282A2C] text-[#8AB4F8]"
                            : "text-[#9AA0A6] hover:text-[#E3E3E3]",
                        )}
                      >
                        <List className="h-3.5 w-3.5" aria-hidden="true" />
                        Daftar
                      </button>
                    </div>

                    <select
                      aria-label="Filter fitur"
                      value={featureFilter}
                      onChange={(e) => setFeatureFilter(e.target.value)}
                      className="h-8 rounded-lg border border-[#333537] bg-[#131314] px-2.5 text-xs text-[#E3E3E3] outline-none transition-colors hover:border-[#8AB4F8]/50 focus:border-[#8AB4F8]"
                    >
                      <option value="all">Semua fitur</option>
                      {featureOptions.map((feature) => (
                        <option key={feature} value={feature}>
                          {feature}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Urutkan task"
                      value={sortMode}
                      onChange={(e) =>
                        setSortMode(e.target.value as TaskSortMode)
                      }
                      className="h-8 rounded-lg border border-[#333537] bg-[#131314] px-2.5 text-xs text-[#E3E3E3] outline-none transition-colors hover:border-[#8AB4F8]/50 focus:border-[#8AB4F8]"
                    >
                      <option value="phase">Urutan Fase</option>
                      <option value="priority">Prioritas</option>
                      <option value="title">Judul</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={handleToggleBulkSelect}
                    disabled={filteredTasks.length === 0}
                    className={cn(
                      "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors disabled:opacity-50",
                      allVisibleSelected
                        ? "border-[#8AB4F8]/60 bg-[#8AB4F8]/15 text-[#8AB4F8]"
                        : "border-[#333537] bg-[#131314] text-[#9AA0A6] hover:text-[#E3E3E3]",
                    )}
                  >
                    <span>{allVisibleSelected ? "Batal pilih" : "Pilih semua"}</span>
                    {visibleSelectedCount > 0 && (
                      <span className="rounded-full bg-[#282A2C] px-1.5 py-0.5 text-[10px] text-[#E3E3E3]">
                        {visibleSelectedCount}
                      </span>
                    )}
                  </button>
                </div>

                {taskView === "kanban" ? (
                  <div className="flex gap-4 overflow-x-auto pb-1 md:grid md:grid-cols-3 md:overflow-x-visible md:pb-0">
                    {KANBAN_COLUMNS.map((col) => {
                      const colTasks = filteredTasks.filter(
                        (t) => t.status === col.status,
                      );
                      return (
                        <div
                          key={col.status}
                          className="flex min-w-[270px] flex-1 flex-col rounded-xl border border-[#333537] bg-[#1E1F20] p-3 md:min-w-0"
                        >
                          <div className="mb-3 flex items-center justify-between px-1">
                            <span className="flex items-center gap-2 text-xs font-semibold text-[#E3E3E3]">
                              <span
                                className={cn(
                                  "h-2 w-2 rounded-full",
                                  col.dotClass,
                                )}
                              />
                              {col.label}
                            </span>
                            <span className="rounded-full bg-[#282A2C] px-2 py-0.5 text-[11px] font-medium text-[#9AA0A6]">
                              {colTasks.length}
                            </span>
                          </div>

                          <div className="space-y-2">
                            {colTasks.map((task) => {
                              const isDone = task.status === "done";
                              const isSelected = selectedTaskIds.has(task.id);
                              return (
                                <div
                                  key={task.id}
                                  className={cn(
                                    "rounded-lg border bg-[#131314] p-3 transition-colors",
                                    isSelected
                                      ? "border-[#8AB4F8]/60"
                                      : "border-[#333537]",
                                  )}
                                >
                                  <div className="flex items-start gap-2.5">
                                    <button
                                      type="button"
                                      role="checkbox"
                                      aria-checked={isDone}
                                      aria-label={`Tandai "${task.title}" ${isDone ? "belum selesai" : "selesai"}`}
                                      onClick={() => handleToggleTaskDone(task.id)}
                                      className={cn(
                                        "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors",
                                        isDone
                                          ? "border-[#8AB4F8] bg-[#8AB4F8] text-[#131314]"
                                          : "border-[#333537] bg-[#1E1F20] hover:border-[#8AB4F8]/70",
                                      )}
                                    >
                                      {isDone && (
                                        <Check className="h-3 w-3" aria-hidden="true" />
                                      )}
                                    </button>
                                    <p
                                      className={cn(
                                        "text-xs font-medium leading-snug",
                                        isDone
                                          ? "text-[#9AA0A6] line-through"
                                          : "text-[#E3E3E3]",
                                      )}
                                    >
                                      {task.title}
                                    </p>
                                  </div>
                                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 pl-6">
                                    <span className="truncate rounded-md border border-[#333537] bg-[#1E1F20] px-1.5 py-0.5 text-[10px] text-[#9AA0A6]">
                                      {task.feature}
                                    </span>
                                    <span className="rounded-md border border-[#333537] bg-[#282A2C] px-1.5 py-0.5 text-[10px] text-[#E3E3E3]">
                                      {getPhaseShortLabel(task.phase)}
                                    </span>
                                    <span className="rounded-md border border-[#333537] bg-[#131314] px-1.5 py-0.5 text-[10px] text-[#9AA0A6]">
                                      {STATUS_LABEL[task.status]}
                                    </span>
                                    <span
                                      className={cn(
                                        "rounded-full border px-2 py-0.5 text-[10px] font-medium",
                                        PRIORITY_STYLE[task.priority],
                                      )}
                                    >
                                      {PRIORITY_LABEL[task.priority]}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                            {colTasks.length === 0 && (
                              <p className="rounded-lg border border-dashed border-[#333537] px-3 py-6 text-center text-xs text-[#9AA0A6]">
                                Kosong
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-[#333537] bg-[#1E1F20]">
                    {filteredTasks.length === 0 ? (
                      <p className="px-4 py-8 text-center text-xs text-[#9AA0A6]">
                        Kosong
                      </p>
                    ) : (
                      <div className="divide-y divide-[#333537]">
                        {filteredTasks.map((task) => {
                          const isDone = task.status === "done";
                          const isSelected = selectedTaskIds.has(task.id);
                          return (
                            <div
                              key={task.id}
                              className={cn(
                                "flex flex-col gap-2 px-3.5 py-2.5 transition-colors sm:flex-row sm:items-center sm:justify-between",
                                isSelected
                                  ? "bg-[#282A2C]/60"
                                  : "hover:bg-[#282A2C]/35",
                              )}
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <button
                                  type="button"
                                  role="checkbox"
                                  aria-checked={isDone}
                                  aria-label={`Tandai "${task.title}" ${isDone ? "belum selesai" : "selesai"}`}
                                  onClick={() => handleToggleTaskDone(task.id)}
                                  className={cn(
                                    "flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors",
                                    isDone
                                      ? "border-[#8AB4F8] bg-[#8AB4F8] text-[#131314]"
                                      : "border-[#333537] bg-[#131314] hover:border-[#8AB4F8]/70",
                                  )}
                                >
                                  {isDone && (
                                    <Check className="h-3 w-3" aria-hidden="true" />
                                  )}
                                </button>
                                <span
                                  className={cn(
                                    "truncate text-xs font-medium",
                                    isDone
                                      ? "text-[#9AA0A6] line-through"
                                      : "text-[#E3E3E3]",
                                  )}
                                >
                                  {task.title}
                                </span>
                              </div>
                              <div className="flex shrink-0 flex-wrap items-center gap-1.5 pl-6 sm:pl-0">
                                <span className="rounded-md border border-[#333537] bg-[#131314] px-1.5 py-0.5 text-[10px] text-[#9AA0A6]">
                                  {task.feature}
                                </span>
                                <span className="rounded-md border border-[#333537] bg-[#282A2C] px-1.5 py-0.5 text-[10px] text-[#E3E3E3]">
                                  {getPhaseShortLabel(task.phase)}
                                </span>
                                <span className="rounded-md border border-[#333537] bg-[#131314] px-1.5 py-0.5 text-[10px] text-[#9AA0A6]">
                                  {STATUS_LABEL[task.status]}
                                </span>
                                <span
                                  className={cn(
                                    "rounded-full border px-2 py-0.5 text-[10px] font-medium",
                                    PRIORITY_STYLE[task.priority],
                                  )}
                                >
                                  {PRIORITY_LABEL[task.priority]}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {activeTab === "design" && (
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
                {SAMPLE_PROJECT.designs.map((page) => (
                  <div
                    key={page.id}
                    className="flex flex-col overflow-hidden rounded-xl border border-[#333537] bg-[#1E1F20]"
                  >
                    {/* Crisp Gemini-dark mockup header */}
                    <div className="flex items-center gap-1.5 border-b border-[#333537] bg-[#282A2C] px-3 py-2">
                      <span className="h-2 w-2 rounded-full bg-[#333537]" />
                      <span className="h-2 w-2 rounded-full bg-[#333537]" />
                      <span className="h-2 w-2 rounded-full bg-[#333537]" />
                      <span className="ml-2 truncate text-[11px] font-medium text-[#9AA0A6]">
                        {page.name}
                      </span>
                    </div>

                    {/* Wireframe block preview */}
                    <div className="space-y-2 bg-[#131314] p-4">
                      {page.blocks.map((block, idx) => (
                        <div
                          key={block}
                          className={cn(
                            "rounded-lg border px-3 py-2 text-[11px]",
                            idx === 0
                              ? "border-[#8AB4F8]/40 bg-[#8AB4F8]/10 font-medium text-[#8AB4F8]"
                              : "border-[#333537] bg-[#1E1F20] text-[#E3E3E3]",
                          )}
                        >
                          {block}
                        </div>
                      ))}
                    </div>

                    {/* Summary */}
                    <div className="flex-1 border-t border-[#333537] p-4">
                      <h3 className="text-sm font-semibold text-[#E3E3E3]">
                        {page.name}
                      </h3>
                      <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#9AA0A6]">
                        {page.summary.map((line) => (
                          <li key={line} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#8AB4F8]" />
                            <span>{line}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
