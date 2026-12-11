import { Badge, type BadgeTone } from "@/components/ui/badge";
import type { DocumentStatus } from "../documents.types";

const STATUS_DISPLAY: Record<DocumentStatus, { label: string; tone: BadgeTone; pulse: boolean }> = {
  uploaded: { label: "Uploaded", tone: "neutral", pulse: false },
  processing: { label: "Processing", tone: "info", pulse: true },
  ready: { label: "Ready", tone: "success", pulse: false },
  failed: { label: "Failed", tone: "danger", pulse: false },
};

type DocumentStatusBadgeProps = { status: DocumentStatus };

export function DocumentStatusBadge({ status }: DocumentStatusBadgeProps) {
  const { label, tone, pulse } = STATUS_DISPLAY[status];
  return (
    <Badge tone={tone} pulse={pulse}>
      {label}
    </Badge>
  );
}
