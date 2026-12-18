"use client";

import { useId, useState } from "react";
import { Check, ListChecks, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { QuestionsQnaPayload } from "@/lib/project-types";
import { cn } from "@/lib/utils";

export function QnaCard({
  payload,
  active,
  sending,
  onSubmit,
}: {
  payload: QuestionsQnaPayload;
  active: boolean;
  sending: boolean;
  onSubmit: (answers: Record<string, string>) => Promise<boolean>;
}) {
  const idPrefix = useId();
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [custom, setCustom] = useState<Record<string, string>>({});
  const [localError, setLocalError] = useState<string | null>(null);

  const disabled = !active || sending;

  function answerFor(questionId: string) {
    const text = (custom[questionId] ?? "").trim();
    if (text) return text;
    return selected[questionId] ?? "";
  }

  const answeredCount = payload.questions.filter(
    (question) => answerFor(question.id).length > 0,
  ).length;

  async function handleSubmit() {
    if (disabled) return;
    const answers: Record<string, string> = {};
    for (const question of payload.questions) {
      const answer = answerFor(question.id);
      if (answer) answers[question.id] = answer;
    }
    if (Object.keys(answers).length === 0) {
      setLocalError("Pilih minimal satu jawaban sebelum mengirim.");
      return;
    }
    setLocalError(null);
    await onSubmit(answers);
  }

  return (
    <div className="mt-2 rounded-xl border bg-card p-3.5 shadow-xs sm:p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          <ListChecks className="size-3.5" aria-hidden="true" />
          Pertanyaan klarifikasi
        </p>
        <span className="text-xs text-muted-foreground">
          {answeredCount}/{payload.questions.length} terjawab
        </span>
      </div>

      <ol className="space-y-4">
        {payload.questions.map((question, questionIndex) => {
          const chosen = selected[question.id] ?? "";
          const customValue = custom[question.id] ?? "";
          const inputId = `${idPrefix}-${question.id}`;
          return (
            <li key={question.id}>
              <p className="text-sm leading-6 font-medium">
                {questionIndex + 1}. {question.question}
              </p>
              {question.options.length > 0 && (
                <div
                  className="mt-2 grid gap-1.5"
                  role="group"
                  aria-label={question.question}
                >
                  {question.options.map((option) => {
                    const isSelected =
                      !customValue.trim() && chosen === option.label;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        disabled={disabled}
                        aria-pressed={isSelected}
                        onClick={() => {
                          setLocalError(null);
                          setSelected((current) => ({
                            ...current,
                            [question.id]:
                              current[question.id] === option.label
                                ? ""
                                : option.label,
                          }));
                          setCustom((current) => ({
                            ...current,
                            [question.id]: "",
                          }));
                        }}
                        className={cn(
                          "flex w-full items-start gap-2.5 rounded-lg border px-3 py-2 text-left text-sm transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60",
                          isSelected
                            ? "border-primary bg-primary/5 ring-1 ring-primary"
                            : "border-border bg-background hover:bg-muted/60",
                        )}
                      >
                        <span
                          className={cn(
                            "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border",
                            isSelected
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-muted-foreground/40",
                          )}
                          aria-hidden="true"
                        >
                          {isSelected && <Check className="size-3" />}
                        </span>
                        <span className="min-w-0">
                          <span className="block leading-5 font-medium">
                            {option.label}
                          </span>
                          {option.description && (
                            <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
                              {option.description}
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
              {question.allowCustom !== false && (
                <div className="mt-2">
                  <label htmlFor={inputId} className="sr-only">
                    Jawaban lain untuk: {question.question}
                  </label>
                  <Input
                    id={inputId}
                    value={customValue}
                    disabled={disabled}
                    maxLength={4000}
                    placeholder="Atau tulis jawaban lain…"
                    onChange={(event) => {
                      const value = event.target.value;
                      setLocalError(null);
                      setCustom((current) => ({
                        ...current,
                        [question.id]: value,
                      }));
                      if (value.trim()) {
                        setSelected((current) => ({
                          ...current,
                          [question.id]: "",
                        }));
                      }
                    }}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {localError && (
        <p role="alert" className="mt-3 text-xs text-destructive">
          {localError}
        </p>
      )}

      {active ? (
        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="hidden text-xs text-muted-foreground sm:block">
            Jawaban dikirim ke AI untuk mengunci scope.
          </p>
          <Button
            type="button"
            size="sm"
            onClick={() => void handleSubmit()}
            disabled={disabled || answeredCount === 0}
            className="ml-auto"
          >
            {sending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Send aria-hidden="true" />
            )}
            {sending ? "Mengirim…" : "Kirim Jawaban"}
          </Button>
        </div>
      ) : (
        <p className="mt-4 border-t pt-3 text-xs text-muted-foreground">
          Kartu pertanyaan ini sudah dijawab atau sudah lewat.
        </p>
      )}
    </div>
  );
}
