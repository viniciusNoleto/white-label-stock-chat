'use client';

import { Badge } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { daysUntil, formatDate } from '@/src/utils/format';

export const EXPIRING_DAYS = 7;

export function ExpirationBadge({ date }: { date: string | null }) {
  const { t, i18n } = useTranslation();

  const days = daysUntil(date);

  if (days === null) return <span className="text-gray-400">—</span>;

  const color = days < 0 ? 'red' : days <= EXPIRING_DAYS ? 'yellow' : 'green';
  const label = days < 0 ? t('chat.views.expired') : days <= EXPIRING_DAYS ? t('chat.views.expiresIn', { count: days }) : formatDate(date, i18n.language);

  return (
    <Badge
      color={color}
      title={formatDate(date, i18n.language)}
    >
      {label}
    </Badge>
  );
}
