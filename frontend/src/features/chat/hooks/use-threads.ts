"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { chatKeys, deleteThread, listMessages, listThreads } from "../chat.api";

export function useThreads() {
  return useQuery({
    queryKey: chatKeys.list,
    queryFn: ({ signal }) => listThreads(signal),
  });
}

// Messages only change when this client asks a question (the answer is added to the cache
// directly) or when a cited document is deleted (that invalidates every chat query).
export function useThreadMessages(threadId: string | null) {
  return useQuery({
    queryKey: chatKeys.messages(threadId ?? ""),
    queryFn: ({ signal }) => listMessages(threadId ?? "", signal),
    enabled: threadId !== null,
    staleTime: Infinity,
  });
}

export function useDeleteThread() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteThread,
    onSuccess: (_result, threadId) => {
      queryClient.removeQueries({ queryKey: chatKeys.messages(threadId) });
      return queryClient.invalidateQueries({ queryKey: chatKeys.list });
    },
  });
}
