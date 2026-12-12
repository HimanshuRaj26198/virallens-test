import { ChatShell } from "@/features/chat";

// Rendered only after SessionGate confirms the session; see (app)/layout.tsx.
export const instant = false;

// Shared by /chat and /chat/<id>, so an answer keeps streaming while a new conversation's URL
// replaces /chat.
export default function ChatLayout({ children }: LayoutProps<"/chat">) {
  return <ChatShell>{children}</ChatShell>;
}
