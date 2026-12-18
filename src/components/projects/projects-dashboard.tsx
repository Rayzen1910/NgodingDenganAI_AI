"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Clock,
  FolderKanban,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { NewProjectDialog } from "@/components/projects/new-project-dialog";
import { StageBadge } from "@/components/projects/stage-badge";
import { formatRelativeTime } from "@/components/projects/meta";
import {
  deleteProject,
  errorMessage,
  listProjects,
} from "@/lib/projects-api";
import type { ProjectSummary } from "@/lib/project-types";

const MAX_VISIBLE_TECH = 6;

export function ProjectsDashboard() {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<ProjectSummary | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listProjects(50);
      setProjects(data);
    } catch (err) {
      setProjects(null);
      setError(errorMessage(err, "Gagal memuat daftar proyek. Coba lagi."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    listProjects(50)
      .then((data) => {
        if (cancelled) return;
        setProjects(data);
      })
      .catch((err) => {
        if (cancelled) return;
        setProjects(null);
        setError(errorMessage(err, "Gagal memuat daftar proyek. Coba lagi."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function confirmDelete() {
    if (!pendingDelete || deleting) return;
    const target = pendingDelete;
    setDeleting(true);
    setActionError(null);
    try {
      await deleteProject(target.id);
      setProjects((current) =>
        (current ?? []).filter((project) => project.id !== target.id),
      );
      setPendingDelete(null);
    } catch (err) {
      setActionError(
        errorMessage(err, "Gagal menghapus proyek. Coba lagi."),
      );
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-sm font-medium text-primary">Dashboard</p>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Proyek
          </h1>
          <p className="mt-2 max-w-xl text-base leading-7 text-muted-foreground">
            Ubah ide mentah menjadi PRD 7 bagian, roadmap, dan task yang siap
            dieksekusi bersama AI coding agent.
          </p>
        </div>
        <Button onClick={() => setDialogOpen(true)} size="lg">
          <Plus aria-hidden="true" />
          Proyek Baru
        </Button>
      </div>

      {actionError && (
        <div
          role="alert"
          className="mt-6 flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}

      <div className="mt-8">
        {loading ? (
          <div
            className="grid gap-4 sm:grid-cols-2"
            aria-busy="true"
            aria-label="Memuat proyek"
          >
            {[0, 1, 2, 3].map((key) => (
              <div
                key={key}
                className="h-52 animate-pulse rounded-xl border bg-card"
              />
            ))}
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-2xl border border-destructive/30 bg-destructive/5 px-6 py-10 text-center"
          >
            <TriangleAlert
              className="mx-auto size-6 text-destructive"
              aria-hidden="true"
            />
            <p className="mt-3 font-medium text-destructive">
              Daftar proyek tidak dapat dimuat
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{error}</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-5"
              onClick={() => void load()}
            >
              <RefreshCw aria-hidden="true" />
              Coba lagi
            </Button>
          </div>
        ) : projects && projects.length === 0 ? (
          <div className="rounded-2xl border border-dashed bg-card px-6 py-14 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-xl border bg-muted">
              <FolderKanban
                className="size-5 text-muted-foreground"
                aria-hidden="true"
              />
            </div>
            <h2 className="mt-4 text-lg font-semibold">Belum ada proyek</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
              Mulai dengan menuliskan ide aplikasi mentahmu. Kami akan
              menanyakan beberapa hal penting sebelum menyusun PRD.
            </p>
            <Button className="mt-6" onClick={() => setDialogOpen(true)}>
              <Plus aria-hidden="true" />
              Buat proyek pertama
            </Button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {(projects ?? []).map((project) => {
              const visibleTech = project.techStack.slice(0, MAX_VISIBLE_TECH);
              const hiddenCount =
                project.techStack.length - visibleTech.length;
              return (
                <Card key={project.id} className="gap-4 py-5">
                  <CardHeader className="gap-2 px-5">
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="text-base leading-snug font-semibold">
                        <Link
                          href={`/projects/${project.id}`}
                          className="rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        >
                          {project.title}
                        </Link>
                      </h2>
                      <StageBadge stage={project.stage} />
                    </div>
                    <p className="line-clamp-2 text-sm leading-6 text-muted-foreground">
                      {project.rawIdea}
                    </p>
                  </CardHeader>
                  <CardContent className="flex flex-1 flex-col gap-3 px-5">
                    {visibleTech.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {visibleTech.map((tech) => (
                          <span
                            key={tech}
                            className="rounded-full border bg-muted/60 px-2.5 py-0.5 text-xs text-muted-foreground"
                          >
                            {tech}
                          </span>
                        ))}
                        {hiddenCount > 0 && (
                          <span className="rounded-full border bg-muted/60 px-2.5 py-0.5 text-xs text-muted-foreground">
                            +{hiddenCount}
                          </span>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        Tech stack belum dipilih
                      </p>
                    )}
                    <p className="mt-auto flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Clock className="size-3.5" aria-hidden="true" />
                      Diperbarui {formatRelativeTime(project.updatedAt)}
                    </p>
                  </CardContent>
                  <CardFooter className="justify-between gap-2 border-t px-5 pt-4">
                    <Button asChild size="sm">
                      <Link href={`/projects/${project.id}`}>
                        Buka proyek
                        <ArrowUpRight aria-hidden="true" />
                      </Link>
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setPendingDelete(project)}
                      aria-label={`Hapus proyek ${project.title}`}
                      title="Hapus proyek"
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <NewProjectDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onCreated={(project) => {
          setDialogOpen(false);
          router.push(`/projects/${project.id}`);
        }}
      />

      <AlertDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => {
          if (!open && !deleting) setPendingDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus proyek ini?</AlertDialogTitle>
            <AlertDialogDescription>
              Proyek{" "}
              <span className="font-medium text-foreground">
                “{pendingDelete?.title}”
              </span>{" "}
              beserta seluruh chat, versi PRD, dan task-nya akan dihapus
              permanen. Tindakan ini tidak dapat dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                void confirmDelete();
              }}
              disabled={deleting}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {deleting && (
                <Loader2 className="animate-spin" aria-hidden="true" />
              )}
              {deleting ? "Menghapus…" : "Hapus proyek"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
