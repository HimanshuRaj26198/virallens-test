import type { Metadata } from "next";
import { DocumentsView } from "@/features/documents";

export const metadata: Metadata = { title: "Documents" };

// Rendered only after SessionGate confirms the session; see (app)/layout.tsx.
export const instant = false;

export default function DocumentsPage() {
  return <DocumentsView />;
}
