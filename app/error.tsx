'use client';

import { useEffect } from 'react';
import { StatusShell } from '@/src/components/layout/StatusShell';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StatusShell
      code="500"
      icon="lucide:triangle-alert"
      titleKey="status.error.title"
      descriptionKey="status.error.description"
      onRetry={reset}
    />
  );
}
