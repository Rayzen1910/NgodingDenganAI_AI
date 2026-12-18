"use client";

import {
  ArrowLeft,
  ArrowRight,
  Check,
  Columns3,
  Loader2,
  RotateCcw,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { STATUS_META, STATUS_ORDER } from "@/components/projects/meta";
import type { ProjectTask, TaskStatus } from "@/lib/project-types";
import { cn } from "@/lib/utils";

const COLUMN_DOT: Record<TaskStatus, string> = {
  todo: "bg-zinc-400",
  in_progress: "bg-amber-500",
  done: "bg-emerald-500",
};

export function TasksKanban({
  tasks,
  pendingIds,
  onStatusChange,
}: {
  tasks: ProjectTask[];
  pendingIds: ReadonlySet<string>;
  onStatusChange: (task: ProjectTask, status: TaskStatus) => void;
}) {
  if (tasks.length === 0) {
    return (
      <div className="rounded-xl border border-dashed bg-card px-6 py-12 text-center">
        <div className="mx-auto flex size-11 items-center justify-center rounded-xl border bg-muted">
          <Columns3 className="size-5 text-muted-foreground" aria-hidden="true" />
        </div>
        <h3 className="mt-4 text-base font-semibold">Kanban masih kosong</h3>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
          Buat PRD lalu tekan{" "}
          <span className="font-medium text-foreground">Generate Tasks</span>{" "}
          di header. Task akan muncul di kolom Belum mulai dan bisa kamu
          pindahkan sampai Selesai.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-3 md:grid-cols-3">
      {STATUS_ORDER.map((status) => {
        const items = tasks.filter((task) => task.status === status);
        return (
          <section
            key={status}
            aria-label={STATUS_META[status].label}
            className="flex min-h-[220px] flex-col gap-2.5 rounded-xl border bg-muted/25 p-3"
          >
            <header className="flex items-center justify-between gap-2 px-0.5">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <span
                  className={cn(
                    "size-2 rounded-full",
                    COLUMN_DOT[status],
                  )}
                  aria-hidden="true"
                />
                {STATUS_META[status].label}
              </h3>
              <span className="rounded-full bg-card px-2 py-0.5 text-xs font-medium text-muted-foreground ring-1 ring-border">
                {items.length}
              </span>
            </header>

            <div className="flex flex-1 flex-col gap-2.5">
              {items.length === 0 ? (
                <p className="rounded-lg border border-dashed px-3 py-6 text-center text-xs text-muted-foreground">
                  Tidak ada task di kolom ini.
                </p>
              ) : (
                items.map((task) => {
                  const busy = pendingIds.has(task.id);
                  return (
                    <article
                      key={task.id}
                      className="rounded-lg border bg-card p-3 shadow-xs"
                      aria-busy={busy}
                    >
                      <p className="text-[11px] leading-4 font-medium tracking-wide text-muted-foreground uppercase">
                        {task.phase}
                      </p>
                      <h4 className="mt-1 text-sm leading-5 font-medium">
                        {task.title}
                      </h4>
                      {task.description && (
                        <p className="mt-1.5 line-clamp-3 text-xs leading-5 text-muted-foreground">
                          {task.description}
                        </p>
                      )}
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <Badge
                          variant="outline"
                          className={STATUS_META[task.status].className}
                        >
                          {STATUS_META[task.status].label}
                        </Badge>

                        {status === "todo" && (
                          <Button
                            size="xs"
                            variant="outline"
                            disabled={busy}
                            onClick={() => onStatusChange(task, "in_progress")}
                          >
                            {busy ? (
                              <Loader2 className="animate-spin" aria-hidden="true" />
                            ) : (
                              <ArrowRight aria-hidden="true" />
                            )}
                            Mulai
                          </Button>
                        )}

                        {status === "in_progress" && (
                          <div className="flex items-center gap-1">
                            <Button
                              size="icon-xs"
                              variant="ghost"
                              disabled={busy}
                              onClick={() => onStatusChange(task, "todo")}
                              aria-label={`Kembalikan ke Belum mulai: ${task.title}`}
                              title="Kembalikan ke Belum mulai"
                            >
                              <ArrowLeft aria-hidden="true" />
                            </Button>
                            <Button
                              size="xs"
                              variant="outline"
                              disabled={busy}
                              onClick={() => onStatusChange(task, "done")}
                            >
                              {busy ? (
                                <Loader2
                                  className="animate-spin"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Check aria-hidden="true" />
                              )}
                              Selesai
                            </Button>
                          </div>
                        )}

                        {status === "done" && (
                          <Button
                            size="xs"
                            variant="ghost"
                            disabled={busy}
                            onClick={() => onStatusChange(task, "in_progress")}
                          >
                            {busy ? (
                              <Loader2 className="animate-spin" aria-hidden="true" />
                            ) : (
                              <RotateCcw aria-hidden="true" />
                            )}
                            Buka lagi
                          </Button>
                        )}
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
