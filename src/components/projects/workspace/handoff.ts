import type { PrdDocument, ProjectTask } from "@/lib/project-types";
import { groupTasksByPhase } from "@/components/projects/meta";

export function slugify(input: string) {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function buildHandoffPrompt({
  title,
  techStack,
  prd,
  tasks,
}: {
  title: string;
  techStack: string[];
  prd: PrdDocument;
  tasks: ProjectTask[];
}) {
  const incomplete = tasks.filter((task) => task.status !== "done");
  const phases = groupTasksByPhase(incomplete);

  const taskSection =
    phases.length > 0
      ? phases
          .map(({ phase, tasks: items }) => {
            const lines = items.map((task) => {
              const detail = task.description.trim();
              return `- [ ] ${task.title}${detail ? ` — ${detail}` : ""}`;
            });
            return `### ${phase}\n${lines.join("\n")}`;
          })
          .join("\n\n")
      : "All tasks are currently marked as done. Re-verify the implementation against the PRD and fix any gaps you find before finishing.";

  const stack =
    techStack.length > 0
      ? techStack.join(", ")
      : "(not specified — follow the PRD's Tech Stack section)";

  return `# Implementation Handoff — ${title}

You are an AI coding agent taking over implementation of the project "${title}". Use the approved PRD and the remaining task checklist below as the source of truth. Work in small, verifiable steps.

## Project Context
- Project: ${title}
- Tech stack: ${stack}
- Active PRD version: v${prd.version}${prd.changeSummary ? ` (${prd.changeSummary})` : ""}
- Remaining tasks: ${incomplete.length} of ${tasks.length}

## Approved PRD
<<<
${prd.markdown.trim()}
>>>

## Remaining Tasks
${taskSection}

## Execution Rules (follow in order)
1. Read the entire PRD and task checklist above before changing any file.
2. Inspect the existing repository first: folder structure, package.json scripts, configuration, and code conventions. Do not assume files or libraries exist.
3. Implement in the phase order listed above. Complete and verify one phase (or a small group of related tasks) before moving to the next.
4. Do not add new services, databases, or major dependencies that are not in the PRD or tech stack. If a requirement is ambiguous or conflicts with the codebase, stop and ask the user before proceeding.
5. Keep changes focused and minimal. Do not rewrite unrelated files, delete user data, or alter authentication and security behavior without an explicit request.
6. Never hardcode API keys or secrets. Keep server-only secrets in environment variables (for example .env.local), and add new variables to .env.example.
7. Validate every API input on the server and enforce authentication and ownership checks on every protected endpoint. Never trust IDs sent by the client.
8. After each phase, run the project's type-check, lint, and build (plus tests when available). Fix all failures before continuing.
9. Report progress in plain language after each phase: tasks completed, files changed, commands run, and anything still blocked.
10. Update each task's status in NgodingDenganAI as it is completed so the roadmap stays accurate.

## Definition of Done
- Every task in the checklist is implemented and verified.
- Type-check, lint, and production build pass with no errors.
- The app matches the approved PRD scope, with no out-of-scope features added.
- No secrets, debug logging, or temporary files remain.`;
}
