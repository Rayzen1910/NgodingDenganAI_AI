"use client";

import { FileText, KanbanSquare, LayoutTemplate, Route } from "lucide-react";

import { cn } from "@/lib/utils";

export type WorkspaceOverviewTab = "prd" | "roadmap" | "tasks" | "design";

export type WorkspaceOverviewTask = {
  title: string;
  status: string;
  phase?: string | null;
};

export type WorkspaceOverviewProps = {
  projectTitle: string;
  prdContent: string | null;
  prdVersion: number | string;
  tasks: WorkspaceOverviewTask[];
  designCount: number;
  onSelectTab: (tab: WorkspaceOverviewTab) => void;
  className?: string;
};

type TaskBucket = "todo" | "in_progress" | "done";

function classifyTaskStatus(status: string): TaskBucket {
  const normalized = status.trim().toLowerCase();
  if (
    normalized === "done" ||
    normalized === "completed" ||
    normalized === "complete" ||
    normalized === "selesai"
  ) {
    return "done";
  }
  if (
    normalized === "in_progress" ||
    normalized === "in-progress" ||
    normalized === "doing" ||
    normalized === "active" ||
    normalized === "dikerjakan"
  ) {
    return "in_progress";
  }
  return "todo";
}

function getDistinctPhases(tasks: WorkspaceOverviewTask[]): string[] {
  const seen = new Set<string>();
  const phases: string[] = [];

  for (const task of tasks) {
    const label = task.phase?.trim();
    if (!label) continue;
    const key = label.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      phases.push(label);
    }
  }

  return phases;
}

function extractPrdSnippet(prdContent: string | null): string {
  if (!prdContent || !prdContent.trim()) {
    return "Belum ada isi PRD untuk proyek ini.";
  }

  const startIndex = prdContent.search(/1\.\s*Overview/i);
  const sliced = startIndex >= 0 ? prdContent.slice(startIndex) : prdContent;

  const plainText = sliced
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_~]+/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();

  if (!plainText) {
    return "Belum ada isi PRD untuk proyek ini.";
  }

  return plainText.length > 220
    ? `${plainText.slice(0, 220).trimEnd()}…`
    : plainText;
}

const CARD_BASE =
  "group flex flex-col overflow-hidden rounded-xl border border-[#333537] bg-[#1E1F20] text-left transition-colors hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8AB4F8]/60";

export function WorkspaceOverview({
  projectTitle,
  prdContent,
  prdVersion,
  tasks,
  designCount,
  onSelectTab,
  className,
}: WorkspaceOverviewProps) {
  const phases = getDistinctPhases(tasks);
  const phaseCount = phases.length;
  const taskCount = tasks.length;
  const visiblePhases = phases.slice(0, 3);

  const prdSnippet = extractPrdSnippet(prdContent);

  const buckets: Record<TaskBucket, WorkspaceOverviewTask[]> = {
    todo: [],
    in_progress: [],
    done: [],
  };
  for (const task of tasks) {
    buckets[classifyTaskStatus(task.status)].push(task);
  }

  const kanbanColumns: {
    key: TaskBucket;
    label: string;
    items: WorkspaceOverviewTask[];
    dotClass: string;
  }[] = [
    {
      key: "todo",
      label: "Belum mulai",
      items: buckets.todo,
      dotClass: "bg-[#9AA0A6]",
    },
    {
      key: "in_progress",
      label: "Dikerjakan",
      items: buckets.in_progress,
      dotClass: "bg-[#8AB4F8]",
    },
    {
      key: "done",
      label: "Selesai",
      items: buckets.done,
      dotClass: "bg-[#E3E3E3]",
    },
  ];

  return (
    <section className={cn("w-full space-y-4", className)}>
      <h2 className="truncate text-xl font-semibold tracking-tight text-[#E3E3E3]">
        {projectTitle}
      </h2>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* 1. Roadmap */}
        <button
          type="button"
          onClick={() => onSelectTab("roadmap")}
          className={CARD_BASE}
        >
          <div className="flex min-h-[148px] flex-1 items-center justify-center bg-[#131314] p-5">
            {visiblePhases.length > 0 ? (
              <div className="flex w-full items-center justify-center gap-0">
                {visiblePhases.map((phase, idx) => (
                  <div
                    key={phase}
                    className="flex min-w-0 items-center"
                  >
                    <div className="flex min-w-[72px] max-w-[120px] flex-col items-center gap-1.5 rounded-lg border border-[#333537] bg-[#282A2C] px-2.5 py-2 transition-colors group-hover:border-[#8AB4F8]/40">
                      <span className="h-2 w-2 rounded-full bg-[#8AB4F8]" />
                      <span className="w-full truncate text-center text-[11px] font-medium text-[#E3E3E3]">
                        {phase}
                      </span>
                    </div>
                    {idx < visiblePhases.length - 1 && (
                      <svg
                        viewBox="0 0 28 12"
                        className="h-3 w-7 shrink-0 text-[#333537]"
                        aria-hidden="true"
                      >
                        <line
                          x1="0"
                          y1="6"
                          x2="24"
                          y2="6"
                          stroke="currentColor"
                          strokeWidth="1.5"
                        />
                        <path
                          d="M21 2.5L25.5 6L21 9.5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#9AA0A6]">
                Belum ada fase roadmap.
              </p>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-[#333537] px-4 py-3">
            <span className="flex items-center gap-2 text-sm font-medium text-[#E3E3E3]">
              <Route className="h-4 w-4 text-[#8AB4F8]" aria-hidden="true" />
              Roadmap
            </span>
            <span className="text-xs text-[#9AA0A6]">
              {phaseCount} fase · {taskCount} tugas
            </span>
          </div>
        </button>

        {/* 2. Desain */}
        <button
          type="button"
          onClick={() => onSelectTab("design")}
          className={CARD_BASE}
        >
          <div className="flex min-h-[148px] flex-1 items-center justify-center bg-[#131314] p-5">
            <div className="w-full max-w-[260px] rounded-lg border border-[#333537] bg-[#1E1F20] p-2.5 shadow-sm">
              <div className="mb-2 flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#333537]" />
                <span className="h-1.5 w-1.5 rounded-full bg-[#333537]" />
                <span className="ml-auto h-1.5 w-10 rounded-full bg-[#282A2C]" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1.5 rounded-md bg-[#282A2C] p-2">
                  <div className="h-1.5 w-8 rounded-full bg-[#8AB4F8]/70" />
                  <div className="h-1.5 w-full rounded-full bg-[#333537]" />
                  <div className="h-1.5 w-3/4 rounded-full bg-[#333537]" />
                </div>
                <div className="col-span-2 space-y-1.5 rounded-md border border-[#333537] bg-[#131314] p-2">
                  <div className="h-2 w-1/2 rounded-full bg-[#E3E3E3]/70" />
                  <div className="h-1.5 w-full rounded-full bg-[#282A2C]" />
                  <div className="h-1.5 w-4/5 rounded-full bg-[#282A2C]" />
                  <div className="pt-1">
                    <div className="h-3 w-12 rounded bg-[#8AB4F8]/25" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[#333537] px-4 py-3">
            <span className="flex items-center gap-2 text-sm font-medium text-[#E3E3E3]">
              <LayoutTemplate
                className="h-4 w-4 text-[#8AB4F8]"
                aria-hidden="true"
              />
              Desain
            </span>
            <span className="text-xs text-[#9AA0A6]">
              {designCount} halaman
            </span>
          </div>
        </button>

        {/* 3. PRD */}
        <button
          type="button"
          onClick={() => onSelectTab("prd")}
          className={CARD_BASE}
        >
          <div className="flex min-h-[148px] flex-1 bg-[#131314] p-4">
            <div className="flex w-full flex-col gap-2 rounded-lg border border-[#333537] bg-[#1E1F20] p-3.5">
              <div className="flex items-start justify-between gap-2">
                <p className="line-clamp-1 text-xs font-semibold text-[#E3E3E3]">
                  PRD — Project Requirements Document
                </p>
                <span className="shrink-0 rounded-full border border-[#333537] bg-[#282A2C] px-2 py-0.5 text-[10px] font-medium text-[#8AB4F8]">
                  v{prdVersion}
                </span>
              </div>
              <p className="line-clamp-4 text-[11px] leading-relaxed text-[#9AA0A6]">
                {prdSnippet}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[#333537] px-4 py-3">
            <span className="flex items-center gap-2 text-sm font-medium text-[#E3E3E3]">
              <FileText className="h-4 w-4 text-[#8AB4F8]" aria-hidden="true" />
              PRD
            </span>
            <span className="text-xs text-[#9AA0A6]">v{prdVersion}</span>
          </div>
        </button>

        {/* 4. Tasks */}
        <button
          type="button"
          onClick={() => onSelectTab("tasks")}
          className={CARD_BASE}
        >
          <div className="flex min-h-[148px] flex-1 items-stretch bg-[#131314] p-4">
            <div className="grid w-full grid-cols-3 gap-2">
              {kanbanColumns.map((col) => (
                <div
                  key={col.key}
                  className="flex min-w-0 flex-col gap-1.5 rounded-lg border border-[#333537] bg-[#1E1F20] p-2"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="flex min-w-0 items-center gap-1 text-[10px] font-medium text-[#9AA0A6]">
                      <span
                        className={cn("h-1.5 w-1.5 shrink-0 rounded-full", col.dotClass)}
                      />
                      <span className="truncate">{col.label}</span>
                    </span>
                    <span className="shrink-0 text-[10px] font-semibold text-[#E3E3E3]">
                      {col.items.length}
                    </span>
                  </div>

                  <div className="flex flex-col gap-1">
                    {col.items.slice(0, 2).map((item, idx) => (
                      <div
                        key={`${col.key}-${idx}-${item.title}`}
                        className="truncate rounded bg-[#282A2C] px-1.5 py-1 text-[10px] text-[#E3E3E3]"
                        title={item.title}
                      >
                        {item.title}
                      </div>
                    ))}
                    {col.items.length === 0 && (
                      <div className="rounded border border-dashed border-[#333537] px-1.5 py-1 text-[10px] text-[#9AA0A6]/70">
                        —
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[#333537] px-4 py-3">
            <span className="flex items-center gap-2 text-sm font-medium text-[#E3E3E3]">
              <KanbanSquare
                className="h-4 w-4 text-[#8AB4F8]"
                aria-hidden="true"
              />
              Tasks
            </span>
            <span className="text-xs text-[#9AA0A6]">{taskCount} tugas</span>
          </div>
        </button>
      </div>
    </section>
  );
}
