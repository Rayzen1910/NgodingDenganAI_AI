"use client";

import * as React from "react";
import { Check, Minus, Plus, RotateCcw, ArrowRight, ChevronDown, ChevronRight } from "lucide-react";

export interface RoadmapTask {
  id: string;
  title: string;
  status: string;
  phase: string;
  feature?: string | null;
  description?: string | null;
}

export interface RoadmapCanvasProps {
  projectTitle: string;
  tasks: RoadmapTask[];
  onOpenTasks: () => void;
}

interface PhaseGroup {
  phase: string;
  index: number;
  tasks: RoadmapTask[];
  doneCount: number;
}

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 1.5;
const ZOOM_STEP = 0.15;

// Layout constants (px in unscaled canvas coordinates)
const ROOT_X = 48;
const ROOT_W = 240;
const ROOT_H = 128;

const PHASE_X = 368;
const PHASE_W = 248;
const PHASE_H = 104;

const STACK_X = 696;
const STACK_W = 296;
const STACK_BASE_H = 176;
const STACK_EXPANDED_EXTRA_PER_TASK = 32;

const ROW_GAP = 32;
const CANVAS_PAD_Y = 48;
const CANVAS_PAD_X = 48;

function isTaskDone(status: string): boolean {
  const s = status.trim().toLowerCase();
  return s === "done" || s === "completed" || s === "selesai";
}

function isTaskInProgress(status: string): boolean {
  const s = status.trim().toLowerCase();
  return s === "in_progress" || s === "in-progress" || s === "progress" || s === "sedang dikerjakan";
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, "id", { numeric: true, sensitivity: "base" });
}

function groupByPhase(tasks: RoadmapTask[]): PhaseGroup[] {
  const map = new Map<string, RoadmapTask[]>();
  for (const task of tasks) {
    const key = task.phase?.trim() || "Fase 1";
    const list = map.get(key);
    if (list) {
      list.push(task);
    } else {
      map.set(key, [task]);
    }
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => naturalCompare(a, b))
    .map(([phase, list], idx) => ({
      phase,
      index: idx + 1,
      tasks: list,
      doneCount: list.filter((t) => isTaskDone(t.status)).length,
    }));
}

function cubicPath(x1: number, y1: number, x2: number, y2: number): string {
  const dx = Math.max(48, (x2 - x1) * 0.5);
  return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
}

export function RoadmapCanvas({ projectTitle, tasks, onOpenTasks }: RoadmapCanvasProps) {
  const viewportRef = React.useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = React.useState(1);
  const [pan, setPan] = React.useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = React.useState(false);
  const dragStartRef = React.useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const [expandedPhases, setExpandedPhases] = React.useState<Record<string, boolean>>({});
  const [selectedPhase, setSelectedPhase] = React.useState<string | null>(null);

  const groups = React.useMemo(() => groupByPhase(tasks), [tasks]);
  const totalTasks = tasks.length;
  const totalDone = React.useMemo(() => tasks.filter((t) => isTaskDone(t.status)).length, [tasks]);

  // Compute node geometry
  const layout = React.useMemo(() => {
    let cursorY = CANVAS_PAD_Y;
    const rows = groups.map((group) => {
      const expanded = Boolean(expandedPhases[group.phase]);
      const extraCount = expanded ? Math.max(0, group.tasks.length - 3) : 0;
      const stackH =
        STACK_BASE_H + extraCount * STACK_EXPANDED_EXTRA_PER_TASK + (group.tasks.length > 0 ? 0 : -40);
      const rowH = Math.max(PHASE_H, stackH);
      const centerY = cursorY + rowH / 2;

      const row = {
        group,
        expanded,
        phaseTop: centerY - PHASE_H / 2,
        stackTop: centerY - stackH / 2,
        stackH,
        centerY,
      };
      cursorY += rowH + ROW_GAP;
      return row;
    });

    const contentH = Math.max(320, cursorY - ROW_GAP + CANVAS_PAD_Y);
    const contentW = STACK_X + STACK_W + CANVAS_PAD_X;
    const rootCenterY =
      rows.length > 0 ? (rows[0].centerY + rows[rows.length - 1].centerY) / 2 : contentH / 2;

    return {
      rows,
      contentW,
      contentH,
      rootTop: rootCenterY - ROOT_H / 2,
      rootCenterY,
    };
  }, [groups, expandedPhases]);

  const handleFitReset = React.useCallback(() => {
    const el = viewportRef.current;
    if (!el || groups.length === 0) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    const { width, height } = el.getBoundingClientRect();
    if (width <= 0 || height <= 0) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    const scaleX = (width - 32) / layout.contentW;
    const scaleY = (height - 32) / layout.contentH;
    const nextZoom = clamp(Number(Math.min(scaleX, scaleY, 1).toFixed(2)), MIN_ZOOM, MAX_ZOOM);
    setZoom(nextZoom);
    setPan({
      x: Math.round((width - layout.contentW * nextZoom) / 2),
      y: Math.round((height - layout.contentH * nextZoom) / 2),
    });
  }, [groups.length, layout.contentH, layout.contentW]);

  React.useEffect(() => {
    handleFitReset();
    // Run once on mount and whenever phase count changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups.length]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button, [data-node-interactive]")) {
      return;
    }
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setPan({
      x: dragStartRef.current.panX + dx,
      y: dragStartRef.current.panY + dy,
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setIsDragging(false);
    dragStartRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const togglePhaseExpand = (phase: string) => {
    setSelectedPhase(phase);
    setExpandedPhases((prev) => ({ ...prev, [phase]: !prev[phase] }));
  };

  const zoomPercent = Math.round(zoom * 100);

  if (tasks.length === 0) {
    return (
      <div
        className="relative flex h-full min-h-[360px] w-full items-center justify-center overflow-hidden rounded-2xl border border-[#333537] bg-[#131314] p-6"
        style={{
          backgroundImage: "radial-gradient(#333537 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      >
        <div className="max-w-sm rounded-2xl border border-[#333537] bg-[#1E1F20] p-6 text-center shadow-lg">
          <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-[#333537] bg-[#131314] text-xs font-medium text-[#8AB4F8]">
            0
          </div>
          <h3 className="text-sm font-medium text-[#E3E3E3]">Belum ada task di roadmap</h3>
          <p className="mt-1.5 text-xs leading-relaxed text-[#9AA0A6]">
            Tambahkan task dengan fase terlebih dahulu agar struktur pohon roadmap muncul di sini.
          </p>
          <button
            type="button"
            onClick={onOpenTasks}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[#333537] bg-[#131314] px-3 py-1.5 text-xs font-medium text-[#8AB4F8] transition-colors hover:border-[#8AB4F8]/60 hover:bg-[#8AB4F8]/10"
          >
            Buka daftar task
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={viewportRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`relative flex h-full min-h-[540px] w-full flex-1 select-none overflow-hidden rounded-2xl border border-[#333537] bg-[#131314] ${
        isDragging ? "cursor-grabbing" : "cursor-grab"
      }`}
      style={{
        backgroundImage: "radial-gradient(rgba(154,160,166,0.22) 1px, transparent 1px)",
        backgroundSize: `${24 * zoom}px ${24 * zoom}px`,
        backgroundPosition: `${pan.x}px ${pan.y}px`,
      }}
    >
      {/* Transformed tree layer */}
      <div
        className="absolute top-0 left-0 origin-top-left will-change-transform"
        style={{
          width: layout.contentW,
          height: layout.contentH,
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
        }}
      >
        {/* SVG Bezier edges */}
        <svg
          width={layout.contentW}
          height={layout.contentH}
          className="pointer-events-none absolute inset-0 overflow-visible"
          aria-hidden="true"
        >
          {layout.rows.map((row) => {
            const isHighlighted = selectedPhase === row.group.phase;
            const strokeColor = isHighlighted ? "#8AB4F8" : "#333537";
            const strokeWidth = isHighlighted ? 2 : 1.5;

            const rootEdge = cubicPath(
              ROOT_X + ROOT_W,
              layout.rootCenterY,
              PHASE_X,
              row.centerY,
            );
            const taskEdge = cubicPath(
              PHASE_X + PHASE_W,
              row.centerY,
              STACK_X,
              row.centerY,
            );

            return (
              <g key={`edges-${row.group.phase}`}>
                <path
                  d={rootEdge}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={strokeWidth}
                  className="transition-colors duration-200"
                />
                <path
                  d={taskEdge}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={strokeWidth}
                  className="transition-colors duration-200"
                />
                {/* Connection anchor dots */}
                <circle
                  cx={PHASE_X}
                  cy={row.centerY}
                  r={3}
                  fill={isHighlighted ? "#8AB4F8" : "#9AA0A6"}
                />
                <circle
                  cx={STACK_X}
                  cy={row.centerY}
                  r={3}
                  fill={isHighlighted ? "#8AB4F8" : "#9AA0A6"}
                />
              </g>
            );
          })}
          {/* Root output anchor */}
          <circle cx={ROOT_X + ROOT_W} cy={layout.rootCenterY} r={3.5} fill="#8AB4F8" />
        </svg>

        {/* Column 1: Root node */}
        <div
          data-node-interactive="true"
          className="absolute rounded-2xl border border-[#8AB4F8]/40 bg-[#1E1F20] p-4 shadow-md transition-colors hover:border-[#8AB4F8]"
          style={{
            left: ROOT_X,
            top: layout.rootTop,
            width: ROOT_W,
            minHeight: ROOT_H,
          }}
        >
          <span className="inline-flex items-center rounded-full border border-[#8AB4F8]/30 bg-[#8AB4F8]/10 px-2.5 py-0.5 text-[10px] font-medium tracking-wide text-[#8AB4F8]">
            Perencanaan
          </span>
          <h2 className="mt-2.5 line-clamp-2 text-sm font-semibold leading-snug text-[#E3E3E3]">
            {projectTitle}
          </h2>
          <div className="mt-3 flex items-center justify-between border-t border-[#333537] pt-2.5 text-xs text-[#9AA0A6]">
            <span>Total task</span>
            <span className="font-medium text-[#E3E3E3]">
              {totalDone}/{totalTasks} selesai
            </span>
          </div>
        </div>

        {/* Column 2: Phase nodes */}
        {layout.rows.map((row) => {
          const isSelected = selectedPhase === row.group.phase;
          return (
            <button
              key={`phase-${row.group.phase}`}
              type="button"
              data-node-interactive="true"
              onClick={() => togglePhaseExpand(row.group.phase)}
              className={`absolute flex flex-col justify-between rounded-2xl border bg-[#1E1F20] p-4 text-left shadow-md transition-colors ${
                isSelected
                  ? "border-[#8AB4F8]"
                  : "border-[#333537] hover:border-[#8AB4F8]/60"
              }`}
              style={{
                left: PHASE_X,
                top: row.phaseTop,
                width: PHASE_W,
                height: PHASE_H,
              }}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="rounded-md border border-[#333537] bg-[#131314] px-2 py-0.5 text-[10px] font-semibold tracking-wider text-[#8AB4F8]">
                  FASE {row.group.index}
                </span>
                <span className="text-[11px] font-medium text-[#9AA0A6]">
                  {row.group.doneCount}/{row.group.tasks.length}
                </span>
              </div>
              <div className="flex w-full items-center justify-between gap-2">
                <h3 className="truncate text-sm font-medium text-[#E3E3E3]">{row.group.phase}</h3>
                {row.expanded ? (
                  <ChevronDown className="h-4 w-4 shrink-0 text-[#9AA0A6]" />
                ) : (
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#9AA0A6]" />
                )}
              </div>
            </button>
          );
        })}

        {/* Column 3: Task stack nodes */}
        {layout.rows.map((row) => {
          const isSelected = selectedPhase === row.group.phase;
          const visibleTasks = row.expanded ? row.group.tasks : row.group.tasks.slice(0, 3);
          const remaining = row.group.tasks.length - visibleTasks.length;

          return (
            <div
              key={`stack-${row.group.phase}`}
              data-node-interactive="true"
              className={`absolute flex flex-col rounded-2xl border bg-[#1E1F20] p-3.5 shadow-md transition-colors ${
                isSelected ? "border-[#8AB4F8]" : "border-[#333537]"
              }`}
              style={{
                left: STACK_X,
                top: row.stackTop,
                width: STACK_W,
                minHeight: row.stackH,
              }}
            >
              <div className="mb-2.5 flex items-center justify-between border-b border-[#333537] pb-2">
                <span className="text-[10px] font-semibold tracking-wider text-[#9AA0A6]">
                  TASKS
                </span>
                <span className="text-[11px] font-medium text-[#E3E3E3]">
                  {row.group.doneCount}/{row.group.tasks.length}
                </span>
              </div>

              <ul className="flex-1 space-y-2">
                {visibleTasks.map((task) => {
                  const done = isTaskDone(task.status);
                  const inProgress = isTaskInProgress(task.status);
                  return (
                    <li
                      key={task.id}
                      className="flex items-start gap-2 rounded-lg border border-[#333537]/70 bg-[#131314]/80 px-2.5 py-1.5"
                    >
                      <span
                        className={`mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border ${
                          done
                            ? "border-[#8AB4F8] bg-[#8AB4F8] text-[#131314]"
                            : inProgress
                              ? "border-[#8AB4F8] bg-[#8AB4F8]/20"
                              : "border-[#9AA0A6]/60 bg-transparent"
                        }`}
                      >
                        {done ? (
                          <Check className="h-2.5 w-2.5 stroke-[3]" />
                        ) : inProgress ? (
                          <span className="h-1.5 w-1.5 rounded-full bg-[#8AB4F8]" />
                        ) : null}
                      </span>
                      <span
                        className={`truncate text-xs leading-snug ${
                          done ? "text-[#9AA0A6] line-through" : "text-[#E3E3E3]"
                        }`}
                        title={task.description ?? task.feature ?? task.title}
                      >
                        {task.title}
                      </span>
                    </li>
                  );
                })}
              </ul>

              <div className="mt-2.5 flex items-center justify-between gap-2 pt-1">
                {remaining > 0 ? (
                  <button
                    type="button"
                    onClick={() => togglePhaseExpand(row.group.phase)}
                    className="text-[11px] font-medium text-[#9AA0A6] transition-colors hover:text-[#E3E3E3]"
                  >
                    +{remaining} lainnya
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={onOpenTasks}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#8AB4F8] transition-colors hover:text-[#E3E3E3]"
                >
                  Lihat semua ({row.group.tasks.length}) →
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom-left zoom controls */}
      <div className="absolute bottom-4 left-4 z-10 flex items-center gap-1 rounded-xl border border-[#333537] bg-[#1E1F20]/95 p-1 shadow-lg backdrop-blur-sm">
        <button
          type="button"
          onClick={() => setZoom((z) => clamp(Number((z - ZOOM_STEP).toFixed(2)), MIN_ZOOM, MAX_ZOOM))}
          disabled={zoom <= MIN_ZOOM}
          aria-label="Perkecil"
          className="flex h-7 w-7 items-center justify-center rounded-lg text-[#E3E3E3] transition-colors hover:bg-[#333537]/60 disabled:opacity-40"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="min-w-[42px] text-center text-[11px] font-medium tabular-nums text-[#9AA0A6]">
          {zoomPercent}%
        </span>
        <button
          type="button"
          onClick={() => setZoom((z) => clamp(Number((z + ZOOM_STEP).toFixed(2)), MIN_ZOOM, MAX_ZOOM))}
          disabled={zoom >= MAX_ZOOM}
          aria-label="Perbesar"
          className="flex h-7 w-7 items-center justify-center rounded-lg text-[#E3E3E3] transition-colors hover:bg-[#333537]/60 disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <div className="mx-0.5 h-4 w-px bg-[#333537]" />
        <button
          type="button"
          onClick={handleFitReset}
          aria-label="Fit atau Reset"
          title="Fit / Reset"
          className="flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-[#E3E3E3] transition-colors hover:bg-[#333537]/60"
        >
          <RotateCcw className="h-3 w-3" />
          Fit
        </button>
      </div>
    </div>
  );
}
