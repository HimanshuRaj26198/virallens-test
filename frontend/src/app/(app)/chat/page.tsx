import type { Metadata } from "next";
import { ChatView } from "@/features/chat";

export const metadata: Metadata = { title: "Chat" };

// Rendered only after SessionGate confirms the session; see (app)/layout.tsx.
export const instant = false;

export default function ChatPage() {
  return <ChatView />;
}
