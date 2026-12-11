'use client';

import { StatusShell } from '@/src/components/layout/StatusShell';

export default function NotFound() {
  return (
    <StatusShell
      code="404"
      icon="lucide:package-search"
      titleKey="status.notFound.title"
      descriptionKey="status.notFound.description"
    />
  );
}
