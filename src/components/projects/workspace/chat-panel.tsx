"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bot,
  Info,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { QnaCard } from "@/components/projects/workspace/qna-card";
import { AI_MODELS, type AiModelId } from "@/lib/ai-models";
import {
  asQuestionsPayload,
  type ChatRequest,
  type ProjectDetail,
} from "@/lib/project-types";
import { cn } from "@/lib/utils";

export function ChatPanel({
  project,
  aiMissing,
  pending,
  error,
  selectedModel,
  onSelectModel,
  onRunChat,
}: {
  project: ProjectDetail;
  aiMissing: boolean;
  pending: boolean;
  error: string | null;
  selectedModel: AiModelId;
  onSelectModel: (model: AiModelId) => void;
  onRunChat: (input: ChatRequest) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  const messages = project.messages;

  let lastQuestionsIndex = -1;
  messages.forEach((message, index) => {
    if (message.role === "assistant" && asQuestionsPayload(message.qnaPayload)) {
      lastQuestionsIndex = index;
    }
  });

  function isQuestionsActive(index: number) {
    if (index !== lastQuestionsIndex) return false;
    for (let i = index + 1; i < messages.length; i += 1) {
      if (messages[i].role === "user") return false;
    }
    return true;
  }

  useEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [project.id, messages.length, pending]);

  async function handleSend(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || pending) return;
    const ok = await onRunChat({ message: text });
    if (ok) setDraft("");
  }

  return (
    <section
      aria-label="Chat dan klarifikasi"
      className="flex flex-col overflow-hidden rounded-xl border bg-card shadow-sm lg:sticky lg:top-4"
    >
      <header className="flex items-center justify-between gap-2 border-b px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <MessageSquare
            className="size-4 shrink-0 text-primary"
            aria-hidden="true"
          />
          <h2 className="truncate text-sm font-semibold">
            Chat &amp; Klarifikasi
          </h2>
        </div>
        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={() => void onRunChat({ action: "generate_prd" })}
          disabled={pending}
        >
          {pending ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles aria-hidden="true" />
          )}
          Generate PRD
        </Button>
      </header>

      {aiMissing && (
        <div
          role="alert"
          className="mx-3 mt-3 flex items-start gap-2 rounded-lg border border-amber-300/80 bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100"
        >
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            <strong className="font-semibold">Fitur AI belum aktif.</strong>{" "}
            Tambahkan <code className="font-mono">OPENROUTER_API_KEY</code> ke
            file <code className="font-mono">.env.local</code> di server, lalu
            jalankan ulang aplikasi. Setelah itu kamu bisa mengirim pesan,
            membuat PRD, dan generate tasks.
          </span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mx-3 mt-3 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-xs leading-5 text-destructive"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <div
        ref={scrollRef}
        className="flex max-h-[min(58vh,560px)] min-h-[260px] flex-1 flex-col gap-4 overflow-y-auto px-3 py-4 sm:px-4"
        aria-live="polite"
        aria-busy={pending}
      >
        {messages.length === 0 ? (
          <div className="my-auto rounded-xl border border-dashed bg-muted/20 px-4 py-6 text-center">
            <div className="mx-auto flex size-9 items-center justify-center rounded-lg border bg-card">
              <Bot className="size-4 text-muted-foreground" aria-hidden="true" />
            </div>
            <p className="mt-3 text-sm font-medium">Mulai dari idemu</p>
            <p className="mx-auto mt-1 line-clamp-3 max-w-sm text-xs leading-5 text-muted-foreground">
              {project.rawIdea}
            </p>
            <p className="mt-3 text-xs leading-5 text-muted-foreground">
              Tulis pesan di bawah untuk memulai klarifikasi, atau tekan{" "}
              <span className="font-medium text-foreground">Generate PRD</span>.
            </p>
          </div>
        ) : (
          messages.map((message, index) => {
            if (message.role === "system") {
              return (
                <p
                  key={message.id}
                  className="text-center text-xs leading-5 text-muted-foreground"
                >
                  {message.content}
                </p>
              );
            }
            const isUser = message.role === "user";
            const questions = isUser
              ? null
              : asQuestionsPayload(message.qnaPayload);
            return (
              <div
                key={message.id}
                className={cn(
                  "flex flex-col",
                  isUser ? "items-end" : "items-start",
                )}
              >
                <div
                  className={cn(
                    "max-w-[92%] rounded-2xl px-3.5 py-2.5 text-sm leading-6 break-words whitespace-pre-wrap",
                    isUser
                      ? "rounded-br-sm bg-primary text-primary-foreground"
                      : "rounded-bl-sm border bg-muted/40 text-foreground",
                  )}
                >
                  {message.content}
                </div>
                {!isUser && message.modelUsed && (
                  <span className="mt-1 px-1 text-[11px] text-muted-foreground">
                    via {message.modelUsed}
                  </span>
                )}
                {questions && questions.questions.length > 0 && (
                  <div className="w-full max-w-[96%] space-y-2">
                    <QnaCard
                      payload={questions}
                      active={isQuestionsActive(index)}
                      sending={pending}
                      onSubmit={(answers) => onRunChat({ answers })}
                    />
                    {isQuestionsActive(index) && (
                      <div className="flex justify-end">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={pending}
                          onClick={() =>
                            void onRunChat({
                              action: "generate_prd",
                              message:
                                "Pilihkan semua opsi terbaik secara otomatis oleh AI dan langsung susun PRD, Roadmap, dan Tasks.",
                              answers: { _mode: "auto_decide" },
                            })
                          }
                        >
                          {pending ? (
                            <Loader2
                              className="animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <Sparkles aria-hidden="true" />
                          )}
                          Pilihkan Semua oleh AI
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
        {pending && (
          <div className="flex items-center gap-2 self-start rounded-2xl rounded-bl-sm border bg-muted/40 px-3.5 py-2.5 text-xs text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            AI sedang menyusun respons…
          </div>
        )}
      </div>

      <form
        onSubmit={handleSend}
        className="sticky bottom-0 border-t bg-card/95 px-3 py-3 backdrop-blur sm:px-4"
      >
        <label htmlFor="chat-composer" className="sr-only">
          Tulis pesan
        </label>
        <Textarea
          id="chat-composer"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
          rows={2}
          maxLength={8000}
          placeholder="Tulis pesan, jawaban, atau revisi PRD… (mis. ganti database jadi PostgreSQL)"
          className="max-h-40 min-h-[60px] resize-y bg-background"
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <span className="hidden text-[11px] text-muted-foreground sm:block">
            Enter untuk kirim · Shift+Enter baris baru
          </span>
          <div className="ml-auto flex items-center gap-2">
            <label htmlFor="chat-model-select" className="sr-only">
              Pilih model AI
            </label>
            <select
              id="chat-model-select"
              value={selectedModel}
              onChange={(event) =>
                onSelectModel(event.target.value as AiModelId)
              }
              disabled={pending}
              aria-label="Pilih model AI"
              className="h-8 max-w-[180px] truncate rounded-md border bg-background px-2 text-xs text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            >
              {AI_MODELS.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.id === "auto"
                    ? model.label
                    : `${model.label} (${model.badge})`}
                </option>
              ))}
            </select>
            <Button
              type="submit"
              size="sm"
              disabled={pending || !draft.trim()}
            >
              {pending ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Send aria-hidden="true" />
              )}
              Kirim
            </Button>
          </div>
        </div>
      </form>
    </section>
  );
}
