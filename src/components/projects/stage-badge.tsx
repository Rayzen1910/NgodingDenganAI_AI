import { Badge } from "@/components/ui/badge";
import { STAGE_META } from "@/components/projects/meta";
import type { ProjectStage } from "@/lib/project-types";
import { cn } from "@/lib/utils";

export function StageBadge({
  stage,
  className,
}: {
  stage: ProjectStage;
  className?: string;
}) {
  const meta = STAGE_META[stage];
  return (
    <Badge
      variant="outline"
      className={cn("gap-1.5 font-medium", meta.className, className)}
    >
      <span
        className={cn("size-1.5 rounded-full", meta.dot)}
        aria-hidden="true"
      />
      {meta.label}
    </Badge>
  );
}
