"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function ConsoleError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="mx-auto mt-16 max-w-md rounded-panel border border-danger/30 bg-danger/5 p-6">
      <h1 className="text-lg font-medium">This page failed to load</h1>
      <p className="mt-2 text-sm text-fg-muted">
        Something went wrong on our side. Your data is safe. Try again, and if it keeps happening share the reference below.
      </p>
      {error.digest && <p className="mt-3 font-mono text-xs text-fg-subtle">ref {error.digest}</p>}
      <Button className="mt-5" variant="secondary" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
