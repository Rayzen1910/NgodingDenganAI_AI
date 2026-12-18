"use client";

import { CheckCircle2, Circle, CircleDot, Map } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { groupTasksByPhase, STATUS_META } from "@/components/projects/meta";
import type { ProjectTask, TaskStatus } from "@/lib/project-types";
import { cn } from "@/lib/utils";

function StatusIcon({ status }: { status: TaskStatus }) {
  if (status === "done") {
    return (
      <CheckCircle2
        className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
        aria-hidden="true"
      />
    );
  }
  if (status === "in_progress") {
    return (
      <CircleDot
        className="size-4 shrink-0 text-amber-600 dark:text-amber-400"
        aria-hidden="true"
      />
    );
  }
  return (
    <Circle
      className="size-4 shrink-0 text-muted-foreground/60"
      aria-hidden="true"
    />
  );
}

export function RoadmapTab({ tasks }: { tasks: ProjectTask[] }) {
  if (tasks.length === 0) {
    return (
      <div className="rounded-xl border border-dashed bg-card px-6 py-12 text-center">
        <div className="mx-auto flex size-11 items-center justify-center rounded-xl border bg-muted">
          <Map className="size-5 text-muted-foreground" aria-hidden="true" />
        </div>
        <h3 className="mt-4 text-base font-semibold">Roadmap belum ada</h3>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
          Setelah PRD aktif tersedia, tekan{" "}
          <span className="font-medium text-foreground">Generate Tasks</span>{" "}
          untuk memecah PRD menjadi fase dan task yang bisa dilacak.
        </p>
      </div>
    );
  }

  const phases = groupTasksByPhase(tasks);

  return (
    <div className="space-y-4">
      {phases.map(({ phase, tasks: items }) => {
        const done = items.filter((task) => task.status === "done").length;
        const percent = items.length
          ? Math.round((done / items.length) * 100)
          : 0;
        return (
          <section
            key={phase}
            className="overflow-hidden rounded-xl border bg-card shadow-sm"
            aria-label={phase}
          >
            <header className="border-b bg-muted/30 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">{phase}</h3>
                <span className="text-xs text-muted-foreground">
                  {done}/{items.length} selesai
                </span>
              </div>
              <div
                className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percent}
                aria-label={`Progres ${phase}`}
              >
                <div
                  className={cn(
                    "h-full rounded-full transition-all",
                    percent === 100 ? "bg-emerald-500" : "bg-primary",
                  )}
                  style={{ width: `${percent}%` }}
                />
              </div>
            </header>
            <ul className="divide-y">
              {items.map((task) => (
                <li key={task.id} className="flex items-start gap-3 px-4 py-3">
                  <span className="mt-0.5">
                    <StatusIcon status={task.status} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p
                        className={cn(
                          "text-sm leading-5 font-medium",
                          task.status === "done" &&
                            "text-muted-foreground line-through",
                        )}
                      >
                        {task.title}
                      </p>
                      <Badge
                        variant="outline"
                        className={STATUS_META[task.status].className}
                      >
                        {STATUS_META[task.status].label}
                      </Badge>
                    </div>
                    {task.description && (
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">
                        {task.description}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
