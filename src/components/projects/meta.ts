import type {
  ProjectStage,
  ProjectTask,
  TaskStatus,
} from "@/lib/project-types";

export const STAGE_META: Record<
  ProjectStage,
  { label: string; className: string; dot: string }
> = {
  clarify: {
    label: "Klarifikasi",
    className: "border-amber-300/70 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200",
    dot: "bg-amber-500",
  },
  prd: {
    label: "PRD",
    className: "border-sky-300/70 bg-sky-50 text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200",
    dot: "bg-sky-500",
  },
  tasks: {
    label: "Tasks",
    className: "border-violet-300/70 bg-violet-50 text-violet-800 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-200",
    dot: "bg-violet-500",
  },
  ready: {
    label: "Siap",
    className: "border-emerald-300/70 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200",
    dot: "bg-emerald-500",
  },
};

export const STAGE_ORDER: ProjectStage[] = [
  "clarify",
  "prd",
  "tasks",
  "ready",
];

export const STATUS_META: Record<
  TaskStatus,
  { label: string; className: string }
> = {
  todo: {
    label: "Belum mulai",
    className: "border-zinc-300/80 bg-zinc-100 text-zinc-700 dark:border-zinc-600/60 dark:bg-zinc-700/40 dark:text-zinc-200",
  },
  in_progress: {
    label: "Dikerjakan",
    className: "border-amber-300/70 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200",
  },
  done: {
    label: "Selesai",
    className: "border-emerald-300/70 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200",
  },
};

export const STATUS_ORDER: TaskStatus[] = ["todo", "in_progress", "done"];

export function groupTasksByPhase(tasks: ProjectTask[]) {
  const groups = new Map<string, ProjectTask[]>();
  for (const task of tasks) {
    const list = groups.get(task.phase);
    if (list) list.push(task);
    else groups.set(task.phase, [task]);
  }
  return Array.from(groups, ([phase, items]) => ({
    phase,
    tasks: items,
  }));
}

export function formatRelativeTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  const diffSeconds = Math.round((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 45) return "baru saja";
  const minutes = Math.round(diffSeconds / 60);
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} hari lalu`;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
