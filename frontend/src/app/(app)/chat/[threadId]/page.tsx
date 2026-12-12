import type { Metadata } from "next";
import { ChatView } from "@/features/chat";

export const metadata: Metadata = { title: "Chat" };

// Rendered only after SessionGate confirms the session; see (app)/layout.tsx. The thread id is
// read on the client, and the backend returns 404 for a thread that isn't the user's.
export const instant = false;

export default function ThreadPage() {
  return <ChatView />;
}
