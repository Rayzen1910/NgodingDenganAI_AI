"use client";

import * as React from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ArrowRight,
  Download,
  FileText,
  KanbanSquare,
  LayoutGrid,
  LayoutTemplate,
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

  const toc = React.useMemo(() => extractToc(SAMPLE_PROJECT.prdContent), []);

  const filteredTasks = React.useMemo(() => {
    if (phaseFilter === "all") return SAMPLE_PROJECT.tasks;
    return SAMPLE_PROJECT.tasks.filter((task) =>
      task.phase.startsWith(phaseFilter),
    );
  }, [phaseFilter]);

  const doneCount = React.useMemo(
    () => filteredTasks.filter((t) => t.status === "done").length,
    [filteredTasks],
  );
  const progressPercent =
    filteredTasks.length > 0
      ? Math.round((doneCount / filteredTasks.length) * 100)
      : 0;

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
      <main className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(320px,36%)_1fr]">
        {/* Left pane: Read-only chat history */}
        <aside
          className={cn(
            "flex min-h-0 flex-col border-r border-[#333537] bg-[#131314]",
            mobilePane === "chat" ? "flex" : "hidden lg:flex",
          )}
        >
          <div className="flex-1 space-y-4 overflow-y-auto p-4">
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
            "flex min-h-0 flex-col bg-[#131314]",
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
              <div className="h-[540px] min-h-[420px] w-full">
                <RoadmapCanvas
                  projectTitle={SAMPLE_PROJECT.title}
                  tasks={SAMPLE_PROJECT.tasks}
                  onOpenTasks={() => setActiveTab("tasks")}
                />
              </div>
            )}

            {activeTab === "tasks" && (
              <div className="space-y-4">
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
                        className="h-full rounded-full bg-[#8AB4F8] transition-all"
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                    <span className="shrink-0 text-xs font-medium text-[#9AA0A6]">
                      {doneCount}/{filteredTasks.length} selesai
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  {KANBAN_COLUMNS.map((col) => {
                    const colTasks = filteredTasks.filter(
                      (t) => t.status === col.status,
                    );
                    return (
                      <div
                        key={col.status}
                        className="flex flex-col rounded-xl border border-[#333537] bg-[#1E1F20] p-3"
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
                          {colTasks.map((task) => (
                            <div
                              key={task.id}
                              className="rounded-lg border border-[#333537] bg-[#131314] p-3"
                            >
                              <p className="text-xs font-medium leading-snug text-[#E3E3E3]">
                                {task.title}
                              </p>
                              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5">
                                <span className="truncate text-[10px] text-[#9AA0A6]">
                                  {task.feature}
                                </span>
                                <span
                                  className={cn(
                                    "rounded-full border px-2 py-0.5 text-[10px] font-medium",
                                    PRIORITY_STYLE[task.priority],
                                  )}
                                >
                                  {task.priority}
                                </span>
                              </div>
                            </div>
                          ))}
                          {colTasks.length === 0 && (
                            <p className="rounded-lg border border-dashed border-[#333537] px-3 py-4 text-center text-xs text-[#9AA0A6]">
                              Tidak ada task
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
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
