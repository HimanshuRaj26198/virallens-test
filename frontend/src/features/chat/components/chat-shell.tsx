"use client";

import { useState, type ReactNode } from "react";
import { Drawer } from "@/components/ui/drawer";
import { MessageSquareIcon } from "@/components/ui/icons";
import { ChatSessionProvider } from "./chat-session-provider";
import { ThreadList } from "./thread-list";

// The chat area: conversation list beside the open conversation. On small screens the list
// moves into a slide-over panel.
export function ChatShell({ children }: { children: ReactNode }) {
  const [threadsOpen, setThreadsOpen] = useState(false);

  return (
    <ChatSessionProvider>
      <div className="flex min-h-0 flex-1">
        <aside className="hidden w-72 shrink-0 flex-col border-r border-slate-200 bg-slate-100/60 p-4 md:flex">
          <ThreadList />
        </aside>
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-center border-b border-slate-200 bg-white/70 px-4 py-2 md:hidden">
            <button
              type="button"
              onClick={() => setThreadsOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              <MessageSquareIcon className="size-4" />
              Conversations
            </button>
          </div>
          {children}
        </div>
      </div>
      <Drawer open={threadsOpen} onClose={() => setThreadsOpen(false)} title="Conversations">
        <ThreadList onNavigate={() => setThreadsOpen(false)} />
      </Drawer>
    </ChatSessionProvider>
  );
}
