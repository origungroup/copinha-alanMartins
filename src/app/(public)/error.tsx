"use client";

import { ErrorState } from "@/components/features/common/error-state";

export default function PublicError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorState onRetry={reset} />;
}
