"use client";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

// Keeps a crash in one page from blanking the whole app. Never shows raw error details.
export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto w-full max-w-md py-24">
      <Alert title="Something went wrong">
        <p>This page couldn&apos;t be loaded. Your documents are safe.</p>
        <Button variant="secondary" size="sm" className="mt-3" onClick={reset}>
          Try again
        </Button>
      </Alert>
    </div>
  );
}
